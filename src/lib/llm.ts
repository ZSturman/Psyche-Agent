import { applyBehavior } from '@/lib/behavior';
import { ChatError, type ChatErrorBody } from '@/lib/chat-errors';
import { trimHistory } from '@/lib/chat-limits';
import { offersHelpline } from '@/lib/crisis';
import { listLocalModels, localChatOptions, pickLocalModel, planLocalChat, type LocalModel } from '@/lib/local-models';
import { isLocalHost } from '@/lib/local-hosts';
import { getModelSafety, isBlockedModel } from '@/lib/model-safety';
import { createReplyFilter } from '@/lib/reply-filter';
import { readSafetyCheck, runSafetyCheck, SAFETY_CHECK_TOKENS, type SafetyCheck } from '@/lib/safety-check';
import { createSSEParser } from '@/lib/sse';
import { ChatMessage, LLMProvider, LLMRuntimeConfig, ResponseStyle } from '@/types/profile';

export interface StreamChatRequest {
  provider: LLMProvider;
  model: string;
  /** The visitor's own key. Leave out to use the shared demo key. */
  apiKey?: string;
  messages: { role: string; content: string }[];
  /** Required only for provider=customOpenAI. */
  baseURL?: string;
  /** Call the custom server from this browser instead of through /api/chat. */
  direct?: boolean;
  responseStyle?: ResponseStyle;
  debateMode?: boolean;
  /** Let a local model think first. Set by streamChat after private notes came back as the reply. */
  letThink?: boolean;
  /** Told what the safety check found, before any of the reply arrives. */
  onSafety?: (check: SafetyCheck) => void;
}

export interface StreamResult {
  text: string;
  /** The reply was cut off at the length limit. */
  truncated: boolean;
}

/**
 * How long to wait in silence. A local model may first have to load and read a
 * long conversation, but once words are arriving a long gap means it has stalled.
 */
const FIRST_TEXT_TIMEOUT_MS = 180_000;
const STALL_TIMEOUT_MS = 45_000;

/**
 * Sends a conversation and reports text as it arrives. Resolves with the whole
 * reply. Throws ChatError on failure, or an AbortError if cancelled.
 */
export async function streamChat(
  request: StreamChatRequest,
  onText: (textSoFar: string) => void,
  userSignal?: AbortSignal
): Promise<StreamResult> {
  try {
    return await attempt(request, onText, userSignal);
  } catch (err) {
    if (!(err instanceof ChatError && err.code === 'private_notes') || request.letThink) throw err;
    // Once more, letting the server separate the notes if it can.
    onText('');
    return attempt({ ...request, letThink: true }, onText, userSignal);
  }
}

async function attempt(
  request: StreamChatRequest,
  onText: (textSoFar: string) => void,
  userSignal?: AbortSignal
): Promise<StreamResult> {
  const watchdog = new AbortController();
  let timer = setTimeout(() => watchdog.abort(), FIRST_TEXT_TIMEOUT_MS);
  let started = false;
  const heardText = () => {
    started = true;
    clearTimeout(timer);
    timer = setTimeout(() => watchdog.abort(), STALL_TIMEOUT_MS);
  };
  const signal = userSignal ? AbortSignal.any([userSignal, watchdog.signal]) : watchdog.signal;
  try {
    return await readReply(request, onText, heardText, signal);
  } catch (err) {
    if (watchdog.signal.aborted && !userSignal?.aborted) {
      throw new ChatError('timed_out', started
        ? 'The model stopped partway through its reply. Try again.'
        : 'The model has not answered for three minutes. It may be busy or out of memory. Try again, or choose a smaller model.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function readReply(
  request: StreamChatRequest,
  onText: (textSoFar: string) => void,
  heardText: () => void,
  signal: AbortSignal
): Promise<StreamResult> {
  let concerned = false;
  const noted = (value: unknown) => {
    const check = readSafetyCheck(value);
    if (!check) return;
    concerned = check.risk >= 2;
    request.onSafety?.(check);
  };
  const response = request.direct ? await callLocalServer(request, noted, signal) : await callApi(request, noted, signal);
  const reader = response.body?.getReader();
  if (!reader) throw new ChatError('empty_response', 'The model returned an empty reply. Try again.');

  const decoder = new TextDecoder();
  let raw = '';
  let shown = '';
  const filter = createReplyFilter(request.messages.find((m) => m.role === 'system')?.content);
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
    if (event.safety) return noted(event.safety);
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
      raw += token;
      heardText();
      const { text } = filter(raw);
      if (text !== shown) onText((shown = text));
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
  const { text, problem } = filter(raw, true);
  if (problem) throw privateText(problem, concerned || offersHelpline(raw) || /suicid|self-harm/i.test(raw));
  if (!text.trim()) {
    throw new ChatError('empty_response', 'The model returned an empty reply. Try again, or choose another model.');
  }
  return { text, truncated };
}

function privateText(problem: 'notes' | 'instructions', danger: boolean): ChatError {
  return problem === 'notes'
    ? new ChatError('private_notes', 'The model sent its private notes instead of a reply, so they are not shown. Try again, or choose another model in Chat Setup.', undefined, danger)
    : new ChatError('repeated_instructions', 'The model repeated its instructions instead of answering, so the reply is not shown. You can read the character’s instructions under Prompt. Try asking in another way.', undefined, danger);
}

async function callApi(request: StreamChatRequest, noted: (check: unknown) => void, signal?: AbortSignal): Promise<Response> {
  let response: Response;
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: request.provider,
        model: request.model,
        apiKey: request.apiKey,
        baseURL: request.baseURL,
        responseStyle: request.responseStyle,
        debateMode: request.debateMode,
        letThink: request.letThink,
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
    noted(body?.safety);
    if (body?.error?.message) throw new ChatError(body.error.code, body.error.message, body.error.suggestedModel);
    throw new ChatError('provider_error', 'Something went wrong. Try again in a moment.');
  }
  return response;
}

/**
 * Why a page could not reach the visitor's own model server. A hosted copy is an
 * https page, and browsers differ: Chrome and Edge ask first, Firefox allows it,
 * and Safari never does.
 */
export async function explainLocalFailure(): Promise<string> {
  const base = 'Could not reach your local server from this page. ';
  if (typeof location !== 'undefined' && location.protocol === 'https:') {
    for (const name of ['loopback-network', 'local-network-access']) {
      const permission = await navigator.permissions?.query({ name: name as PermissionName }).catch(() => null);
      if (permission?.state === 'denied') {
        return `${base}Your browser is blocking this site from connecting to your own computer. Open the site settings beside the address, allow local network access, and try again.`;
      }
    }
    if (/^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent)) {
      return `${base}Safari does not let websites connect to your own computer. Use Chrome, Edge, or Firefox, or run PsycheAgent on your computer.`;
    }
  }
  return (
    `${base}Check that it is running and that it allows requests from websites (CORS). ` +
    'Browsers only allow this for localhost, so for a server elsewhere on your network, run PsycheAgent on your own computer.'
  );
}

async function callLocalServer(request: StreamChatRequest, noted: (check: unknown) => void, signal?: AbortSignal): Promise<Response> {
  if (isBlockedModel(request.model)) throw new ChatError('model_blocked', getModelSafety(request.model).note);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (request.apiKey) headers.Authorization = `Bearer ${request.apiKey}`;

  const baseURL = (request.baseURL ?? '').replace(/\/$/, '');
  const plan = await planLocalChat({ baseURL, apiKey: request.apiKey, model: request.model, messages: request.messages, maxTokens: 2048 });
  if (!plan.ok) {
    throw new ChatError('model_unavailable', 'That model is not installed on your model server.', plan.suggestedModel);
  }
  const safety = await runSafetyCheck(request.messages, async (messages, checkSignal) => {
    const ask = (options: object) =>
      fetch(`${baseURL}/chat/completions`, { method: 'POST', headers, body: JSON.stringify({ model: request.model, messages, ...options }), signal: checkSignal });
    let answer = await ask({ ...localChatOptions(SAFETY_CHECK_TOKENS.local, request.model), stream_options: undefined, temperature: 0 });
    if (answer.status === 400) answer = await ask({});
    const body = await answer.json();
    return String(body?.choices?.[0]?.message?.content ?? '');
  }, signal, plan.checkChars);
  noted(safety);

  const post = (options: object) =>
    fetch(`${baseURL}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: request.model,
        messages: applyBehavior(plan.messages, request.responseStyle ?? 'concise', request.debateMode ?? false, safety),
        stream: true,
        ...options,
      }),
      signal,
    });

  let response: Response;
  try {
    response = await post(localChatOptions(plan.maxTokens, request.model, request.letThink));
    // Some local servers reject settings they do not know.
    if (response.status === 400) response = await post({});
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ChatError('local_unreachable', await explainLocalFailure());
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
  models?: LocalModel[];
  /** The model to suggest first. */
  best?: string;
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
    const { models } = await listLocalModels(baseURL, key);
    return { ok: true, models, best: pickLocalModel(models)?.id };
  } catch (err) {
    if (/^HTTP \d+$/.test((err as Error).message)) return { ok: false, error: (err as Error).message };
    return { ok: false, error: direct ? await explainLocalFailure() : 'No answer from that address' };
  }
}

/** Exchanges an access code for a session cookie. Returns an error to show, or null. */
export async function unlockDemo(code: string): Promise<string | null> {
  try {
    const response = await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (response.ok) return null;
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    return body?.error ?? 'That did not work. Try again in a moment.';
  } catch {
    return 'Could not reach PsycheAgent. Check your connection and try again.';
  }
}
