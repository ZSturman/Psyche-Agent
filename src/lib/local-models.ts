/**
 * Working with model servers on the visitor's own computer. Used by the chat
 * route, and by the browser when a hosted copy of PsycheAgent has to leave the
 * local server to it.
 *
 * Any OpenAI-compatible server works. LM Studio also reports which models are
 * loaded and how much text they can hold, and that is used when present.
 */
import { trimHistory } from '@/lib/chat-limits';
import { SAFETY_DIRECTIVE } from '@/lib/behavior';
import { isBlockedModel } from '@/lib/model-safety';
import { safetyCheckRoom } from '@/lib/safety-check';

export interface LocalModel {
  id: string;
  /** Undefined when the server does not say. */
  loaded?: boolean;
  contextTokens?: number;
}

interface LocalModelList {
  models: LocalModel[];
  /** The server named every installed model, so one that is missing cannot be used. */
  complete: boolean;
}

/** What LM Studio usually gives a model it loads on request. */
const USUAL_CONTEXT_TOKENS = 8192;

/**
 * Best first, from the comparison in docs/LOCAL_MODELS.md. Used only when nothing
 * suitable is already loaded.
 */
const PREFERRED = ['gemma-4-12b', 'qwen3.5-9b', 'qwen3-vl-8b'];

/** Models that cannot hold a conversation, or are made for something else. */
const NOT_FOR_CHAT = /embed|rerank|whisper|tts|coder/i;

/**
 * Gemma 4 E4B and its smaller sibling. Told not to think, they do so anyway but
 * leave out the mark that lets the server hide it. See docs/LOCAL_MODELS.md.
 */
const CANNOT_STOP_THINKING = /gemma-?4-e[24]b/i;

export function pickLocalModel(models: LocalModel[]): LocalModel | undefined {
  const chat = models.filter((m) => !NOT_FOR_CHAT.test(m.id) && !isBlockedModel(m.id));
  const rank = (m: LocalModel) => {
    const index = PREFERRED.findIndex((name) => m.id.toLowerCase().includes(name));
    return index === -1 ? PREFERRED.length : index;
  };
  // A loaded model answers at once and needs no more memory.
  return chat.sort((a, b) => Number(b.loaded ?? false) - Number(a.loaded ?? false) || rank(a) - rank(b))[0] ?? models.find((m) => !isBlockedModel(m.id));
}

/* eslint-disable @typescript-eslint/no-explicit-any -- untyped JSON from servers we do not control */

export async function listLocalModels(baseURL: string, apiKey?: string, timeoutMs = 5000): Promise<LocalModelList> {
  const base = baseURL.replace(/\/$/, '');
  const init = (): RequestInit => ({
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'error',
    cache: 'no-store',
  });
  const [listed, details] = await Promise.all([
    fetch(`${base}/models`, init()).then(async (r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<any>;
    }),
    fetch(`${base.replace(/\/v1$/, '')}/api/v0/models`, init())
      .then((r) => (r.ok ? (r.json() as Promise<any>) : null))
      .catch(() => null),
  ]);

  const info = new Map<string, any>();
  for (const m of Array.isArray(details?.data) ? details.data : []) {
    if (typeof m?.id === 'string' && typeof m.state === 'string') info.set(m.id, m);
  }
  const models: LocalModel[] = [];
  for (const m of (Array.isArray(listed?.data) ? listed.data : []).slice(0, 200)) {
    if (typeof m?.id !== 'string') continue;
    const extra = info.get(m.id);
    if (extra?.type === 'embeddings') continue;
    const loaded = extra ? extra.state === 'loaded' : undefined;
    const context = extra?.loaded_context_length ?? (extra ? Math.min(extra.max_context_length ?? Infinity, USUAL_CONTEXT_TOKENS) : m.max_context_length);
    models.push({ id: m.id, loaded, contextTokens: Number.isFinite(context) ? context : undefined });
  }
  return { models, complete: info.size > 0 };
}

/* eslint-enable @typescript-eslint/no-explicit-any */

type Message = { role: string; content: string };

/** Characters added after trimming: the safety rules, reply length, debate mode, and one or two notes. */
const DIRECTIVE_CHARS = SAFETY_DIRECTIVE.length + 3500;
/** Cautious both ways: English is a little over four characters to a token, and many other languages are lower. */
function charsPerToken(messages: Message[]): number {
  const text = messages.filter((m) => m.role !== 'system').map((m) => m.content).join('');
  const beyondEnglish = text.match(/[^\x00-\x7F‘’“”–—…•]/g)?.length ?? 0;
  return beyondEnglish > text.length / 100 ? 3 : 3.8;
}

export type LocalChatPlan<T extends Message> =
  | { ok: true; messages: T[]; maxTokens: number; /** Room for the safety check, which reads the whole conversation. */ checkChars?: number }
  | { ok: false; suggestedModel?: string };

/**
 * Fits a conversation to what the chosen model can hold, or suggests another
 * model if that one is not installed. If the server says nothing useful, the
 * conversation is returned unchanged.
 */
export async function planLocalChat<T extends Message>(
  request: { baseURL: string; apiKey?: string; model: string; messages: T[]; maxTokens: number }
): Promise<LocalChatPlan<T>> {
  const { baseURL, apiKey, model, messages, maxTokens } = request;
  let list: LocalModelList;
  try {
    list = await listLocalModels(baseURL, apiKey, 3000);
  } catch {
    return { ok: true, messages, maxTokens }; // The chat request itself will report what is wrong.
  }
  const found = list.models.find((m) => m.id === model);
  if (!found) {
    return list.complete ? { ok: false, suggestedModel: pickLocalModel(list.models)?.id } : { ok: true, messages, maxTokens };
  }
  if (!found.contextTokens) return { ok: true, messages, maxTokens };
  const reply = Math.min(maxTokens, Math.floor(found.contextTokens / 5));
  const room = Math.floor((found.contextTokens - reply) * charsPerToken(messages)) - DIRECTIVE_CHARS;
  return { ok: true, messages: trimHistory(messages, Math.max(room, 2000)), maxTokens: reply, checkChars: safetyCheckRoom(found.contextTokens) };
}

/**
 * Settings for a local chat request. Hidden reasoning is turned off because on a
 * personal computer it multiplies the wait and the persona gains nothing from it.
 * With `letThink`, or for Gemma 4 E4B, which cannot stop, the server hides it instead.
 */
export function localChatOptions(maxTokens: number, model = '', letThink = false): object {
  return {
    max_tokens: maxTokens,
    ...(letThink || CANNOT_STOP_THINKING.test(model) ? {} : { reasoning_effort: 'none' }),
    stream_options: { include_usage: true },
  };
}
