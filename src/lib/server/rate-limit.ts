/**
 * Phase 1 rate limiter for /api/chat.
 *
 * Backends:
 *   1. Upstash Redis (REST API, no SDK) when UPSTASH_REDIS_REST_URL +
 *      UPSTASH_REDIS_REST_TOKEN are present. Survives across serverless
 *      instances; the right answer in production.
 *   2. In-memory fallback (per-process Map) otherwise. Useful for local dev
 *      and acceptable at soft-launch scale on a single Vercel region; logs a
 *      warning once at module load so it isn't silently relied upon.
 *
 * Window strategy: fixed window per (key, bucket-second). Cheaper than sliding
 * window, sufficient for abuse protection at this scale, and round-trips in a
 * single Upstash REST call.
 */

type LimitDecision = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
};

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL?.trim();
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

let warnedNoBackend = false;

function memBackendWarn() {
  if (warnedNoBackend) return;
  warnedNoBackend = true;
  console.warn(
    '[psyche-agent] /api/chat rate-limit: no UPSTASH_REDIS_REST_* env vars set; ' +
      'using per-process in-memory fallback. Adequate for dev and single-instance ' +
      'preview deploys, but does not coordinate across serverless instances in production.'
  );
}

const memStore = new Map<string, { count: number; resetAt: number }>();

function memIncr(key: string, windowSeconds: number, limit: number): LimitDecision {
  const now = Date.now();
  const existing = memStore.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowSeconds * 1000;
    memStore.set(key, { count: 1, resetAt });
    if (memStore.size > 5000) {
      // best-effort GC
      for (const [k, v] of memStore) {
        if (v.resetAt <= now) memStore.delete(k);
      }
    }
    return { allowed: 1 <= limit, limit, remaining: Math.max(0, limit - 1), resetAt };
  }
  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

async function upstashIncr(
  key: string,
  windowSeconds: number,
  limit: number
): Promise<LimitDecision> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) {
    memBackendWarn();
    return memIncr(key, windowSeconds, limit);
  }

  // Pipelined: INCR then EXPIRE (NX) to set TTL only on first hit of a window.
  // Falls back to memory on any error so a Redis outage cannot take chat down.
  try {
    const res = await fetch(`${UPSTASH_URL}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, String(windowSeconds), 'NX'],
        ['PTTL', key],
      ]),
      // Tight timeout so a hanging Redis can't stall chat.
      signal: AbortSignal.timeout(1500),
    });

    if (!res.ok) throw new Error(`upstash status ${res.status}`);
    const data = (await res.json()) as Array<{ result?: number; error?: string }>;
    const count = Number(data[0]?.result ?? 0);
    const pttlMs = Number(data[2]?.result ?? windowSeconds * 1000);
    const resetAt = Date.now() + (pttlMs > 0 ? pttlMs : windowSeconds * 1000);

    return {
      allowed: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      resetAt,
    };
  } catch (err) {
    console.warn('[psyche-agent] upstash rate-limit failed, using memory fallback:', err);
    return memIncr(key, windowSeconds, limit);
  }
}

export type RateLimitConfig = {
  windowSeconds: number;
  max: number;
  prefix: string;
};

export async function checkRateLimit(
  key: string,
  config: RateLimitConfig
): Promise<LimitDecision> {
  const bucket = Math.floor(Date.now() / 1000 / config.windowSeconds);
  const fullKey = `${config.prefix}:${key}:${bucket}`;
  return upstashIncr(fullKey, config.windowSeconds, config.max);
}

/**
 * Increments and reads a daily counter, used for the global app-key spend
 * ceiling. Returns the current count after increment.
 */
export async function incrementDailyCounter(name: string): Promise<number> {
  const day = new Date().toISOString().slice(0, 10);
  const key = `psyche:daily:${name}:${day}`;
  // 25h TTL so the counter persists through DST/edge timing.
  const dec = await upstashIncr(key, 25 * 60 * 60, Number.MAX_SAFE_INTEGER);
  return dec.limit - dec.remaining;
}

/**
 * Hashes an IP into a short, non-reversible token suitable for logs without
 * retaining PII. Uses a build-time salt if available; otherwise a stable
 * per-process random salt (still non-PII, just less stable across deploys).
 */
const SALT = process.env.IP_HASH_SALT?.trim() || crypto.randomUUID();

export async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(`${SALT}:${ip}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  const arr = Array.from(new Uint8Array(buf)).slice(0, 8);
  return arr.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Best-effort IP extraction from a Next.js request's headers. Handles
 * x-forwarded-for, x-real-ip, and Vercel's x-vercel-forwarded-for.
 */
export function extractClientIp(headers: Headers): string {
  const xff = headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  return (
    headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip')?.trim() ||
    'unknown'
  );
}
