/**
 * What the hosted copy needs besides its pages, in one Cloudflare Worker on the free plan:
 *
 *  POST /pipeline               counters and invitations, for the app's Redis client
 *  POST /ai/v1/chat/completions one approved model on Workers AI, in the OpenAI format
 *
 * Only the app's server may call it, with a secret. It stores no messages and logs none.
 * It stops before the free daily allowance is used up, whatever the app does.
 */
import { DurableObject } from 'cloudflare:workers';
import { MemoryStore } from '../../scripts/local/store.mjs';
import { neurons, worstCase } from './allowance.mjs';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const refuse = (status, message) => json(status, { error: { message } });

/** Compares hashes, so that the time taken says nothing about the secret. */
async function sameSecret(given, wanted) {
  if (!wanted) return false;
  const hash = (text) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const [a, b] = (await Promise.all([hash(given), hash(wanted)])).map((h) => new Uint8Array(h));
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}

/** One object for the whole site, so two requests can never spend the same allowance. */
export class Ledger extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.store = new MemoryStore(await ctx.storage.list());
    });
  }

  async pipeline(commands) {
    const touched = new Set();
    const results = commands.map((command) => {
      try {
        const result = this.store.run(command);
        const name = String(command[0]).toUpperCase();
        if (['SET', 'INCR', 'INCRBY', 'EXPIRE'].includes(name)) touched.add(String(command[1]));
        if (name === 'DEL') for (const key of command.slice(1)) touched.add(String(key));
        return { result };
      } catch (err) {
        return { error: err.message };
      }
    });
    for (const key of touched) {
      const entry = this.store.entry(key);
      if (entry) this.ctx.storage.put(key, entry);
      else this.ctx.storage.delete(key);
    }
    if (touched.size && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 86_400_000);
    return results;
  }

  /** Sets aside the most a request can cost. Returns false when the day's allowance would be passed. */
  async reserve(amount, limit) {
    const key = `ai:neurons:${new Date().toISOString().slice(0, 10)}`;
    if (Number(this.store.run(['GET', key]) ?? 0) + amount > limit) return null;
    await this.pipeline([['INCRBY', key, String(amount)], ['EXPIRE', key, '172800', 'NX']]);
    return key;
  }

  async settle(key, difference) {
    await this.pipeline([['INCRBY', key, String(difference)]]);
  }

  /** Once a day: forget everything that has expired. */
  async alarm() {
    for (const key of [...this.store.data.keys()]) if (!this.store.entry(key)) await this.ctx.storage.delete(key);
    if (this.store.data.size) await this.ctx.storage.setAlarm(Date.now() + 86_400_000);
  }
}

/** Passes the stream on unchanged, and reads the token counts out of it. */
function metered(stream, done) {
  const decoder = new TextDecoder();
  let rest = '';
  let usage;
  const read = (line) => {
    if (!line.startsWith('data: {')) return;
    try {
      usage = JSON.parse(line.slice(6)).usage ?? usage;
    } catch {
      // Not a whole event. The full reservation stays in place if no count arrives.
    }
  };
  return stream.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n');
      rest = lines.pop();
      lines.forEach(read);
    },
    async flush() {
      read(rest);
      await done(usage);
    },
  }));
}

async function chat(request, env) {
  const body = await request.json();
  if (body.model !== env.AI_MODEL) return refuse(404, 'model not found');
  if (!Array.isArray(body.messages) || JSON.stringify(body.messages).length > 60_000) return refuse(413, 'too large');
  const maxTokens = Math.min(Number(body.max_completion_tokens) || 256, 1500);
  const ledger = env.LEDGER.get(env.LEDGER.idFromName('site'));
  const reserved = worstCase(body.messages, maxTokens);
  const key = await ledger.reserve(reserved, Number(env.DAILY_NEURONS));
  if (!key) return refuse(402, 'insufficient_quota: the free allowance for today is used up');
  const settle = (usage) => (usage?.prompt_tokens ? ledger.settle(key, neurons(usage.prompt_tokens, usage.completion_tokens ?? 0) - reserved) : undefined);
  try {
    const answer = await env.AI.run(body.model, {
      messages: body.messages,
      max_completion_tokens: maxTokens,
      temperature: body.temperature,
      stream: Boolean(body.stream),
      ...(body.stream ? { stream_options: { include_usage: true } } : {}),
      // Gemma 4 thinks first unless told not to, and that is paid for out of the free allowance.
      chat_template_kwargs: { enable_thinking: false },
    });
    if (body.stream) return new Response(metered(answer, settle), { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
    await settle(answer.usage);
    return json(200, answer);
  } catch (err) {
    // Only the kind of failure is noted. Messages are never logged.
    console.warn('ai failed', String(err?.name), String(err?.message).slice(0, 120));
    return /capacity|rate|too many|429/i.test(String(err?.message)) ? refuse(429, 'rate limited') : /neurons|quota|allocation/i.test(String(err?.message)) ? refuse(402, 'insufficient_quota') : refuse(502, 'the model did not answer');
  }
}

export default {
  async fetch(request, env) {
    // Browsers always send Origin with these requests, and no web page has any business here.
    if (request.method !== 'POST' || request.headers.get('origin')) return refuse(404, 'not found');
    const given = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
    const { pathname } = new URL(request.url);
    const secret = { '/pipeline': env.STORE_TOKEN, '/ai/v1/chat/completions': env.AI_TOKEN }[pathname];
    if (!secret) return refuse(404, 'not found');
    if (!(await sameSecret(given, secret))) return refuse(401, 'unauthorized');
    try {
      if (pathname === '/ai/v1/chat/completions') return await chat(request, env);
      const commands = await request.json();
      if (!Array.isArray(commands) || commands.length > 50) return refuse(400, 'bad request');
      return json(200, await env.LEDGER.get(env.LEDGER.idFromName('site')).pipeline(commands));
    } catch {
      return refuse(400, 'bad request');
    }
  },
};
