import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  costMicros,
  estimateInputTokens,
  getDemoLimits,
  isDemoBudgetLeft,
  isDemoStoreReady,
  reserveDemoSpend,
  resetDemoMemory,
} from '@/lib/server/demo-budget';

beforeEach(() => {
  resetDemoMemory();
  vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
  vi.stubEnv('KV_REST_API_URL', '');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('limits', () => {
  it('closes the demo when a limit is mistyped', () => {
    vi.stubEnv('DEMO_DAILY_USD_LIMIT', '$5');
    expect(getDemoLimits().dailyMicros).toBe(0);
  });

  it('rounds cost up and overestimates tokens', () => {
    expect(costMicros({ id: 'm', label: 'm', inputPerMillion: 0.1, outputPerMillion: 0.5 }, 1, 1)).toBe(1);
    expect(estimateInputTokens([{ content: 'a'.repeat(4000) }])).toBeGreaterThan(1000);
    expect(estimateInputTokens([{ content: '語'.repeat(1000) }])).toBeGreaterThan(1000);
  });
});

describe('reserveDemoSpend', () => {
  it.each([['DEMO_DAILY_USD_LIMIT'], ['DEMO_MONTHLY_USD_LIMIT']])('never lets reservations pass %s', async (name) => {
    vi.stubEnv(name, '0.001');
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => reserveDemoSpend(`v${i}`, 300)));
    expect(results.filter((r) => r.ok)).toHaveLength(3);
    expect(results.find((r) => !r.ok)).toMatchObject({ reason: 'budget' });
  });

  it('returns the unused part once the real cost is known, only once', async () => {
    vi.stubEnv('DEMO_DAILY_USD_LIMIT', '0.001');
    const first = await reserveDemoSpend('a', 1000);
    expect(await isDemoBudgetLeft()).toBe(false);
    if (!first.ok) throw new Error('expected a reservation');
    await first.reservation.settle(100);
    await first.reservation.settle(0);
    expect((await reserveDemoSpend('a', 900)).ok).toBe(true);
    expect((await reserveDemoSpend('a', 1)).ok).toBe(false);
  });

  it('limits one visitor without affecting others', async () => {
    vi.stubEnv('DEMO_DAILY_MESSAGES_PER_VISITOR', '1');
    expect((await reserveDemoSpend('a', 1)).ok).toBe(true);
    expect(await reserveDemoSpend('a', 1)).toEqual({ ok: false, reason: 'visitor_limit' });
    expect((await reserveDemoSpend('b', 1)).ok).toBe(true);
  });

  it('refuses in production without Redis, and when Redis fails', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(isDemoStoreReady()).toBe(false);
    expect(await reserveDemoSpend('a', 1)).toEqual({ ok: false, reason: 'unavailable' });

    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 500 })));
    expect(await reserveDemoSpend('a', 1)).toEqual({ ok: false, reason: 'unavailable' });
    expect(await isDemoBudgetLeft()).toBe(false);
  });

  it('counts in Redis, sets every counter to expire, and undoes a refused request', async () => {
    const store = new Map<string, number>();
    const expiring = new Set<string>();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token');
    vi.stubEnv('DEMO_DAILY_USD_LIMIT', '0.001');
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      const commands = JSON.parse(String(init.body)) as string[][];
      return Response.json(commands.map(([name, key, ...rest]) => {
        if (name === 'INCRBY') {
          store.set(key, (store.get(key) ?? 0) + Number(rest[0]));
          return { result: store.get(key) };
        }
        if (name === 'EXPIRE') {
          expiring.add(key);
          return { result: 1 };
        }
        return { result: [key, ...rest].map((k) => (store.has(k) ? String(store.get(k)) : null)) };
      }));
    }));

    const first = await reserveDemoSpend('a', 800);
    expect(first.ok).toBe(true);
    expect(await reserveDemoSpend('b', 800)).toEqual({ ok: false, reason: 'budget' });
    if (first.ok) await first.reservation.settle(150);
    const day = [...store].find(([key]) => /^psyche:demo:usd:\d{4}-\d\d-\d\d$/.test(key));
    expect(day?.[1]).toBe(150);
    expect(expiring).toEqual(new Set(store.keys()));
    expect(await isDemoBudgetLeft()).toBe(true);
  });
});
