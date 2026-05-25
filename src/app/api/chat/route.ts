import { NextRequest } from 'next/server';
import {
  ANTHROPIC_MODELS,
  GOOGLE_MODELS,
  GROQ_MODELS,
  LLMProvider,
  LLMRuntimeConfig,
  MISTRAL_MODELS,
  OPENAI_MODELS,
  ResponseStyle,
} from '@/types/profile';
import {
  ChatRequestMessage,
  MAX_BODY_BYTES,
  getAppKeyAllowedProviders,
  isChatDisabled,
  isModelAllowed,
  isProvider,
  validateCustomBaseURL,
  validateMessages,
} from '@/lib/server/chat-policy';
import {
  checkRateLimit,
  extractClientIp,
  hashIp,
  incrementDailyCounter,
} from '@/lib/server/rate-limit';
import { isAllowedOrigin, isSameOrigin } from '@/lib/server/origin';

const OPENAI_COMPATIBLE_BASE_URLS: Partial<Record<LLMProvider, string>> = {
  openai: 'https://api.openai.com/v1',
  groq: 'https://api.groq.com/openai/v1',
  mistral: 'https://api.mistral.ai/v1',
};

/** Per-IP rate limits for /api/chat POST. Tuned for soft-launch scale. */
const RATE_LIMIT_BURST = { windowSeconds: 5 * 60, max: 20, prefix: 'psyche:chat:burst' };
const RATE_LIMIT_DAILY = { windowSeconds: 24 * 60 * 60, max: 100, prefix: 'psyche:chat:day' };

/**
 * Daily ceiling on calls that consume the operator's server-held provider
 * keys. BYOK calls do NOT count against this. When exceeded, app-key calls
 * return 429 but BYOK still flows.
 */
const APP_KEY_DAILY_CEILING = Number(process.env.APP_KEY_DAILY_CEILING ?? 1000);

function getEnvKey(provider: LLMProvider): string | undefined {
  switch (provider) {
    case 'openai': return process.env.OPENAI_API_KEY;
    case 'anthropic': return process.env.ANTHROPIC_API_KEY;
    case 'groq': return process.env.GROQ_API_KEY;
    case 'mistral': return process.env.MISTRAL_API_KEY;
    case 'google': return process.env.GOOGLE_API_KEY;
    case 'customOpenAI': return undefined; // user-supplied, no server env
  }
}

function getProviderAvailability(): Record<LLMProvider, boolean> {
  const allowed = getAppKeyAllowedProviders();
  const has = (p: LLMProvider) => Boolean(getEnvKey(p)?.trim()) && allowed.has(p);
  return {
    openai: has('openai'),
    anthropic: has('anthropic'),
    groq: has('groq'),
    mistral: has('mistral'),
    google: has('google'),
    customOpenAI: false, // never an app-keyed provider
  };
}

function getDefaultRuntimeConfig(): LLMRuntimeConfig {
  const availability = getProviderAvailability();

  const preferredOrder: LLMProvider[] = ['groq', 'openai', 'anthropic', 'mistral', 'google'];
  const defaultModels: Partial<Record<LLMProvider, string>> = {
    openai: OPENAI_MODELS.find((m) => m.id === 'gpt-4.1-mini')?.id ?? OPENAI_MODELS[0].id,
    groq: GROQ_MODELS[0].id,
    anthropic: ANTHROPIC_MODELS.find((m) => m.id === 'claude-haiku-4-20250414')?.id ?? ANTHROPIC_MODELS[0].id,
    mistral: MISTRAL_MODELS[0].id,
    google: GOOGLE_MODELS[0].id,
  };

  for (const provider of preferredOrder) {
    if (availability[provider]) {
      return {
        availability,
        defaultProvider: provider,
        defaultModel: defaultModels[provider] ?? null,
        credentialMode: 'app',
      };
    }
  }

  return {
    availability,
    defaultProvider: 'openai',
    defaultModel: defaultModels.openai ?? null,
    credentialMode: 'user',
  };
}

function resolveApiKey(provider: LLMProvider, requestKey?: string): string | null {
  if (requestKey?.trim()) return requestKey.trim();
  return getEnvKey(provider)?.trim() || null;
}

function buildMissingCredentialMessage(provider: LLMProvider): string {
  const names: Record<LLMProvider, string> = {
    openai: 'OpenAI',
    anthropic: 'Anthropic',
    groq: 'Groq',
    mistral: 'Mistral',
    google: 'Google',
    customOpenAI: 'your local model server',
  };
  return `No ${names[provider]} credentials are configured. Add your own API key in Chat Setup.`;
}

async function hashSystemPrompt(messages: ChatRequestMessage[]): Promise<string | null> {
  const sys = messages.find((m) => m.role === 'system')?.content;
  if (!sys) return null;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sys));
  return Array.from(new Uint8Array(buf))
    .slice(0, 6)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const VALID_RESPONSE_STYLES: ResponseStyle[] = ['concise', 'balanced', 'verbose'];

function buildBehaviorDirective(style: ResponseStyle, debate: boolean): string {
  const parts: string[] = [];
  if (style === 'concise') {
    parts.push(
      'Response length: Be concise. Default to 1–3 short paragraphs or a tight bullet list. ' +
        'Skip throat-clearing, do not restate the question, and avoid filler. ' +
        'Only expand if the user explicitly asks for more depth.'
    );
  } else if (style === 'verbose') {
    parts.push(
      'Response length: Be thorough. Provide multi-layered responses with examples, ' +
        'nuance, and elaboration where it serves the user.'
    );
  } else {
    parts.push(
      'Response length: Balanced. Match length to the topic — be brief when a short answer suffices, ' +
        'thorough only when the topic warrants it.'
    );
  }
  if (debate) {
    parts.push(
      'Debate mode: Treat this as a Socratic dialogue. Do not simply validate the user. ' +
        'Push back on weak premises, surface hidden assumptions, ask the user to justify their reasoning, ' +
        'and steelman the strongest opposing view. End each reply with a pointed clarifying question ' +
        'that advances the dialogue. Disagree respectfully when warranted; never be sycophantic.'
    );
  }
  return parts.join('\n\n');
}

function applyBehaviorToMessages(
  messages: ChatRequestMessage[],
  style: ResponseStyle,
  debate: boolean
): ChatRequestMessage[] {
  const directive = buildBehaviorDirective(style, debate);
  const block = `\n\n--- Conversation behavior ---\n${directive}`;
  const sysIndex = messages.findIndex((m) => m.role === 'system');
  if (sysIndex >= 0) {
    const next = messages.slice();
    next[sysIndex] = { ...next[sysIndex], content: `${next[sysIndex].content}${block}` };
    return next;
  }
  return [{ role: 'system', content: directive }, ...messages];
}

type ChatLogContext = {
  ipHash: string;
  provider: LLMProvider;
  model: string;
  byok: boolean;
  messageCount: number;
  systemHash: string | null;
};

function logChat(level: 'info' | 'warn', event: string, ctx: ChatLogContext, extra?: Record<string, unknown>) {
  const payload = {
    event,
    level,
    ...ctx,
    ...extra,
    ts: new Date().toISOString(),
  };
  if (level === 'warn') console.warn(JSON.stringify(payload));
  else console.info(JSON.stringify(payload));
}

async function proxyOpenAICompatibleResponse(
  provider: LLMProvider,
  model: string,
  apiKey: string,
  messages: ChatRequestMessage[],
  signal: AbortSignal,
  baseUrlOverride?: string
): Promise<Response> {
  const baseUrl = baseUrlOverride ?? OPENAI_COMPATIBLE_BASE_URLS[provider];
  if (!baseUrl) {
    return new Response(`Internal error: no base URL for provider ${provider}`, { status: 500 });
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  // Local servers (LM Studio, Ollama) typically ignore the key but still want
  // the Authorization header present. Send a placeholder when none was provided.
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  else if (provider === 'customOpenAI') headers.Authorization = 'Bearer local';

  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ model, messages, stream: true }),
    signal,
  });

  if (!response.ok) {
    const error = await response.text();
    return new Response(error, { status: response.status });
  }

  return new Response(response.body, {
    headers: {
      'Content-Type': response.headers.get('content-type') || 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}

async function proxyAnthropicResponse(
  model: string,
  apiKey: string,
  messages: ChatRequestMessage[],
  signal: AbortSignal,
  maxTokens: number = 4096
): Promise<Response> {
  const system = messages.find((m) => m.role === 'system')?.content || '';
  const conversation = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system: system || undefined,
      messages: conversation,
      stream: true,
    }),
    signal,
  });

  if (!response.ok) {
    const error = await response.text();
    return new Response(error, { status: response.status });
  }

  return new Response(response.body, {
    headers: {
      'Content-Type': response.headers.get('content-type') || 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}

async function proxyGoogleResponse(
  model: string,
  apiKey: string,
  messages: ChatRequestMessage[],
  signal: AbortSignal
): Promise<Response> {
  const systemMsg = messages.find((m) => m.role === 'system')?.content ?? '';

  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const body: Record<string, unknown> = { contents };
  if (systemMsg) {
    body.system_instruction = { parts: [{ text: systemMsg }] };
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    const error = await response.text();
    return new Response(error, { status: response.status });
  }

  // Transform Google's SSE format into OpenAI-compatible delta format
  const reader = response.body?.getReader();
  if (!reader) return new Response('No response body', { status: 500 });

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const onAbort = () => {
        reader.cancel().catch(() => {});
        try { controller.close(); } catch { /* already closed */ }
      };
      signal.addEventListener('abort', onAbort, { once: true });
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          for (const line of chunk.split('\n')) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (!data || data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data) as {
                candidates?: { content?: { parts?: { text?: string }[] } }[];
              };
              const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
              if (text) {
                const delta = JSON.stringify({ choices: [{ delta: { content: text } }] });
                controller.enqueue(encoder.encode(`data: ${delta}\n\n`));
              }
            } catch {
              // skip malformed chunks
            }
          }
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          controller.error(err);
          return;
        }
      } finally {
        signal.removeEventListener('abort', onAbort);
        reader.releaseLock();
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}

export async function GET() {
  return Response.json(getDefaultRuntimeConfig());
}

export async function POST(req: NextRequest) {
  if (isChatDisabled()) {
    return new Response('Chat is temporarily disabled. Please try again later.', { status: 503 });
  }

  // Origin guard: block cross-origin browser requests from unexpected origins.
  const origin = req.headers.get('origin');
  if (origin && !(isAllowedOrigin(origin) || isSameOrigin(req.headers))) {
    return new Response('Origin not allowed.', { status: 403 });
  }

  // Body size guard (defense in depth; serverless platforms also enforce limits).
  const contentLength = Number(req.headers.get('content-length') ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return new Response('Request body too large.', { status: 413 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return new Response('Invalid JSON body.', { status: 400 });
  }

  const body = raw as {
    provider?: unknown;
    model?: unknown;
    apiKey?: unknown;
    baseURL?: unknown;
    messages?: unknown;
    responseStyle?: unknown;
    debateMode?: unknown;
  };

  if (!isProvider(body.provider)) {
    return new Response('Unsupported provider requested.', { status: 400 });
  }
  const provider: LLMProvider = body.provider;

  if (typeof body.model !== 'string' || !body.model.trim()) {
    return new Response('Model is required.', { status: 400 });
  }
  const model = body.model.trim();
  if (!isModelAllowed(provider, model)) {
    return new Response('Model is not in the allowed list for this provider.', { status: 400 });
  }

  // Validate baseURL for the customOpenAI provider (SSRF guard).
  let customBaseURL: string | undefined;
  if (provider === 'customOpenAI') {
    const baseValidation = validateCustomBaseURL(body.baseURL);
    if (!baseValidation.ok || !baseValidation.url) {
      return new Response(baseValidation.reason || 'Invalid baseURL.', { status: 400 });
    }
    customBaseURL = baseValidation.url.toString().replace(/\/$/, '');
  }

  const validation = validateMessages(body.messages);
  if (!validation.ok) {
    return new Response(validation.reason, { status: validation.status });
  }
  const responseStyle: ResponseStyle =
    typeof body.responseStyle === 'string' && (VALID_RESPONSE_STYLES as string[]).includes(body.responseStyle)
      ? (body.responseStyle as ResponseStyle)
      : 'concise';
  const debateMode = body.debateMode === true;
  const messages = applyBehaviorToMessages(validation.messages, responseStyle, debateMode);

  const requestApiKey = typeof body.apiKey === 'string' ? body.apiKey : undefined;
  const usingByok = Boolean(requestApiKey?.trim());

  // Per-IP rate limiting. Applies to BYOK as well — abuse is abuse.
  const ip = extractClientIp(req.headers);
  const ipHash = await hashIp(ip);
  const systemHash = await hashSystemPrompt(messages);
  const logCtx: ChatLogContext = {
    ipHash,
    provider,
    model,
    byok: usingByok,
    messageCount: messages.length,
    systemHash,
  };

  const burst = await checkRateLimit(ipHash, RATE_LIMIT_BURST);
  if (!burst.allowed) {
    logChat('warn', 'rate_limit_burst', logCtx);
    return new Response('Too many requests. Please slow down.', {
      status: 429,
      headers: rateLimitHeaders(burst),
    });
  }
  const day = await checkRateLimit(ipHash, RATE_LIMIT_DAILY);
  if (!day.allowed) {
    logChat('warn', 'rate_limit_daily', logCtx);
    return new Response('Daily request limit reached for this network.', {
      status: 429,
      headers: rateLimitHeaders(day),
    });
  }

  // Resolve credentials. App keys are restricted by APP_KEY_PROVIDERS allow-list.
  // customOpenAI is always user-supplied and the key is optional (local servers
  // typically don't require one).
  let resolvedApiKey: string | null;
  if (provider === 'customOpenAI') {
    resolvedApiKey = typeof requestApiKey === 'string' ? requestApiKey.trim() : '';
    // Empty string is allowed for local endpoints — proxy will send a placeholder.
  } else if (usingByok) {
    resolvedApiKey = resolveApiKey(provider, requestApiKey);
  } else {
    if (!getAppKeyAllowedProviders().has(provider)) {
      return new Response(buildMissingCredentialMessage(provider), { status: 400 });
    }
    // Daily ceiling for app-key calls only.
    const usage = await incrementDailyCounter('app_key_calls');
    if (usage > APP_KEY_DAILY_CEILING) {
      logChat('warn', 'app_key_daily_ceiling', logCtx, { usage });
      return new Response(
        'The free demo credits for today are exhausted. Add your own API key in Chat Setup to keep going.',
        { status: 429 }
      );
    }
    resolvedApiKey = resolveApiKey(provider, undefined);
  }
  if (resolvedApiKey === null) {
    return new Response(buildMissingCredentialMessage(provider), { status: 400 });
  }

  logChat('info', 'chat_request', logCtx);

  const started = Date.now();
  let proxied: Response;
  try {
    if (provider === 'anthropic') {
      const maxTokens = responseStyle === 'concise' ? 1024 : responseStyle === 'balanced' ? 2048 : 4096;
      proxied = await proxyAnthropicResponse(model, resolvedApiKey, messages, req.signal, maxTokens);
    } else if (provider === 'google') {
      proxied = await proxyGoogleResponse(model, resolvedApiKey, messages, req.signal);
    } else {
      proxied = await proxyOpenAICompatibleResponse(
        provider,
        model,
        resolvedApiKey,
        messages,
        req.signal,
        customBaseURL
      );
    }
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      logChat('info', 'chat_aborted', logCtx, { ms: Date.now() - started });
      return new Response('Client disconnected.', { status: 499 });
    }
    logChat('warn', 'chat_upstream_error', logCtx, {
      ms: Date.now() - started,
      error: (err as Error)?.message ?? 'unknown',
    });
    return new Response('Upstream provider error.', { status: 502 });
  }

  logChat('info', 'chat_response', logCtx, {
    ms: Date.now() - started,
    upstreamStatus: proxied.status,
  });

  return proxied;
}

function rateLimitHeaders(decision: { limit: number; remaining: number; resetAt: number }) {
  return {
    'X-RateLimit-Limit': String(decision.limit),
    'X-RateLimit-Remaining': String(decision.remaining),
    'X-RateLimit-Reset': String(Math.ceil(decision.resetAt / 1000)),
    'Retry-After': String(Math.max(1, Math.ceil((decision.resetAt - Date.now()) / 1000))),
  };
}
