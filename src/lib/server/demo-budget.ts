/**
 * Spending limits for the shared demo key.
 *
 * Every demo request reserves its worst-case cost before the provider is
 * called, and the reservation is corrected to the real cost once the provider
 * reports token usage. If the total cannot be counted reliably, the request is
 * refused: an uncounted request is an unlimited bill.
 *
 * Amounts are whole micro-dollars (1 USD = 1,000,000) to avoid rounding drift.
 */

import type { ModelInfo } from '@/lib/models';
import { isRedisConfigured, redisPipeline } from '@/lib/server/redis';

const MICROS = 1_000_000;

export interface DemoLimits {
  dailyMicros: number;
  monthlyMicros: number;
  dailyRequests: number;
  dailyRequestsPerVisitor: number;
}

/** Unset means the default. Anything that is not a number ≥ 0 means 0, so a typo closes the demo. */
function readLimit(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (Number.isFinite(value) && value >= 0) return value;
  console.warn(`[psyche-agent] ${name} is not a valid number; treating it as 0.`);
  return 0;
}

export function getDemoLimits(): DemoLimits {
  return {
    dailyMicros: Math.floor(readLimit('DEMO_DAILY_USD_LIMIT', 0.5) * MICROS),
    monthlyMicros: Math.floor(readLimit('DEMO_MONTHLY_USD_LIMIT', 5) * MICROS),
    dailyRequests: Math.floor(readLimit('APP_KEY_DAILY_CEILING', 500)),
    dailyRequestsPerVisitor: Math.floor(readLimit('DEMO_DAILY_MESSAGES_PER_VISITOR', 20)),
  };
}

/** Whole micro-dollars, rounded up. USD per million tokens equals micro-dollars per token. */
export function costMicros(model: ModelInfo, inputTokens: number, outputTokens: number): number {
  if (model.inputPerMillion === undefined || model.outputPerMillion === undefined) {
    throw new Error(`model ${model.id} has no price`);
  }
  return Math.ceil(inputTokens * model.inputPerMillion + outputTokens * model.outputPerMillion);
}

/**
 * Deliberately high. English averages about 4 characters per token; this assumes
 * 2, and up to 2 tokens for each character outside ASCII.
 */
export function estimateInputTokens(messages: { content: string }[]): number {
  let tokens = 200;
  for (const { content } of messages) {
    const ascii = content.replace(/[^\x00-\x7f]/g, '').length;
    tokens += 8 + Math.ceil(ascii / 2) + (content.length - ascii) * 2;
  }
  return tokens;
}

type Counter = { key: string; by: number; limit: number; ttlSeconds: number };

const memory = new Map<string, { value: number; expiresAt: number }>();

function memoryAdd(key: string, by: number, ttlSeconds: number): number {
  const now = Date.now();
  const entry = memory.get(key);
  if (entry && entry.expiresAt > now) {
    entry.value += by;
    return entry.value;
  }
  memory.set(key, { value: by, expiresAt: now + ttlSeconds * 1000 });
  return by;
}

/** Test helper. */
export function resetDemoMemory(): void {
  memory.clear();
}

/**
 * Counting in memory is only sound with a single process, so production needs
 * Redis unless the operator states that there is only one process.
 */
export function isDemoStoreReady(): boolean {
  if (isRedisConfigured()) return true;
  return process.env.NODE_ENV !== 'production' || process.env.DEMO_ALLOW_MEMORY_STORE === 'true';
}

async function add(counters: Pick<Counter, 'key' | 'by' | 'ttlSeconds'>[]): Promise<number[]> {
  if (!isRedisConfigured()) return counters.map((c) => memoryAdd(c.key, c.by, c.ttlSeconds));
  const results = await redisPipeline(
    counters.flatMap((c) => [
      ['INCRBY', c.key, String(c.by)],
      ['EXPIRE', c.key, String(c.ttlSeconds), 'NX'],
    ])
  );
  const totals = counters.map((_, i) => Number(results[i * 2]));
  if (totals.some((n) => !Number.isFinite(n))) throw new Error('unexpected counter value');
  return totals;
}

const DAY = 24 * 60 * 60;

function spendKeys(now = new Date()) {
  const iso = now.toISOString();
  return {
    day: `psyche:demo:usd:${iso.slice(0, 10)}`,
    month: `psyche:demo:usd:${iso.slice(0, 7)}`,
    requests: `psyche:demo:requests:${iso.slice(0, 10)}`,
    visitor: (id: string) => `psyche:demo:visitor:${id}:${iso.slice(0, 10)}`,
  };
}

export type DemoDenial = 'visitor_limit' | 'budget' | 'unavailable';

export interface DemoReservation {
  /** Replaces the reserved amount with the real cost. */
  settle(actualMicros: number): Promise<void>;
}

export async function reserveDemoSpend(
  visitorId: string,
  maxCostMicros: number
): Promise<{ ok: true; reservation: DemoReservation } | { ok: false; reason: DemoDenial }> {
  if (!isDemoStoreReady()) return { ok: false, reason: 'unavailable' };

  const limits = getDemoLimits();
  const keys = spendKeys();
  const counters: Counter[] = [
    { key: keys.day, by: maxCostMicros, limit: limits.dailyMicros, ttlSeconds: 2 * DAY },
    { key: keys.month, by: maxCostMicros, limit: limits.monthlyMicros, ttlSeconds: 32 * DAY },
    { key: keys.requests, by: 1, limit: limits.dailyRequests, ttlSeconds: 2 * DAY },
    { key: keys.visitor(visitorId), by: 1, limit: limits.dailyRequestsPerVisitor, ttlSeconds: 2 * DAY },
  ];

  let totals: number[];
  try {
    totals = await add(counters);
  } catch (err) {
    console.warn('[psyche-agent] demo budget store failed; refusing demo request:', (err as Error).message);
    return { ok: false, reason: 'unavailable' };
  }

  const over = counters.map((c, i) => totals[i] > c.limit);
  if (over.some(Boolean)) {
    // Undo. If this fails the counters stay too high, which only errs on the safe side.
    await add(counters.map((c) => ({ ...c, by: -c.by }))).catch(() => {});
    return { ok: false, reason: over[0] || over[1] || over[2] ? 'budget' : 'visitor_limit' };
  }

  let settled = false;
  return {
    ok: true,
    reservation: {
      async settle(actualMicros) {
        if (settled) return;
        settled = true;
        const difference = Math.ceil(actualMicros) - maxCostMicros;
        if (difference === 0) return;
        try {
          await add(counters.slice(0, 2).map((c) => ({ ...c, by: difference })));
        } catch (err) {
          console.warn('[psyche-agent] demo budget settle failed:', (err as Error).message);
        }
      },
    },
  };
}

/** Whether the demo has anything left today, without reserving. */
export async function isDemoBudgetLeft(): Promise<boolean> {
  if (!isDemoStoreReady()) return false;
  const limits = getDemoLimits();
  const keys = spendKeys();
  const names = [keys.day, keys.month, keys.requests];
  const caps = [limits.dailyMicros, limits.monthlyMicros, limits.dailyRequests];
  try {
    const used = isRedisConfigured()
      ? ((await redisPipeline([['MGET', ...names]]))[0] as (string | null)[]).map((v) => Number(v ?? 0))
      : names.map((k) => memory.get(k)?.value ?? 0);
    return used.every((value, i) => value < caps[i]);
  } catch {
    return false;
  }
}
