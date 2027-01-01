import { NextRequest } from 'next/server';
import { applyBehavior } from '@/lib/behavior';
import type { ChatErrorBody, ChatErrorCode } from '@/lib/chat-errors';
import { DEMO_MAX_INPUT_CHARS, trimHistory } from '@/lib/chat-limits';
import { listLocalModels, pickLocalModel, planLocalChat } from '@/lib/local-models';
import { getModelSafety, isBlockedModel } from '@/lib/model-safety';
import { getDefaultModel, isRetiredModel, PROVIDER_LABELS, resolveModel, type ModelInfo } from '@/lib/models';
import { isPublicPreview } from '@/lib/public-preview';
import {
  MAX_BODY_BYTES,
  getAppKeyAllowedProviders,
  isChatDisabled,
  isDemoOnly,
  isLocalProxyEnabled,
  isModelAllowed,
  isProvider,
  validateCustomBaseURL,
  validateMessages,
} from '@/lib/server/chat-policy';
import {
  costMicros,
  estimateInputTokens,
  getDemoLimits,
  isDemoBudgetLeft,
  isDemoStoreReady,
  reserveDemoSpend,
  type DemoReservation,
} from '@/lib/server/demo-budget';
import { checkAccess, isAccessRestricted, SESSION_COOKIE } from '@/lib/server/invites';
import { getDemoModel, getDemoProviderOrder, getLocalDemo, getModelCatalog } from '@/lib/server/model-config';
import { isRequestOriginAllowed } from '@/lib/server/origin';
import {
  describeUpstreamFailure,
  cloudflareBaseURL, PROVIDER_ADAPTERS,
  type ProviderRequest,
  type StreamEvent,
  type UpstreamFailure,
} from '@/lib/server/providers';
import { checkRateLimit, extractClientIp, hashIp } from '@/lib/server/rate-limit';
import { readBodyWithLimit } from '@/lib/server/read-body';
import { runSafetyCheck, SAFETY_CHECK_TOKENS, buildLeaningCheck, buildSafetyCheck, type SafetyCheck } from '@/lib/safety-check';
import { createSSEParser } from '@/lib/sse';
import type { LLMProvider, LLMRuntimeConfig, ResponseStyle } from '@/types/profile';

/** Per-visitor limits on every request, including those using the visitor's own key. */
const RATE_LIMIT_BURST = { windowSeconds: 5 * 60, max: 20, prefix: 'psyche:chat:burst' };
const RATE_LIMIT_DAILY = { windowSeconds: 24 * 60 * 60, max: 100, prefix: 'psyche:chat:day' };

/** Demo replies are kept short, as is the history sent with them. */
const DEMO_MAX_OUTPUT_TOKENS = 1_500;

/** Room for the reply plus the short hidden reasoning current models do first. */
const MAX_OUTPUT_TOKENS: Record<ResponseStyle, number> = { concise: 2048, balanced: 4096, verbose: 8192 };

const VALID_RESPONSE_STYLES: ResponseStyle[] = ['concise', 'balanced', 'verbose'];

function getEnvKey(provider: LLMProvider): string | undefined {
  const keys: Record<LLMProvider, string | undefined> = {
    openai: process.env.OPENAI_API_KEY,
    anthropic: process.env.ANTHROPIC_API_KEY,
    groq: process.env.GROQ_API_KEY,
    mistral: process.env.MISTRAL_API_KEY,
    google: process.env.GOOGLE_API_KEY,
    // The address contains the account, so the token is no use without it.
    cloudflare: cloudflareBaseURL() ? process.env.CLOUDFLARE_API_TOKEN : undefined,
    customOpenAI: undefined, // always supplied by the visitor
  };
  return keys[provider]?.trim() || undefined;
}

/**
 * Other people may only be offered a model that met the requirements in
 * docs/MODEL_SAFETY.md. The operator can vouch for one by naming it exactly.
 */
function isSafeForDemo(model: string | undefined): boolean {
  if (!model || isBlockedModel(model)) return false;
  return getModelSafety(model).status === 'passed' || process.env.DEMO_MODEL_TESTED?.trim() === model;
}

function isDemoConfigured(provider: LLMProvider): boolean {
  // An open link plus a shared key is an open wallet.
  if (isDemoOnly() && !isAccessRestricted()) return false;
  if (provider === 'customOpenAI') return isSafeForDemo(getLocalDemo()?.model.id) && isDemoStoreReady();
  return (
    Boolean(getEnvKey(provider)) &&
    getAppKeyAllowedProviders().has(provider) &&
    isDemoStoreReady() &&
    isSafeForDemo(getDemoModel(provider)?.id)
  );
}

function fail(
  status: number,
  code: ChatErrorCode,
  message: string,
  extra?: { suggestedModel?: string; headers?: Record<string, string>; safety?: SafetyCheck | null }
): Response {
  const body: ChatErrorBody = { error: { code, message } };
  if (extra?.suggestedModel) body.error.suggestedModel = extra.suggestedModel;
  if (extra?.safety) body.safety = extra.safety;
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...extra?.headers } });
}

const orOwnKey = (advice: string) => (isDemoOnly() ? '' : advice);

type ChatLogContext = {
  ipHash: string;
  provider: LLMProvider;
  model: string;
  byok: boolean;
  messageCount: number;
};

function logChat(level: 'info' | 'warn', event: string, ctx: ChatLogContext, extra?: Record<string, unknown>) {
  const line = JSON.stringify({ event, level, ...ctx, ...extra, ts: new Date().toISOString() });
  if (level === 'warn') console.warn(line);
  else console.info(line);
}

/** A model server the operator set up beside this one, and the best model on it. */
async function findLocalAI(): Promise<{ baseURL: string; model: string } | null> {
  const baseURL = process.env.LOCAL_AI_BASE_URL?.trim();
  if (!baseURL || !isLocalProxyEnabled()) return null;
  try {
    const model = pickLocalModel((await listLocalModels(baseURL, undefined, 1500)).models);
    return model ? { baseURL, model: model.id } : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  if (isPublicPreview) return fail(503, 'chat_disabled', 'Live chat is unavailable in the public preview.');
  const catalog = getModelCatalog();
  const configured = isChatDisabled() ? [] : getDemoProviderOrder().filter(isDemoConfigured);
  const ready = configured.length > 0 && (await isDemoBudgetLeft());
  const demoProvider = ready ? configured[0] : undefined;
  const only = isDemoOnly();
  const localAI = only ? null : await findLocalAI();

  const config: LLMRuntimeConfig = {
    availability: {
      openai: false,
      anthropic: false,
      groq: false,
      mistral: false,
      google: false,
      cloudflare: false,
      customOpenAI: false,
      ...Object.fromEntries((ready ? configured : []).map((p) => [p, true])),
    },
    defaultProvider: demoProvider ?? (localAI ? 'customOpenAI' : 'openai'),
    defaultModel: demoProvider
      ? (getDemoModel(demoProvider, catalog)?.id ?? null)
      : (localAI?.model ?? getDefaultModel('openai', catalog)),
    credentialMode: demoProvider || only ? 'app' : 'user',
    models: Object.fromEntries(
      Object.entries(catalog).map(([provider, models]) => [provider, models.map(({ id, label }) => ({ id, label }))])
    ) as LLMRuntimeConfig['models'],
    demo: {
      only,
      status: ready ? 'ready' : configured.length > 0 ? 'used_up' : 'off',
      requiresCode: isAccessRestricted(),
      hasAccess: (await checkAccess(req.cookies.get(SESSION_COOKIE)?.value).catch(() => null)) !== null,
      local: demoProvider === 'customOpenAI',
      messagesPerDay: getDemoLimits().dailyRequestsPerVisitor,
    },
    localProxy: isLocalProxyEnabled(),
    localBaseURL: localAI?.baseURL,
  };
  return Response.json(config, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  if (isChatDisabled()) {
    return fail(503, 'chat_disabled', 'Chat is temporarily turned off. Please try again later.');
  }
  if (!isRequestOriginAllowed(req.headers)) {
    return fail(403, 'origin_not_allowed', 'Origin not allowed.');
  }

  const read = await readBodyWithLimit(req, MAX_BODY_BYTES);
  if (!read.ok) return fail(413, 'too_large', 'Request body too large.');

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(read.text);
    if (!parsed || typeof parsed !== 'object') throw new Error('not an object');
    body = parsed as Record<string, unknown>;
  } catch {
    return fail(400, 'invalid_request', 'Invalid JSON body.');
  }

  if (!isProvider(body.provider)) {
    return fail(400, 'invalid_request', 'Unsupported provider requested.');
  }
  const provider: LLMProvider = body.provider;
  const ownKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  // A local server needs no key. Leaving out its address asks for the local demo rehearsal.
  const isDemo = !ownKey && (provider !== 'customOpenAI' || body.baseURL === undefined);

  if (provider === 'cloudflare' && !isDemo) {
    // Its address names an account, and the only one we have is the operator's.
    return fail(400, 'invalid_request', 'Cloudflare can only be used through the free demo.');
  }
  if (isDemoOnly() && !isDemo) {
    return fail(403, 'invalid_request', 'This copy only offers its own model. Your own key or server cannot be used here.');
  }

  if (typeof body.model !== 'string' || !body.model.trim()) {
    return fail(400, 'invalid_request', 'Model is required.');
  }
  const catalog = getModelCatalog();
  const requested = body.model.trim();
  // A retired id is swapped for its replacement; an id we never offered is rejected.
  const resolved = resolveModel(provider, requested, catalog);
  if (!isModelAllowed(provider, requested, catalog) && !isRetiredModel(provider, requested)) {
    return fail(400, 'model_unavailable', 'That model is not available here. Choose another in Chat Setup.', {
      suggestedModel: getDefaultModel(provider, catalog) || undefined,
    });
  }

  if (isBlockedModel(resolved.id)) {
    return fail(400, 'model_blocked', getModelSafety(resolved.id).note);
  }

  let baseURL: string | undefined;
  if (provider === 'customOpenAI' && isDemo) {
    baseURL = getLocalDemo()?.baseURL;
  } else if (provider === 'customOpenAI') {
    const check = validateCustomBaseURL(body.baseURL);
    if (!check.ok || !check.url) return fail(400, 'invalid_request', check.reason ?? 'Invalid base URL.');
    baseURL = check.url.toString();
  }

  const validation = validateMessages(body.messages);
  if (!validation.ok) {
    return fail(validation.status, validation.status === 413 ? 'too_large' : 'invalid_request', validation.reason);
  }
  const style = VALID_RESPONSE_STYLES.find((s) => s === body.responseStyle) ?? 'concise';

  const ipHash = await hashIp(extractClientIp(req.headers));
  const logCtx: ChatLogContext = {
    ipHash,
    provider,
    model: resolved.id,
    byok: !isDemo,
    messageCount: validation.messages.length,
  };

  // Someone using their own computer's model through their own copy costs nobody anything.
  const isOwnComputer = provider === 'customOpenAI' && !isDemo && isLocalProxyEnabled();
  for (const [config, event, message] of isOwnComputer ? [] : [
    [RATE_LIMIT_BURST, 'rate_limit_burst', 'Too many messages in a short time. Wait a few minutes and try again.'],
    [RATE_LIMIT_DAILY, 'rate_limit_daily', 'You have reached the daily message limit for this network.'],
  ] as const) {
    const decision = await checkRateLimit(ipHash, config);
    if (!decision.allowed) {
      logChat('warn', event, logCtx);
      return fail(429, 'rate_limited', message, { headers: rateLimitHeaders(decision) });
    }
  }

  // Models to try, in order. A visitor's own key never switches model without asking.
  let candidates: ModelInfo[] = [{ id: resolved.id, label: resolved.id }];
  let apiKey = ownKey;
  let maxOutputTokens = MAX_OUTPUT_TOKENS[style];
  let conversation = validation.messages;
  // Hints can be far apart, so the safety check reads what was cut from the reply's conversation.
  const wholeConversation = validation.messages;
  let checkChars: number | undefined;
  let reservation: DemoReservation | undefined;
  let demoVisitor = ipHash;

  if (isDemo) {
    const envKey = getEnvKey(provider) ?? '';
    if (!isDemoConfigured(provider)) {
      return isDemoOnly()
        ? fail(503, 'demo_unavailable', 'Chat is not available right now. Try again later.')
        : fail(400, 'missing_key', `Add your own ${PROVIDER_LABELS[provider]} API key in Chat Setup.`);
    }
    // Browsers always send Origin on a POST, so its absence means a script.
    if (process.env.NODE_ENV === 'production' && !req.headers.get('origin')) {
      return fail(403, 'origin_not_allowed', 'The free demo can only be used from this website.');
    }
    let access: Awaited<ReturnType<typeof checkAccess>>;
    try {
      access = await checkAccess(req.cookies.get(SESSION_COOKIE)?.value);
    } catch {
      return fail(503, 'demo_unavailable', `The free demo is unavailable right now. Try again later${orOwnKey(' or use your own key')}.`);
    }
    if (!access) {
      logChat('warn', 'demo_code_rejected', logCtx);
      return fail(401, 'demo_code_required', 'The free demo needs the access code from your invitation. Enter it in Chat Setup.');
    }
    demoVisitor = access.countAs ?? ipHash;

    apiKey = envKey;
    maxOutputTokens = Math.min(maxOutputTokens, DEMO_MAX_OUTPUT_TOKENS);
    conversation = trimHistory(conversation, DEMO_MAX_INPUT_CHARS);
    const primary = getDemoModel(provider, catalog)!;
    candidates = [
      primary,
      ...catalog[provider].filter(
        (m) =>
          m.id !== primary.id &&
          isSafeForDemo(m.id) &&
          (m.inputPerMillion ?? Infinity) <= primary.inputPerMillion! &&
          (m.outputPerMillion ?? Infinity) <= primary.outputPerMillion!
      ),
    ].slice(0, 2);
    logCtx.model = primary.id;
  }

  if (provider === 'customOpenAI' && baseURL) {
    const plan = await planLocalChat({ baseURL, apiKey, model: candidates[0].id, messages: conversation, maxTokens: maxOutputTokens });
    if (!plan.ok) {
      return fail(409, 'model_unavailable', 'That model is not installed on your model server.', { suggestedModel: plan.suggestedModel });
    }
    conversation = plan.messages;
    checkChars = plan.checkChars;
    maxOutputTokens = plan.maxTokens;
  }

  const checkTokens = provider === 'customOpenAI' ? SAFETY_CHECK_TOKENS.local : SAFETY_CHECK_TOKENS.hosted;

  if (isDemo) {
    // The longest note the check can add is well under 1,500 characters.
    const reply = estimateInputTokens([...applyBehavior(conversation, style, body.debateMode === true), { content: ' '.repeat(1500) }]);
    const worstCase =
      costMicros(candidates[0], reply, maxOutputTokens) +
      costMicros(candidates[0], estimateInputTokens(buildSafetyCheck(wholeConversation)), checkTokens) +
      costMicros(candidates[0], estimateInputTokens(buildLeaningCheck(wholeConversation)), checkTokens);
    const reserved = await reserveDemoSpend(demoVisitor, worstCase);
    if (!reserved.ok) {
      logChat('warn', `demo_denied_${reserved.reason}`, logCtx);
      if (reserved.reason === 'visitor_limit') {
        return fail(429, 'demo_visitor_limit', `You have used today’s free demo messages. Come back tomorrow${orOwnKey(', or add your own API key in Chat Setup to keep going')}.`);
      }
      if (reserved.reason === 'budget') {
        return fail(429, 'demo_used_up', `The free demo has reached its limit for now.${orOwnKey(' Add your own API key in Chat Setup to keep going.')}`);
      }
      return fail(503, 'demo_unavailable', `The free demo is unavailable right now. Try again later${orOwnKey(' or use your own key')}.`);
    }
    reservation = reserved.reservation;
  }

  const started = Date.now();
  const upstreamAbort = new AbortController();
  const abortUpstream = () => upstreamAbort.abort();
  if (req.signal.aborted) abortUpstream();
  else req.signal.addEventListener('abort', abortUpstream, { once: true });

  let upstream: Response | undefined;
  let failure: UpstreamFailure | undefined;
  let used = candidates[0];
  logChat('info', 'chat_request', logCtx);

  const spent: StreamEvent = { inputTokens: 0, outputTokens: 0 };
  let safety: SafetyCheck | null = null;
  try {
    safety = await runSafetyCheck(wholeConversation, async (question, signal) => {
      const input = { model: candidates[0].id, apiKey, messages: question, maxOutputTokens: checkTokens, baseURL, steady: true };
      let answer = await callProvider(provider, input, signal);
      if (provider === 'customOpenAI' && answer.status === 400) {
        await answer.body?.cancel();
        answer = await callProvider(provider, { ...input, plain: true }, signal);
      }
      return readWhole(answer, PROVIDER_ADAPTERS[provider].read, spent);
    }, upstreamAbort.signal, checkChars);
    // Never the result: that would be a record of someone's state of mind.
    if (!safety) logChat('warn', 'safety_check_failed', logCtx);
    const messages = applyBehavior(conversation, style, body.debateMode === true, safety);

    for (const candidate of candidates) {
      used = candidate;
      const input = { model: candidate.id, apiKey, messages, maxOutputTokens, baseURL, letThink: body.letThink === true };
      upstream = await callProvider(provider, input, upstreamAbort.signal);
      if (provider === 'customOpenAI' && upstream.status === 400) {
        // Some local servers reject settings they do not know.
        await upstream.body?.cancel();
        upstream = await callProvider(provider, { ...input, plain: true }, upstreamAbort.signal);
      }
      if (upstream.ok) {
        failure = undefined;
        break;
      }
      const text = (await upstream.text().catch(() => '')).slice(0, 4000);
      failure = describeUpstreamFailure(provider, upstream.status, text, !isDemo);
      logChat('warn', 'chat_upstream_status', { ...logCtx, model: candidate.id }, { upstreamStatus: upstream.status, code: failure.code });
      if (failure.code !== 'model_unavailable') break;
    }
  } catch (err) {
    // Keep the demo reservation: the provider may have started work we will be billed for.
    if (req.signal.aborted) {
      logChat('info', 'chat_aborted', logCtx, { ms: Date.now() - started });
      return new Response(null, { status: 499 });
    }
    logChat('warn', 'chat_upstream_error', logCtx, { ms: Date.now() - started, error: (err as Error)?.name ?? 'unknown' });
    return provider === 'customOpenAI'
      ? fail(502, 'local_unreachable', 'Could not reach your model server. Check that it is running (in LM Studio: Developer, then Start server) and that the address in Chat Setup is right.')
      : fail(502, 'provider_error', `Could not reach ${PROVIDER_LABELS[provider]}. Try again in a moment.`);
  }

  if (failure || !upstream?.body) {
    await reservation?.settle(costMicros(candidates[0], spent.inputTokens!, spent.outputTokens!)); // Only the check did any work.
    const problem = failure ?? { status: 502, code: 'provider_error' as const, message: 'The provider sent an empty response.' };
    const suggestion = catalog[provider].find((m) => m.id !== used.id)?.id;
    if (isDemo && problem.code === 'model_unavailable') {
      return fail(503, 'demo_unavailable', `The free demo is unavailable right now. Try again later${orOwnKey(' or use your own key')}.`);
    }
    return fail(problem.status, problem.code, problem.message, {
      suggestedModel: problem.code === 'model_unavailable' ? suggestion : undefined,
      safety,
    });
  }

  const stream = relayStream(provider === 'customOpenAI', safety, upstream.body, PROVIDER_ADAPTERS[provider].read, {
    cancel: abortUpstream,
    async finish(outcome) {
      if (reservation && outcome.inputTokens !== undefined && outcome.outputTokens !== undefined) {
        await reservation.settle(costMicros(used, outcome.inputTokens, outcome.outputTokens) + costMicros(candidates[0], spent.inputTokens!, spent.outputTokens!));
      }
      logChat(outcome.error ? 'warn' : 'info', 'chat_response', { ...logCtx, model: used.id }, {
        ms: Date.now() - started,
        inputTokens: outcome.inputTokens,
        outputTokens: outcome.outputTokens,
        outcome: outcome.error ?? 'ok',
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, no-transform',
      'X-Accel-Buffering': 'no',
      'X-Chat-Model': encodeURIComponent(used.id),
    },
  });
}

async function callProvider(provider: LLMProvider, input: ProviderRequest, signal: AbortSignal): Promise<Response> {
  const { url, headers, body } = PROVIDER_ADAPTERS[provider].request(input);
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
    // A redirect could carry the key, or a request to a local server, somewhere unexpected.
    redirect: 'error',
    cache: 'no-store',
  });
}

/** Collects a short streamed answer, and adds up what it cost. */
async function readWhole(response: Response, read: (event: Record<string, unknown>) => StreamEvent, spent: StreamEvent): Promise<string> {
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`HTTP ${response.status}`);
  }
  let text = '';
  const used: StreamEvent = {};
  const parser = createSSEParser((data) => {
    if (data === '[DONE]') return;
    try {
      const event = read(JSON.parse(data));
      text += event.text ?? '';
      used.inputTokens = event.inputTokens ?? used.inputTokens;
      used.outputTokens = event.outputTokens ?? used.outputTokens;
    } catch {
      // A keep-alive or malformed event.
    }
  });
  const decoder = new TextDecoder();
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) parser.push(decoder.decode(chunk, { stream: true }));
  parser.flush();
  // Two questions are asked at once, and both are paid for.
  spent.inputTokens = (spent.inputTokens ?? 0) + (used.inputTokens ?? 0);
  spent.outputTokens = (spent.outputTokens ?? 0) + (used.outputTokens ?? 0);
  return text;
}

type StreamOutcome = {
  inputTokens?: number;
  outputTokens?: number;
  error?: ChatErrorCode;
};

/**
 * Re-emits any provider's stream in one format: `{safety}` with what the safety
 * check found, then `{choices:[{delta:{content}}]}`
 * events, an optional `{error}` or `{truncated}` event, then `[DONE]`.
 */
function relayStream(
  isLocal: boolean,
  safety: SafetyCheck | null,
  source: ReadableStream<Uint8Array>,
  read: (event: Record<string, unknown>) => StreamEvent,
  hooks: { cancel: () => void; finish: (outcome: StreamOutcome) => Promise<void> }
): ReadableStream<Uint8Array> {
  const reader = source.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const outcome: StreamOutcome = {};
  let sawText = false;
  let truncated = false;
  let cancelled = false;
  let queue: string[] = [];

  const send = (payload: unknown) => queue.push(`data: ${JSON.stringify(payload)}\n\n`);
  if (safety) send({ safety });
  const parser = createSSEParser((data) => {
    if (data === '[DONE]') return;
    let event: StreamEvent;
    try {
      event = read(JSON.parse(data));
    } catch {
      return; // A keep-alive or malformed event; the rest of the reply is still usable.
    }
    if (event.text) {
      sawText = true;
      send({ choices: [{ delta: { content: event.text } }] });
    }
    outcome.inputTokens = event.inputTokens ?? outcome.inputTokens;
    outcome.outputTokens = event.outputTokens ?? outcome.outputTokens;
    truncated ||= Boolean(event.truncated);
    if (event.blocked) outcome.error = 'blocked';
    else if (event.failed) outcome.error = 'provider_error';
  });

  const errorText: Partial<Record<ChatErrorCode, string>> = {
    blocked: 'The provider declined to answer that message. Try rephrasing it.',
    provider_error: isLocal
      ? 'The model stopped before finishing. Another app may have unloaded it or filled its memory. Try again.'
      : 'The provider stopped before finishing. Try again.',
    empty_response: 'The model returned an empty reply. Try again, or choose another model.',
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        while (queue.length === 0) {
          const { done, value } = await reader.read();
          if (!done) {
            parser.push(decoder.decode(value, { stream: true }));
            continue;
          }
          parser.flush();
          if (!sawText && !outcome.error) outcome.error = 'empty_response';
          if (outcome.error) send({ error: { code: outcome.error, message: errorText[outcome.error] } });
          else if (truncated) send({ truncated: true });
          queue.push('data: [DONE]\n\n');
          controller.enqueue(encoder.encode(queue.join('')));
          queue = [];
          // Before closing: the platform may stop this function once the response ends.
          await hooks.finish(outcome);
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(queue.join('')));
        queue = [];
      } catch {
        if (cancelled) return;
        outcome.error = 'provider_error';
        await hooks.finish(outcome);
        send({ error: { code: 'provider_error', message: errorText.provider_error } });
        controller.enqueue(encoder.encode(`${queue.join('')}data: [DONE]\n\n`));
        controller.close();
      }
    },
    async cancel() {
      cancelled = true;
      hooks.cancel();
      await reader.cancel().catch(() => {});
    },
  });
}

function rateLimitHeaders(decision: { limit: number; remaining: number; resetAt: number }) {
  return {
    'X-RateLimit-Limit': String(decision.limit),
    'X-RateLimit-Remaining': String(decision.remaining),
    'X-RateLimit-Reset': String(Math.ceil(decision.resetAt / 1000)),
    'Retry-After': String(Math.max(1, Math.ceil((decision.resetAt - Date.now()) / 1000))),
  };
}
