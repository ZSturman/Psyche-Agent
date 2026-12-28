/**
 * Per-visitor rate limiter.
 *
 * Counters live in Upstash Redis when it is configured, which is what makes the
 * limits hold across serverless instances. Without Redis, or if Redis fails,
 * counting falls back to this process's memory so that people using their own
 * key are not locked out. The shared demo key never relies on this fallback:
 * see `demo-budget.ts`, which refuses requests it cannot count.
 */

import { isRedisConfigured, redisPipeline, redisToken } from '@/lib/server/redis';

type LimitDecision = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
};

export type RateLimitConfig = {
  windowSeconds: number;
  max: number;
  prefix: string;
};

let warnedNoBackend = false;
const memStore = new Map<string, { count: number; resetAt: number }>();

function memIncr(key: string, windowSeconds: number, limit: number): LimitDecision {
  const now = Date.now();
  let entry = memStore.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowSeconds * 1000 };
    memStore.set(key, entry);
    if (memStore.size > 5000) {
      for (const [k, v] of memStore) {
        if (v.resetAt <= now) memStore.delete(k);
      }
    }
  }
  entry.count += 1;
  return {
    allowed: entry.count <= limit,
    limit,
    remaining: Math.max(0, limit - entry.count),
    resetAt: entry.resetAt,
  };
}

export async function checkRateLimit(key: string, config: RateLimitConfig): Promise<LimitDecision> {
  const { windowSeconds, max, prefix } = config;
  const bucket = Math.floor(Date.now() / 1000 / windowSeconds);
  const fullKey = `${prefix}:${key}:${bucket}`;

  if (!isRedisConfigured()) {
    if (!warnedNoBackend) {
      warnedNoBackend = true;
      console.warn(
        '[psyche-agent] Redis is not configured; rate limits are counted per process and ' +
          'do not hold across serverless instances. See docs/SETUP.md.'
      );
    }
    return memIncr(fullKey, windowSeconds, max);
  }

  try {
    const [count, , ttl] = await redisPipeline([
      ['INCR', fullKey],
      ['EXPIRE', fullKey, String(windowSeconds), 'NX'],
      ['PTTL', fullKey],
    ]);
    const used = Number(count);
    const ttlMs = Number(ttl) > 0 ? Number(ttl) : windowSeconds * 1000;
    return {
      allowed: used <= max,
      limit: max,
      remaining: Math.max(0, max - used),
      resetAt: Date.now() + ttlMs,
    };
  } catch (err) {
    console.warn('[psyche-agent] rate-limit store failed, counting in memory:', (err as Error).message);
    return memIncr(fullKey, windowSeconds, max);
  }
}

const RANDOM_SALT = crypto.randomUUID();

/**
 * Hashes an IP into a short token for counters and logs, so the address itself
 * is never stored. The salt must be the same on every instance or each instance
 * would count the same visitor separately, so the Redis token is used when
 * IP_HASH_SALT is missing.
 */
export async function hashIp(ip: string): Promise<string> {
  const salt = process.env.IP_HASH_SALT?.trim() || redisToken() || RANDOM_SALT;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return Array.from(new Uint8Array(buf))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** One home or phone usually controls a whole IPv6 /64, so count it as one visitor. */
function normalizeIp(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const groups =
    tail === undefined
      ? start
      : [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/**
 * Client address from proxy headers. Vercel sets these itself and discards
 * values sent by the client; any other host must do the same for the per-visitor
 * limits to mean anything.
 */
export function extractClientIp(headers: Headers): string {
  const first = (name: string) => headers.get(name)?.split(',')[0]?.trim();
  const ip =
    (process.env.VERCEL ? first('x-vercel-forwarded-for') : undefined) ||
    first('x-forwarded-for') ||
    first('x-vercel-forwarded-for') ||
    first('x-real-ip');
  return ip ? normalizeIp(ip) : 'unknown';
}
