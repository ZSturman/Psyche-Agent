// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { neurons, worstCase } from '../../hosting/cloudflare/allowance.mjs';

vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(public ctx: unknown, public env: unknown) {} } }));

const MODEL = '@cf/google/gemma-4-26b-a4b-it';
const run = vi.fn();
let env: Record<string, unknown>;
let worker: { fetch(request: Request, env: unknown): Promise<Response> };
const saved = new Map<string, unknown>();

beforeEach(async () => {
  const { default: app, Ledger } = await import('../../hosting/cloudflare/worker.mjs');
  worker = app;
  saved.clear();
  const storage = { list: async () => new Map(saved), put: async (k: string, v: unknown) => void saved.set(k, v), delete: async (k: string) => saved.delete(k), getAlarm: async () => 1, setAlarm: async () => {} };
  let ready: Promise<void> | undefined;
  const ledger = new (Ledger as unknown as new (ctx: unknown, env: unknown) => object)({ storage, blockConcurrencyWhile: (f: () => Promise<void>) => (ready = f()) }, {});
  await ready;
  env = { AI: { run }, AI_MODEL: MODEL, DAILY_NEURONS: '100', STORE_TOKEN: 'store-secret', AI_TOKEN: 'ai-secret', LEDGER: { idFromName: () => 'site', get: () => ledger } };
});
afterEach(() => void run.mockReset());

const call = (path: string, token: string | null, body: unknown, headers: Record<string, string> = {}) =>
  worker.fetch(new Request(`https://backend.example${path}`, { method: 'POST', headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: JSON.stringify(body) }), env);
const chat = (extra: object = {}) => call('/ai/v1/chat/completions', 'ai-secret', { model: MODEL, messages: [{ role: 'user', content: 'hi' }], max_completion_tokens: 50, ...extra });
const spent = async () => Number((await (await call('/pipeline', 'store-secret', [['GET', `ai:neurons:${new Date().toISOString().slice(0, 10)}`]])).json())[0].result);

describe('the hosted backend', () => {
  it('is closed to everyone without the right secret', async () => {
    expect((await call('/pipeline', null, [['PING']])).status).toBe(401);
    expect((await call('/pipeline', 'ai-secret', [['PING']])).status).toBe(401);
    expect((await call('/ai/v1/chat/completions', 'store-secret', {})).status).toBe(401);
    expect((await call('/pipeline', 'store-secret', [['PING']], { origin: 'https://evil.example' })).status).toBe(404);
    expect((await call('/other', 'store-secret', {})).status).toBe(404);
    env.STORE_TOKEN = undefined;
    expect((await call('/pipeline', '', [['PING']])).status).toBe(404);
    expect(run).not.toHaveBeenCalled();
  });

  it('counts and keeps what the app stores', async () => {
    const results = await (await call('/pipeline', 'store-secret', [['SET', 'a', 'x', 'EX', '60'], ['INCRBY', 'n', '5'], ['DEL', 'a'], ['FLUSHALL']])).json();
    expect(results.slice(0, 3)).toEqual([{ result: 'OK' }, { result: 5 }, { result: 1 }]);
    expect(results[3].error).toMatch(/unsupported/);
    expect([...saved.keys()]).toEqual(['n']);
  });

  it('runs one model only, and charges what was really used', async () => {
    expect((await chat({ model: '@cf/other' })).status).toBe(404);
    run.mockResolvedValue({ choices: [{ message: { content: 'hello' } }], usage: { prompt_tokens: 1000, completion_tokens: 100 } });
    expect((await chat()).status).toBe(200);
    expect(run.mock.calls[0][1]).toMatchObject({ chat_template_kwargs: { enable_thinking: false } });
    expect(await spent()).toBe(neurons(1000, 100));
  });

  it('reads the count from a stream without changing it', async () => {
    const text = 'data: {"choices":[{"delta":{"content":"hé"}}]}\n\ndata: {"response":"","usage":{"prompt_tokens":2000,"completion_tokens":10}}\n\ndata: [DONE]\n\n';
    run.mockResolvedValue(new Blob([text]).stream());
    expect(await (await chat({ stream: true })).text()).toBe(text);
    expect(await spent()).toBe(neurons(2000, 10));
  });

  it('stops before the free allowance is gone, and never sends the request', async () => {
    run.mockResolvedValue({ choices: [], usage: { prompt_tokens: 10_000, completion_tokens: 0 } });
    await chat();
    const refused = await chat({ messages: [{ role: 'user', content: 'x'.repeat(5000) }] });
    expect(refused.status).toBe(402);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('keeps the whole reservation when the model reports nothing', async () => {
    run.mockRejectedValue(new Error('boom'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await chat()).status).toBe(502);
    expect(await spent()).toBe(worstCase([{ content: 'hi' }], 50));
  });
});
