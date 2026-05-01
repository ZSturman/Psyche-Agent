import type { LLMProvider } from '@/types/profile';

/**
 * Phase 1 chat policy: shared constants, allow-lists, validation, and helpers
 * used by the /api/chat route to harden anonymous public traffic.
 *
 * No message content ever passes through this module's logger. Provenance,
 * provider, model, status, and timing only.
 */

import {
  ANTHROPIC_MODELS,
  GOOGLE_MODELS,
  GROQ_MODELS,
  MISTRAL_MODELS,
  OPENAI_MODELS,
} from '@/types/profile';

export const VALID_PROVIDERS: LLMProvider[] = [
  'openai',
  'anthropic',
  'groq',
  'mistral',
  'google',
];

/** Maximum number of messages in a single /api/chat POST. */
export const MAX_MESSAGES = 40;

/** Maximum length, in chars, of any single message's `content`. */
export const MAX_MESSAGE_CHARS = 8_000;

/** Maximum total length, in chars, of all messages combined. */
export const MAX_TOTAL_CHARS = 60_000;

/** Hard cap on raw request body size in bytes (defense in depth alongside Next limits). */
export const MAX_BODY_BYTES = 256 * 1024; // 256 KB

/** Per-provider model allow-list, derived from the canonical model registry. */
export const MODEL_ALLOW_LIST: Record<LLMProvider, Set<string>> = {
  openai: new Set(OPENAI_MODELS.map((m) => m.id)),
  anthropic: new Set(ANTHROPIC_MODELS.map((m) => m.id)),
  groq: new Set(GROQ_MODELS.map((m) => m.id)),
  mistral: new Set(MISTRAL_MODELS.map((m) => m.id)),
  google: new Set(GOOGLE_MODELS.map((m) => m.id)),
};

/**
 * Providers eligible for server-held "app" keys. Default = groq only (cheapest
 * free tier path for the soft launch). Operators can broaden via the
 * APP_KEY_PROVIDERS env var (comma-separated).
 *
 * BYOK passthrough is unaffected — visitors can still bring keys for any
 * provider in VALID_PROVIDERS.
 */
export function getAppKeyAllowedProviders(): Set<LLMProvider> {
  const raw = process.env.APP_KEY_PROVIDERS?.trim();
  if (!raw) return new Set<LLMProvider>(['groq']);
  const parsed = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is LLMProvider => (VALID_PROVIDERS as string[]).includes(s));
  return new Set(parsed.length > 0 ? parsed : ['groq']);
}

export function isChatDisabled(): boolean {
  const v = process.env.CHAT_DISABLED?.trim();
  return v === '1' || v?.toLowerCase() === 'true';
}

export function isProvider(value: unknown): value is LLMProvider {
  return typeof value === 'string' && (VALID_PROVIDERS as string[]).includes(value);
}

export type ChatRequestMessage = {
  role: 'user' | 'assistant' | 'system';
  content: string;
};

export type ValidationResult =
  | { ok: true; messages: ChatRequestMessage[] }
  | { ok: false; status: number; reason: string };

/**
 * Validates the shape, size, role, and content limits of an incoming /api/chat
 * messages payload. Does NOT log or transmit message content.
 */
export function validateMessages(input: unknown): ValidationResult {
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, status: 400, reason: 'messages must be a non-empty array' };
  }
  if (input.length > MAX_MESSAGES) {
    return { ok: false, status: 400, reason: `too many messages (max ${MAX_MESSAGES})` };
  }

  const out: ChatRequestMessage[] = [];
  let totalChars = 0;
  let systemSeen = false;

  for (let i = 0; i < input.length; i++) {
    const m = input[i];
    if (!m || typeof m !== 'object') {
      return { ok: false, status: 400, reason: `messages[${i}] is not an object` };
    }
    const role = (m as { role?: unknown }).role;
    const content = (m as { content?: unknown }).content;

    if (role !== 'user' && role !== 'assistant' && role !== 'system') {
      return { ok: false, status: 400, reason: `messages[${i}].role is invalid` };
    }
    if (typeof content !== 'string') {
      return { ok: false, status: 400, reason: `messages[${i}].content must be a string` };
    }
    if (content.length > MAX_MESSAGE_CHARS) {
      return {
        ok: false,
        status: 413,
        reason: `messages[${i}].content exceeds ${MAX_MESSAGE_CHARS} chars`,
      };
    }

    if (role === 'system') {
      if (systemSeen) {
        return { ok: false, status: 400, reason: 'multiple system messages are not allowed' };
      }
      if (i !== 0) {
        return {
          ok: false,
          status: 400,
          reason: 'system message, if present, must be first',
        };
      }
      systemSeen = true;
    }

    totalChars += content.length;
    if (totalChars > MAX_TOTAL_CHARS) {
      return { ok: false, status: 413, reason: `total message size exceeds ${MAX_TOTAL_CHARS} chars` };
    }

    out.push({ role, content });
  }

  return { ok: true, messages: out };
}

export function isModelAllowed(provider: LLMProvider, model: string): boolean {
  return MODEL_ALLOW_LIST[provider]?.has(model) ?? false;
}
