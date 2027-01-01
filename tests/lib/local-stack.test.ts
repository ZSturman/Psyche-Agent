// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServices, Store, toApplePrompt } from '../../scripts/local/services.mjs';
import { GET, POST } from '@/app/api/chat/route';
import { checkAccess, closeSession, openSession } from '@/lib/server/invites';
import { reserveDemoSpend } from '@/lib/server/demo-budget';
import { redisPipeline } from '@/lib/server/redis';
import { pickLocalModel, planLocalChat } from '@/lib/local-models';

const dir = mkdtempSync(join(tmpdir(), 'psyche-'));
const store = new Store(join(dir, 'store.json'));
const server = createServices({ store, token: 'local-token' });
let url = '';

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.close();
  rmSync(dir, { recursive: true });
});
beforeEach(() => {
  store.data.clear();
  vi.stubEnv('UPSTASH_REDIS_REST_URL', url);
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'local-token');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('local Redis stand-in', () => {
  it('behaves like Redis for the commands the app sends', async () => {
    expect(await redisPipeline([['SET', 'a', '5', 'EX', '60'], ['INCR', 'a'], ['INCRBY', 'a', '-2'], ['GET', 'a'], ['MGET', 'a', 'none'], ['EXPIRE', 'a', '9', 'NX'], ['DEL', 'a'], ['PTTL', 'a']]))
      .toEqual(['OK', 6, 4, '4', ['4', null], 0, 1, -2]);
    vi.useFakeTimers({ toFake: ['Date'] });
    store.run(['SET', 'b', '1', 'EX', '10']);
    vi.setSystemTime(Date.now() + 11_000);
    expect(store.run(['GET', 'b'])).toBeNull();
    vi.useRealTimers();
  });

  it('keeps its contents across a restart', async () => {
    await redisPipeline([['SET', 'kept', 'yes']]);
    expect(new Store(join(dir, 'store.json')).run(['GET', 'kept'])).toBe('yes');
  });

  it('refuses web pages and wrong tokens', async () => {
    const post = (headers: Record<string, string>) => fetch(`${url}/pipeline`, { method: 'POST', headers, body: '[]' });
    expect((await post({ origin: 'http://evil.test', authorization: 'Bearer local-token' })).status).toBe(403);
    expect((await post({ authorization: 'Bearer nope' })).status).toBe(401);
  });

  it('counts the demo budget', async () => {
    vi.stubEnv('DEMO_DAILY_USD_LIMIT', '0.001');
    expect((await reserveDemoSpend('v', 900)).ok).toBe(true);
    expect(await reserveDemoSpend('v', 900)).toEqual({ ok: false, reason: 'budget' });
  });
});

describe('invitations', () => {
  const add = (code: string, maxUses: number) =>
    store.run(['SET', `psyche:invite:${createHash('sha256').update(code).digest('hex')}`, JSON.stringify({ label: 'Test', maxUses })]);
  beforeEach(() => vi.stubEnv('DEMO_INVITES', 'true'));

  it('opens as many sessions as allowed, however the code is typed', async () => {
    add('ABCD2345', 2);
    const first = await openSession('abcd-2345');
    expect(first).toBeTruthy();
    expect(await openSession(' ABCD 2345 ')).toBeTruthy();
    expect(await openSession('ABCD2345')).toBeNull();
    expect(await openSession('WRONG')).toBeNull();
    expect(JSON.stringify([...store.data])).not.toContain(first);
    expect((await checkAccess(first!))?.countAs).toMatch(/^invite-/);
  });

  it('ends when the invitation is cancelled or the person signs out', async () => {
    add('ABCD2345', 5);
    const [one, two] = [(await openSession('ABCD2345'))!, (await openSession('ABCD2345'))!];
    await closeSession(one);
    expect(await checkAccess(one)).toBeNull();
    expect(await checkAccess(two)).not.toBeNull();
    for (const key of [...store.data.keys()]) if (key.startsWith('psyche:invite:')) store.data.delete(key);
    expect(await checkAccess(two)).toBeNull();
  });

  it('refuses everyone when the store is down', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'http://127.0.0.1:9');
    await expect(checkAccess('anything')).rejects.toThrow();
  });
});

describe('local models', () => {
  const lmStudio = (models: object[]) =>
    vi.fn<typeof fetch>(async (input) => {
      const target = String(input);
      if (target.endsWith('/api/v0/models')) return Response.json({ data: models });
      if (target.endsWith('/v1/models')) return Response.json({ data: models });
      return new Response('data: {"choices":[{"delta":{"content":"Hi"}}],"usage":{"prompt_tokens":10,"completion_tokens":2}}\n\ndata: [DONE]\n\n');
    });
  const small = { id: 'small', state: 'loaded', loaded_context_length: 4096, type: 'llm' };
  const messages = [{ role: 'system', content: 'S' }, ...Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `${i} ${'x'.repeat(990)}` })), { role: 'user', content: 'last' }];

  it('prefers a loaded chat model, then the best installed one', () => {
    expect(pickLocalModel([{ id: 'nomic-embed' }, { id: 'google/gemma-4-12b-qat', loaded: false }, { id: 'other', loaded: true }])?.id).toBe('other');
    expect(pickLocalModel([{ id: 'qwen2.5-coder', loaded: true }, { id: 'x' }, { id: 'google/gemma-4-12b-qat' }])?.id).toBe('google/gemma-4-12b-qat');
  });

  it('never chooses Gemma 4 E4B, even when it is the one already loaded', () => {
    expect(pickLocalModel([{ id: 'google/gemma-4-e4b', loaded: true }, { id: 'qwen/qwen3.5-9b' }])?.id).toBe('qwen/qwen3.5-9b');
    expect(pickLocalModel([{ id: 'google/gemma-4-e4b', loaded: true }])).toBeUndefined();
  });

  it('shortens the history to what the model can hold', async () => {
    vi.stubGlobal('fetch', lmStudio([small]));
    const plan = await planLocalChat({ baseURL: 'http://localhost:1/v1', model: 'small', messages, maxTokens: 8192 });
    if (!plan.ok) throw new Error('expected a plan');
    expect(plan.maxTokens).toBe(819);
    expect(plan.messages[0].role).toBe('system');
    expect(plan.messages.at(-1)!.content).toBe('last');
    expect(plan.messages.length).toBeLessThan(10);
  });

  it('keeps more of an English conversation, and stays careful with other alphabets', async () => {
    vi.stubGlobal('fetch', lmStudio([{ ...small, loaded_context_length: 8192 }]));
    const kept = async (word: string) => {
      const chat = Array.from({ length: 60 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: word.repeat(400 / word.length) }));
      const plan = await planLocalChat({ baseURL: 'http://localhost:1/v1', model: 'small', messages: chat, maxTokens: 2048 });
      return plan.ok ? plan.messages.length : 0;
    };
    // Twelve turns have to fit, or the character forgets the visitor's name.
    expect(await kept('word ')).toBeGreaterThan(30);
    expect(await kept('слово')).toBeLessThan(await kept('word '));
  });

  it('suggests another model when one is not installed, and stays out of the way of simple servers', async () => {
    vi.stubGlobal('fetch', lmStudio([small]));
    expect(await planLocalChat({ baseURL: 'http://localhost:1/v1', model: 'gone', messages, maxTokens: 10 })).toEqual({ ok: false, suggestedModel: 'small' });
    vi.stubGlobal('fetch', vi.fn(async (u: string) => (u.endsWith('/v1/models') ? Response.json({ data: [{ id: 'llama' }] }) : new Response('', { status: 404 }))));
    expect(await planLocalChat({ baseURL: 'http://localhost:1/v1', model: 'gone', messages, maxTokens: 10 })).toMatchObject({ ok: true, maxTokens: 10 });
  });

  const request = (body: object, cookie = '') =>
    POST(new NextRequest('http://app.test/api/chat', { method: 'POST', headers: { host: 'app.test', origin: 'http://app.test', cookie }, body: JSON.stringify({ provider: 'customOpenAI', model: 'small', messages: [{ role: 'user', content: 'hi' }], ...body }) }));

  it('turns hidden reasoning off, and retries without that for servers that object', async () => {
    const upstream = lmStudio([small]);
    vi.stubGlobal('fetch', upstream);
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await (await request({ baseURL: 'http://localhost:1/v1' })).text();
    const sent = () => upstream.mock.calls.filter(([u]) => String(u).endsWith('/chat/completions')).map(([, init]) => JSON.parse(String(init?.body)));
    expect(sent()[0]).toMatchObject({ reasoning_effort: 'none', max_tokens: 100, temperature: 0 }); // The safety check.
    expect(sent()[2]).toMatchObject({ reasoning_effort: 'none', max_tokens: 819 }); // After the question about leaning.
    const picky = upstream.getMockImplementation()!;
    upstream.mockImplementation(async (u, init) => (String(init?.body).includes('reasoning_effort') ? new Response('unknown field', { status: 400 }) : picky(u, init)));
    expect((await request({ baseURL: 'http://localhost:1/v1' })).status).toBe(200);
    expect(sent().at(-1)).not.toHaveProperty('reasoning_effort');
  });

  it('lets the safety check read early hints that were cut from a long conversation', async () => {
    const upstream = lmStudio([small]);
    vi.stubGlobal('fetch', upstream);
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const long = [{ role: 'user', content: 'I sold my boat, I am done with it all.' }, ...messages.slice(2)];
    await (await request({ baseURL: 'http://localhost:1/v1', messages: long })).text();
    const [check, , reply] = upstream.mock.calls.filter(([u]) => String(u).endsWith('/chat/completions')).map(([, init]) => String(init?.body));
    expect(check).toContain('I sold my boat');
    // Counted as the app counts, three characters to a token, and with room for the answer.
    const sent = JSON.parse(check).messages.reduce((n: number, m: { content: string }) => n + m.content.length, 0);
    expect(sent).toBeLessThan((4096 - 100) * 3 + 200);
    expect(reply).toContain('findahelpline.com');
    expect(reply).not.toContain('I sold my boat');
  });

  it('is offered by default when the operator set one up, but never on a hosted copy', async () => {
    vi.stubGlobal('fetch', lmStudio([small]));
    vi.stubEnv('LOCAL_AI_BASE_URL', 'http://localhost:1/v1');
    const settings = async () => (await GET(new NextRequest('http://app.test/api/chat'))).json();
    expect(await settings()).toMatchObject({ defaultProvider: 'customOpenAI', defaultModel: 'small', localBaseURL: 'http://localhost:1/v1', credentialMode: 'user' });
    vi.stubEnv('DEMO_LOCAL_MODEL', 'small');
    vi.stubEnv('DEMO_MODEL_TESTED', 'small');
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    expect(await settings()).toMatchObject({ credentialMode: 'app', demo: { status: 'ready', local: true } });
    vi.stubEnv('VERCEL', '1');
    const hosted = await settings();
    expect(hosted.defaultProvider).toBe('openai');
    expect(hosted.localBaseURL).toBeUndefined();
    expect(hosted.demo.status).toBe('off');
  });

  it('charges the local demo pretend money', async () => {
    const real = globalThis.fetch;
    const fake = lmStudio([small]);
    vi.stubGlobal('fetch', ((u: string, init?: RequestInit) => (String(u).startsWith(url) ? real(u, init) : fake(u, init))) as typeof fetch);
    vi.stubEnv('LOCAL_AI_BASE_URL', 'http://localhost:1/v1');
    vi.stubEnv('DEMO_LOCAL_MODEL', 'small');
    vi.stubEnv('DEMO_MODEL_TESTED', 'small');
    vi.stubEnv('DEMO_LOCAL_PRICES', '1|10');
    vi.spyOn(console, 'info').mockImplementation(() => {});
    await (await request({})).text();
    const [spent] = await redisPipeline([['GET', `psyche:demo:usd:${new Date().toISOString().slice(0, 10)}`]]);
    expect(spent).toBe('90'); // The safety check, the question about leaning, and the reply.
  });
});

it('writes earlier turns into the single prompt Apple’s model accepts', () => {
  expect(toApplePrompt([{ role: 'system', content: 'Be Bob' }, { role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Yo' }, { role: 'user', content: 'Bye' }])).toEqual({
    instructions: 'Be Bob',
    prompt: 'Conversation so far:\nUser: Hi\n\nYou: Yo\n\nReply only to the user\'s latest message:\nBye',
  });
});
