import { ChatMessage, LLMProvider, LLMRuntimeConfig, ResponseStyle } from '@/types/profile';

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (error: Error) => void;
}

export interface StreamChatOptions {
  /** Required only for provider=customOpenAI. */
  baseURL?: string;
  /** Controls reply length. Defaults to 'concise'. */
  responseStyle?: ResponseStyle;
  /** When true, persona challenges the user's reasoning Socratically. */
  debateMode?: boolean;
}

export async function streamChat(
  provider: LLMProvider,
  model: string,
  apiKey: string | undefined,
  messages: { role: string; content: string }[],
  callbacks: StreamCallbacks,
  signal?: AbortSignal,
  options?: StreamChatOptions
): Promise<void> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider,
      model,
      apiKey,
      baseURL: options?.baseURL,
      responseStyle: options?.responseStyle,
      debateMode: options?.debateMode,
      messages,
    }),
    signal,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Chat API error (${response.status}): ${error}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n').filter(l => l.startsWith('data: '));
      for (const line of lines) {
        const data = line.slice(6);
        if (data === '[DONE]') {
          callbacks.onDone();
          return;
        }
        try {
          const parsed = JSON.parse(data);
          // OpenAI-compatible format (OpenAI, Groq, Mistral, Google-transformed, customOpenAI)
          const openaiToken = parsed.choices?.[0]?.delta?.content;
          if (typeof openaiToken === 'string' && openaiToken) {
            callbacks.onToken(openaiToken);
            continue;
          }
          // Anthropic native SSE format
          if (parsed.type === 'content_block_delta') {
            const token = parsed.delta?.text;
            if (token) callbacks.onToken(token);
          }
        } catch {
          // skip malformed chunks
        }
      }
    }
    callbacks.onDone();
  } finally {
    reader.releaseLock();
  }
}

export function formatMessages(
  systemPrompt: string,
  chatHistory: ChatMessage[]
): { role: string; content: string }[] {
  return [
    { role: 'system', content: systemPrompt },
    ...chatHistory.filter(m => m.role !== 'system').map(m => ({
      role: m.role,
      content: m.content,
    })),
  ];
}

export async function fetchLLMRuntimeConfig(signal?: AbortSignal): Promise<LLMRuntimeConfig> {
  const response = await fetch('/api/chat', {
    method: 'GET',
    signal,
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Could not load chat runtime config (${response.status}): ${error}`);
  }

  return response.json() as Promise<LLMRuntimeConfig>;
}

export interface CustomEndpointProbeResult {
  ok: boolean;
  models?: string[];
  error?: string;
}

/**
 * Best-effort connectivity probe for an OpenAI-compatible endpoint (LM Studio,
 * Ollama, vLLM, …). Tries `GET {baseURL}/models` directly from the browser.
 * Local servers usually allow CORS or run on localhost where the browser will
 * allow the request; if not, we fall back to reporting the error and let the
 * user enter the model name manually.
 */
export async function probeCustomEndpoint(
  baseURL: string,
  apiKey?: string,
  signal?: AbortSignal
): Promise<CustomEndpointProbeResult> {
  try {
    const url = `${baseURL.replace(/\/$/, '')}/models`;
    const headers: Record<string, string> = {};
    if (apiKey?.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;
    const response = await fetch(url, { method: 'GET', headers, signal });
    if (!response.ok) {
      return { ok: false, error: `HTTP ${response.status}` };
    }
    const data = (await response.json()) as { data?: { id?: string }[] };
    const models = Array.isArray(data?.data)
      ? data.data.map((m) => m?.id).filter((id): id is string => Boolean(id))
      : [];
    return { ok: true, models };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message ?? 'Network error' };
  }
}
