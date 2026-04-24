import { NextRequest } from 'next/server';
import {
  ANTHROPIC_MODELS,
  GOOGLE_MODELS,
  GROQ_MODELS,
  LLMProvider,
  LLMRuntimeConfig,
  MISTRAL_MODELS,
  OPENAI_MODELS,
} from '@/types/profile';

const VALID_PROVIDERS: LLMProvider[] = ['openai', 'anthropic', 'groq', 'mistral', 'google'];

const OPENAI_COMPATIBLE_BASE_URLS: Partial<Record<LLMProvider, string>> = {
  openai: 'https://api.openai.com/v1',
  groq: 'https://api.groq.com/openai/v1',
  mistral: 'https://api.mistral.ai/v1',
};

type ChatRequestMessage = {
  role: string;
  content: string;
};

function isProvider(value: unknown): value is LLMProvider {
  return typeof value === 'string' && VALID_PROVIDERS.includes(value as LLMProvider);
}

function getEnvKey(provider: LLMProvider): string | undefined {
  switch (provider) {
    case 'openai': return process.env.OPENAI_API_KEY;
    case 'anthropic': return process.env.ANTHROPIC_API_KEY;
    case 'groq': return process.env.GROQ_API_KEY;
    case 'mistral': return process.env.MISTRAL_API_KEY;
    case 'google': return process.env.GOOGLE_API_KEY;
  }
}

function getProviderAvailability(): Record<LLMProvider, boolean> {
  return {
    openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    groq: Boolean(process.env.GROQ_API_KEY?.trim()),
    mistral: Boolean(process.env.MISTRAL_API_KEY?.trim()),
    google: Boolean(process.env.GOOGLE_API_KEY?.trim()),
  };
}

function getDefaultRuntimeConfig(): LLMRuntimeConfig {
  const availability = getProviderAvailability();

  const preferredOrder: LLMProvider[] = ['openai', 'groq', 'anthropic', 'mistral', 'google'];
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
  };
  return `No ${names[provider]} credentials are configured. Add your own API key in Chat Setup.`;
}

async function proxyOpenAICompatibleResponse(
  provider: LLMProvider,
  model: string,
  apiKey: string,
  messages: ChatRequestMessage[]
): Promise<Response> {
  const baseUrl = OPENAI_COMPATIBLE_BASE_URLS[provider];
  if (!baseUrl) {
    return new Response(`Internal error: no base URL for provider ${provider}`, { status: 500 });
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages, stream: true }),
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
  messages: ChatRequestMessage[]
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
      max_tokens: 4096,
      system: system || undefined,
      messages: conversation,
      stream: true,
    }),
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
  messages: ChatRequestMessage[]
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
        controller.error(err);
      } finally {
        reader.releaseLock();
        controller.close();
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
  const body = await req.json();
  const { provider, model, apiKey, messages } = body as {
    provider?: unknown;
    model?: unknown;
    apiKey?: unknown;
    messages?: ChatRequestMessage[];
  };

  if (!isProvider(provider)) {
    return new Response('Unsupported provider requested.', { status: 400 });
  }

  if (typeof model !== 'string' || !model.trim()) {
    return new Response('Model is required.', { status: 400 });
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    return new Response('At least one message is required.', { status: 400 });
  }

  const resolvedApiKey = resolveApiKey(provider, typeof apiKey === 'string' ? apiKey : undefined);
  if (!resolvedApiKey) {
    return new Response(buildMissingCredentialMessage(provider), { status: 400 });
  }

  if (provider === 'anthropic') {
    return proxyAnthropicResponse(model, resolvedApiKey, messages);
  }

  if (provider === 'google') {
    return proxyGoogleResponse(model, resolvedApiKey, messages);
  }

  return proxyOpenAICompatibleResponse(provider, model, resolvedApiKey, messages);
}
