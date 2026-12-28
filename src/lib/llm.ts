import { applyBehavior } from '@/lib/behavior';
import { ChatError, type ChatErrorBody } from '@/lib/chat-errors';
import { trimHistory } from '@/lib/chat-limits';
import { isLocalHost } from '@/lib/local-hosts';
import { createSSEParser } from '@/lib/sse';
import { ChatMessage, LLMProvider, LLMRuntimeConfig, ResponseStyle } from '@/types/profile';

export interface StreamChatRequest {
  provider: LLMProvider;
  model: string;
  /** The visitor's own key. Leave out to use the shared demo key. */
  apiKey?: string;
  /** Access code for the shared demo key, when the site asks for one. */
  demoCode?: string;
  messages: { role: string; content: string }[];
  /** Required only for provider=customOpenAI. */
  baseURL?: string;
  /** Call the custom server from this browser instead of through /api/chat. */
  direct?: boolean;
  responseStyle?: ResponseStyle;
  debateMode?: boolean;
}

export interface StreamResult {
  text: string;
  /** The reply was cut off at the length limit. */
  truncated: boolean;
}

/**
 * Sends a conversation and reports text as it arrives. Resolves with the whole
 * reply. Throws ChatError on failure, or an AbortError if cancelled.
 */
export async function streamChat(
  request: StreamChatRequest,
  onText: (textSoFar: string) => void,
  signal?: AbortSignal
): Promise<StreamResult> {
  const response = request.direct ? await callLocalServer(request, signal) : await callApi(request, signal);
  const reader = response.body?.getReader();
  if (!reader) throw new ChatError('empty_response', 'The model returned an empty reply. Try again.');

  const decoder = new TextDecoder();
  let text = '';
  let truncated = false;
  let failure: ChatError | null = null;

  const parser = createSSEParser((data) => {
    if (data === '[DONE]') return;
    let event;
    try {
      event = JSON.parse(data);
    } catch {
      return; // Keep-alive or malformed event.
    }
    if (event.error) {
      failure = new ChatError(
        event.error.code ?? 'provider_error',
        event.error.code ? event.error.message : 'The model server stopped before finishing. Try again.'
      );
      return;
    }
    if (event.truncated || event.choices?.[0]?.finish_reason === 'length') truncated = true;
    const token = event.choices?.[0]?.delta?.content;
    if (typeof token === 'string' && token) {
      text += token;
      onText(text);
    }
  });

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.push(decoder.decode(value, { stream: true }));
    }
    parser.flush();
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ChatError('provider_error', 'The connection dropped before the reply finished. Try again.');
  } finally {
    reader.releaseLock();
  }

  if (failure) throw failure;
  if (!text.trim()) {
    throw new ChatError('empty_response', 'The model returned an empty reply. Try again, or choose another model.');
  }
  return { text, truncated };
}

async function callApi(request: StreamChatRequest, signal?: AbortSignal): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  // Header values must be plain ASCII; anything else could never match a code anyway.
  if (request.demoCode && /^[\x20-\x7e]+$/.test(request.demoCode)) headers['x-demo-code'] = request.demoCode;

  let response: Response;
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        provider: request.provider,
        model: request.model,
        apiKey: request.apiKey,
        baseURL: request.baseURL,
        responseStyle: request.responseStyle,
        debateMode: request.debateMode,
        messages: request.messages,
      }),
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ChatError('provider_error', 'Could not reach PsycheAgent. Check your connection and try again.');
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ChatErrorBody | null;
    if (body?.error?.message) throw new ChatError(body.error.code, body.error.message, body.error.suggestedModel);
    throw new ChatError('provider_error', 'Something went wrong. Try again in a moment.');
  }
  return response;
}

const LOCAL_HELP =
  'Could not reach your local server from this page. Check that it is running and that it allows requests from websites (CORS). ' +
  'Browsers only allow this for localhost, so for a server elsewhere on your network, run PsycheAgent on your own computer.';

async function callLocalServer(request: StreamChatRequest, signal?: AbortSignal): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (request.apiKey) headers.Authorization = `Bearer ${request.apiKey}`;

  let response: Response;
  try {
    response = await fetch(`${(request.baseURL ?? '').replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: request.model,
        messages: applyBehavior(request.messages, request.responseStyle ?? 'concise', request.debateMode ?? false),
        stream: true,
      }),
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ChatError('local_unreachable', LOCAL_HELP);
  }
  if (response.status === 404) {
    throw new ChatError('model_unavailable', 'Your local server does not have this model. Use “Test connection” to list its models.');
  }
  if (!response.ok) {
    throw new ChatError('provider_error', `Your local server returned an error (HTTP ${response.status}).`);
  }
  return response;
}

/** Hosted copies cannot reach the visitor's computer, so the browser has to. */
export function shouldCallDirectly(provider: LLMProvider, baseURL: string, runtime: LLMRuntimeConfig): boolean {
  if (provider !== 'customOpenAI' || runtime.localProxy) return false;
  try {
    return isLocalHost(new URL(baseURL).hostname);
  } catch {
    return false;
  }
}

/** Builds the request, dropping the oldest messages when a conversation gets too long to send. */
export function formatMessages(
  systemPrompt: string,
  chatHistory: ChatMessage[]
): { role: string; content: string }[] {
  return trimHistory([
    { role: 'system', content: systemPrompt },
    ...chatHistory.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: m.content })),
  ]);
}

export async function fetchLLMRuntimeConfig(signal?: AbortSignal): Promise<LLMRuntimeConfig> {
  const response = await fetch('/api/chat', { method: 'GET', signal, cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load chat settings (${response.status})`);
  return response.json() as Promise<LLMRuntimeConfig>;
}

export interface CustomEndpointProbeResult {
  ok: boolean;
  models?: string[];
  error?: string;
}

/** Checks a custom endpoint and lists its models, through whichever route chat will use. */
export async function probeCustomEndpoint(
  baseURL: string,
  apiKey: string | undefined,
  direct: boolean
): Promise<CustomEndpointProbeResult> {
  const key = apiKey?.trim();
  try {
    if (!direct) {
      const response = await fetch('/api/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseURL, apiKey: key || undefined }),
      });
      return (await response.json()) as CustomEndpointProbeResult;
    }
    const response = await fetch(`${baseURL.replace(/\/$/, '')}/models`, {
      headers: key ? { Authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { ok: false, error: `HTTP ${response.status}` };
    const data = (await response.json()) as { data?: { id?: string }[] };
    const models = Array.isArray(data?.data)
      ? data.data.map((m) => m?.id).filter((id): id is string => Boolean(id))
      : [];
    return { ok: true, models };
  } catch {
    return { ok: false, error: direct ? LOCAL_HELP : 'No answer from that address' };
  }
}
