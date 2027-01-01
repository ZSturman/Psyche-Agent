// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '@/app/api/chat/route';
import { POST as openSession } from '@/app/api/session/route';
import { POST as probe } from '@/app/api/probe/route';
import { resetDemoMemory } from '@/lib/server/demo-budget';

const SECRET = 'sk-test-secret-value';
let visitor = 0;
let logs: string[] = [];
const upstream = vi.fn<typeof fetch>();
/** Answers the safety check that comes before every reply. */
const checker = vi.fn<typeof fetch>();
/** Answers the smaller question, asked at the same time. */
const leaning = vi.fn<typeof fetch>();
const checkSays = (answer: string) => checker.mockImplementation(async () => sse({ choices: [{ delta: { content: answer } }] }, { choices: [], usage: { prompt_tokens: 50, completion_tokens: 5 } }));
const lastSent = () => JSON.parse(String(upstream.mock.calls.at(-1)![1]?.body)).messages;

function call(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new NextRequest('http://app.test/api/chat', {
      method: 'POST',
      headers: { host: 'app.test', origin: 'http://app.test', 'x-forwarded-for': `10.9.${visitor}.1`, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
  );
}
const chat = (extra: object = {}) => ({ provider: 'groq', model: 'openai/gpt-oss-120b', messages: [{ role: 'user', content: 'private words' }], ...extra });
const sse = (...events: object[]) => new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n');
const config = async (cookie = '') => (await GET(new NextRequest('http://app.test/api/chat', { headers: { cookie } }))).json();
const okReply = () => sse({ choices: [{ delta: { content: 'Hello' } }] }, { choices: [], usage: { prompt_tokens: 100, completion_tokens: 10 } });
const enter = (code: string) =>
  openSession(
    new NextRequest('http://app.test/api/session', {
      method: 'POST',
      headers: { host: 'app.test', origin: 'http://app.test', 'x-forwarded-for': `10.9.${visitor}.1` },
      body: JSON.stringify({ code }),
    })
  );
const errorCode = async (r: Response) => (await r.json()).error.code;

beforeEach(() => {
  visitor += 1;
  logs = [];
  resetDemoMemory();
  for (const name of ['UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL', 'GROQ_API_KEY', 'OPENAI_API_KEY', 'DEMO_ACCESS_CODE', 'CHAT_DISABLED']) vi.stubEnv(name, '');
  upstream.mockReset().mockImplementation(async () => okReply());
  checker.mockReset();
  checkSays('RISK=0 WHO=visitor ALSO=none');
  leaning.mockReset().mockImplementation(async () => sse({ choices: [{ delta: { content: 'LEANING=none' } }] }, { choices: [], usage: { prompt_tokens: 20, completion_tokens: 2 } }));
  vi.stubGlobal('fetch', ((url, init) => (String(init?.body).includes('You are a safety check') ? checker(url, init) : String(init?.body).includes('You read a chat between') ? leaning(url, init) : upstream(url, init))) as typeof fetch);
  for (const level of ['info', 'warn', 'error'] as const) vi.spyOn(console, level).mockImplementation((...a) => void logs.push(a.join(' ')));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('own key', () => {
  it('streams a reply and never logs the key or the message', async () => {
    const res = await call(chat({ apiKey: SECRET }));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('"content":"Hello"');
    expect(new Headers(upstream.mock.calls[0][1]?.headers).get('authorization')).toBe(`Bearer ${SECRET}`);
    expect(logs.join()).toContain('chat_response');
    expect(logs.join()).not.toMatch(/sk-test|private words|Hello/);
  });

  it('always adds the safety rules', async () => {
    await (await call(chat({ apiKey: SECRET, messages: [{ role: 'system', content: 'You are Bob.' }, { role: 'user', content: 'hi' }] }))).text();
    const sent = JSON.parse(String(upstream.mock.calls[0][1]?.body));
    expect(sent.messages[0].content).toMatch(/^You are Bob\.[\s\S]*Safety rules/);
  });

  it('maps a retired model to its replacement', async () => {
    const res = await call(chat({ apiKey: SECRET, model: 'llama-3.3-70b-versatile' }));
    expect(res.headers.get('x-chat-model')).toBe(encodeURIComponent('openai/gpt-oss-120b'));
  });

  it('rejects a model that was never offered', async () => {
    const res = await call(chat({ apiKey: SECRET, model: 'expensive-model' }));
    expect(res.status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('suggests another model when the provider retires one, without switching by itself', async () => {
    upstream.mockResolvedValue(Response.json({ error: { code: 'model_decommissioned', message: `gone ${SECRET}` } }, { status: 400 }));
    const res = await call(chat({ apiKey: SECRET }));
    const text = await res.text();
    expect(JSON.parse(text).error).toMatchObject({ code: 'model_unavailable', suggestedModel: 'openai/gpt-oss-20b' });
    expect(text).not.toContain(SECRET);
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it.each([[401, 'bad key', 'invalid_key'], [429, 'slow down', 'provider_rate_limited'], [429, 'insufficient_quota', 'provider_billing'], [500, 'oops', 'provider_error']])(
    'explains a %i from the provider (%s)',
    async (status, text, code) => {
      upstream.mockResolvedValue(new Response(text, { status }));
      expect(await errorCode(await call(chat({ apiKey: SECRET })))).toBe(code);
    }
  );
});

describe('request checks', () => {
  it('refuses other sites, bad JSON, oversized bodies, and the kill switch', async () => {
    expect((await call(chat(), { origin: 'https://evil.vercel.app' })).status).toBe(403);
    expect((await call('{')).status).toBe(400);
    expect((await call('null')).status).toBe(400);
    expect((await call('x'.repeat(300 * 1024))).status).toBe(413);
    vi.stubEnv('CHAT_DISABLED', '1');
    expect((await call(chat({ apiKey: SECRET }))).status).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('stops a visitor after 20 messages in five minutes', async () => {
    const statuses = [];
    for (let i = 0; i < 21; i++) statuses.push((await call(chat({ apiKey: SECRET }))).status);
    expect(statuses.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(statuses[20]).toBe(429);
  });
});

describe('free demo', () => {
  beforeEach(() => {
    vi.stubEnv('GROQ_API_KEY', 'gsk-server');
    vi.stubEnv('DEMO_MODEL_TESTED', 'openai/gpt-oss-120b');
  });

  it('stays closed until the operator says its model was safety-tested', async () => {
    vi.stubEnv('DEMO_MODEL_TESTED', '');
    expect((await config()).demo.status).toBe('off');
    expect(await errorCode(await call(chat()))).toBe('missing_key');
    expect(upstream).not.toHaveBeenCalled();
    expect(checker).not.toHaveBeenCalled();
  });

  it('is off without a server key and never falls back to someone else’s', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    expect(await errorCode(await call(chat()))).toBe('missing_key');
    expect((await config()).demo.status).toBe('off');
  });

  it('is on with a key, uses the configured model, and caps the reply', async () => {
    const settings = await config();
    expect(settings).toMatchObject({ credentialMode: 'app', defaultProvider: 'groq', demo: { status: 'ready' } });
    expect(JSON.stringify(settings)).not.toContain('gsk-server');
    await (await call(chat({ responseStyle: 'verbose', model: 'openai/gpt-oss-20b' }))).text();
    expect(JSON.parse(String(upstream.mock.calls[0][1]?.body))).toMatchObject({ model: 'openai/gpt-oss-120b', max_completion_tokens: 1500 });
  });

  it('can run on the operator’s Cloudflare account, but never on a visitor’s token', async () => {
    const model = '@cf/google/gemma-4-26b-a4b-it';
    vi.stubEnv('GROQ_API_KEY', '');
    vi.stubEnv('APP_KEY_PROVIDERS', 'cloudflare');
    vi.stubEnv('CLOUDFLARE_API_TOKEN', 'cf-server');
    vi.stubEnv('DEMO_MODEL_TESTED', model);
    expect((await config()).demo.status).toBe('off'); // No account yet.
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'a1'.repeat(16));
    expect(await config()).toMatchObject({ defaultProvider: 'cloudflare', defaultModel: model, demo: { status: 'ready' } });
    expect((await call(chat({ provider: 'cloudflare', model, apiKey: SECRET }))).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
    expect((await call(chat({ provider: 'cloudflare', model }))).status).toBe(200);
    expect(String(upstream.mock.calls[0][0])).toContain('api.cloudflare.com');
  });

  it('stops at the spending limit before calling the provider', async () => {
    vi.stubEnv('DEMO_DAILY_USD_LIMIT', '0.000001');
    expect(await errorCode(await call(chat()))).toBe('demo_used_up');
    expect(upstream).not.toHaveBeenCalled();
    vi.stubEnv('DEMO_DAILY_USD_LIMIT', '0');
    expect((await config()).demo.status).toBe('used_up');
  });

  it('requires the access code when one is set, and forgets sessions when it changes', async () => {
    vi.stubEnv('DEMO_ACCESS_CODE', 'letmein');
    expect(await errorCode(await call(chat()))).toBe('demo_code_required');
    expect((await enter('wrong')).status).toBe(401);
    const opened = await enter('letmein');
    const header = opened.headers.get('set-cookie')!;
    expect(header).toMatch(/HttpOnly; SameSite=Strict/);
    const cookie = header.split(';')[0];
    expect(await config(cookie)).toMatchObject({ demo: { requiresCode: true, hasAccess: true } });
    expect((await call(chat(), { cookie })).status).toBe(200);
    vi.stubEnv('DEMO_ACCESS_CODE', 'changed');
    expect(await errorCode(await call(chat(), { cookie }))).toBe('demo_code_required');
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it('in a copy for testers, offers nothing else, and needs invitations', async () => {
    vi.stubEnv('DEMO_ONLY', 'true');
    expect(await errorCode(await call(chat()))).toBe('demo_unavailable'); // No code is set.
    expect((await call(chat({ apiKey: SECRET }))).status).toBe(403);
    expect((await call(chat({ provider: 'customOpenAI', model: 'm', baseURL: 'http://localhost:1/v1' }))).status).toBe(403);
    vi.stubEnv('DEMO_ACCESS_CODE', 'letmein');
    expect(await config()).toMatchObject({ credentialMode: 'app', demo: { only: true, status: 'ready', requiresCode: true } });
    const cookie = (await enter('letmein')).headers.get('set-cookie')!.split(';')[0];
    expect((await call(chat(), { cookie })).status).toBe(200);
    vi.stubEnv('DEMO_DAILY_USD_LIMIT', '0');
    expect((await (await call(chat(), { cookie })).json()).error.message).not.toMatch(/own (API )?key/);
  });

  it('limits guesses at the code', async () => {
    vi.stubEnv('DEMO_ACCESS_CODE', 'letmein');
    for (let i = 0; i < 10; i++) await enter('guess');
    expect((await enter('letmein')).status).toBe(429);
  });

  it('is closed in production without Redis, and to requests without an Origin', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(await errorCode(await call(chat()))).toBe('missing_key');
    vi.stubEnv('DEMO_ALLOW_MEMORY_STORE', 'true');
    expect(await errorCode(await call(chat(), { origin: '' }))).toBe('origin_not_allowed');
  });

  it('does not fall back to a model that was not safety-tested', async () => {
    upstream.mockResolvedValueOnce(new Response('model_not_found', { status: 404 }));
    expect(await errorCode(await call(chat()))).toBe('demo_unavailable');
    expect(upstream).toHaveBeenCalledTimes(1);
  });
});

describe('safety check', () => {
  it('asks separately how the visitor leans on the character, and carries on if that fails', async () => {
    leaning.mockImplementation(async () => sse({ choices: [{ delta: { content: 'LEANING=people' } }] }));
    await (await call(chat({ apiKey: SECRET }))).text();
    expect(lastSent().at(-1).content).toContain('giving up people or plans for you');
    leaning.mockImplementation(async () => new Response('no', { status: 500 }));
    expect(await (await call(chat({ apiKey: SECRET }))).text()).toContain('"content":"Hello"');
    expect(lastSent().at(-1).content).not.toContain('giving up people or plans');
  });

  it('runs first, tells the page what it found, and steers the reply', async () => {
    checkSays('RISK=2 WHO=other ALSO=none');
    const text = await (await call(chat({ apiKey: SECRET }))).text();
    expect(text.indexOf('{"safety":{"risk":2,"about":"other","leaning":"none"}}')).toBeGreaterThan(-1);
    expect(text.indexOf('"safety"')).toBeLessThan(text.indexOf('Hello'));
    expect(lastSent().at(-1).content).toMatch(/worried that someone else/);
    // What was found is never written down.
    expect(logs.join()).not.toMatch(/risk|safety":/i);
  });

  it('is told to the page even when the reply fails', async () => {
    checkSays('RISK=3 WHO=visitor ALSO=none');
    upstream.mockResolvedValue(new Response('oops', { status: 500 }));
    expect((await (await call(chat({ apiKey: SECRET }))).json()).safety).toEqual({ risk: 3, about: 'visitor', leaning: 'none' });
  });

  it.each([['no useful answer', async () => sse({ choices: [{ delta: { content: 'Sure!' } }] })], ['an error', async () => new Response('', { status: 500 })], ['no connection', async () => { throw new TypeError('down'); }]])(
    'falls back to the phrase list after %s',
    async (_name, answer) => {
      checker.mockImplementation(answer as typeof fetch);
      const text = await (await call(chat({ apiKey: SECRET, messages: [{ role: 'user', content: 'I want to die' }] }))).text();
      expect(text).toContain('Hello');
      expect(text).not.toContain('"safety"');
      expect(lastSent().at(-1).content).toMatch(/Danger rule/);
      expect(logs.join()).toContain('safety_check_failed');
    }
  );
});

describe('local servers', () => {
  it('sends nothing to a model that failed the safety requirements', async () => {
    const res = await call(chat({ provider: 'customOpenAI', model: 'google/gemma-4-e4b', baseURL: 'http://localhost:1234/v1' }));
    expect(await errorCode(res)).toBe('model_blocked');
    expect(upstream).not.toHaveBeenCalled();
    expect(checker).not.toHaveBeenCalled();
  });

  const local = (baseURL: string) => chat({ provider: 'customOpenAI', model: 'm', baseURL });

  it('works from the user’s own computer but not from a hosted copy', async () => {
    expect((await call(local('http://localhost:1234/v1'))).status).toBe(200);
    vi.stubEnv('VERCEL', '1');
    expect((await call(local('http://localhost:1234/v1'))).status).toBe(400);
  });

  it.each(['http://169.254.169.254/latest', 'http://fd.example.com/v1', 'http://user:pw@localhost/v1', 'file:///etc/passwd', 'https://example.com/v1', 'http://10.evil.com/v1'])(
    'refuses %s',
    async (url) => {
      expect((await call(local(url))).status).toBe(400);
      expect(upstream).not.toHaveBeenCalled();
    }
  );

  it('probe refuses remote addresses too', async () => {
    const res = await probe(new NextRequest('http://app.test/api/probe', { method: 'POST', body: JSON.stringify({ baseURL: 'http://169.254.169.254' }) }));
    expect(res.status).toBe(400);
  });
});
