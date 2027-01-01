/**
 * Validation and access policy for the API routes. Message content never passes
 * through a logger here or anywhere else on the server.
 */

import type { LLMProvider } from '@/types/profile';
import { findModel, MODEL_CATALOG, type ModelCatalog } from '@/lib/models';
import { isLocalHost } from '@/lib/local-hosts';
import { isPublicPreview } from '@/lib/public-preview';
import {
  MAX_MESSAGES,
  MAX_MESSAGE_CHARS,
  MAX_SYSTEM_CHARS,
  MAX_TOTAL_CHARS,
} from '@/lib/chat-limits';

export { MAX_MESSAGES, MAX_MESSAGE_CHARS, MAX_SYSTEM_CHARS, MAX_TOTAL_CHARS };

export const VALID_PROVIDERS: LLMProvider[] = [
  'openai',
  'anthropic',
  'groq',
  'mistral',
  'google',
  'cloudflare',
  'customOpenAI',
];

/** Hard cap on raw request body size in bytes (defense in depth alongside Next limits). */
export const MAX_BODY_BYTES = 256 * 1024; // 256 KB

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
    .filter((s): s is LLMProvider => s !== 'customopenai' && (VALID_PROVIDERS as string[]).includes(s));
  return new Set(parsed.length > 0 ? parsed : ['groq']);
}

export function isChatDisabled(): boolean {
  const v = process.env.CHAT_DISABLED?.trim();
  return isPublicPreview || v === '1' || v?.toLowerCase() === 'true';
}

/**
 * A copy for invited testers: only the demo's own, safety-tested model answers.
 * Visitors' own keys, other models, and custom servers are refused.
 */
export function isDemoOnly(): boolean {
  const v = process.env.DEMO_ONLY?.trim().toLowerCase();
  return v === '1' || v === 'true';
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
    const maxChars = role === 'system' ? MAX_SYSTEM_CHARS : MAX_MESSAGE_CHARS;
    if (content.length > maxChars) {
      return {
        ok: false,
        status: 413,
        reason: `messages[${i}].content exceeds ${maxChars} chars`,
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

export function isModelAllowed(
  provider: LLMProvider,
  model: string,
  catalog: ModelCatalog = MODEL_CATALOG
): boolean {
  // Custom / local OpenAI-compatible endpoints accept any non-empty model id,
  // since the model catalog is determined by the user's local runtime.
  if (provider === 'customOpenAI') {
    return typeof model === 'string' && model.trim().length > 0 && model.length <= 200;
  }
  return Boolean(findModel(provider, model, catalog));
}

/**
 * Whether this server may call model servers on its own machine or network.
 *
 * True only when someone runs PsycheAgent on their own computer. A hosted
 * server has no business calling private addresses for a visitor, so there the
 * browser contacts the visitor's local server directly instead.
 */
export function isLocalProxyEnabled(): boolean {
  if (process.env.VERCEL) return false;
  return process.env.NODE_ENV !== 'production' || process.env.ALLOW_LOCAL_LLM_PROXY === 'true';
}

/**
 * SSRF guard for the customOpenAI provider. The server only contacts hosts in
 * ALLOWED_LLM_HOSTS, plus local addresses when `isLocalProxyEnabled()`.
 */
export interface BaseURLValidation {
  ok: boolean;
  url?: URL;
  reason?: string;
}

function parseAllowedHosts(): string[] {
  const raw = process.env.ALLOWED_LLM_HOSTS?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function validateCustomBaseURL(input: unknown): BaseURLValidation {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: false, reason: 'baseURL is required for the custom provider' };
  }
  const trimmed = input.trim();
  if (trimmed.length > 500) {
    return { ok: false, reason: 'baseURL is too long' };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'baseURL is not a valid URL' };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, reason: 'baseURL must use http(s)' };
  }
  if (url.username || url.password) {
    return { ok: false, reason: 'baseURL must not include credentials' };
  }

  const host = url.hostname.toLowerCase();
  const allowed = parseAllowedHosts().includes(host) || (isLocalProxyEnabled() && isLocalHost(host));
  if (!allowed) {
    return {
      ok: false,
      reason: 'This server cannot contact that address. Add its host to ALLOWED_LLM_HOSTS to permit it.',
    };
  }

  return { ok: true, url };
}
