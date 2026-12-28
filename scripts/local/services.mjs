/**
 * Stand-ins for paid services, in one small process that only this computer can reach.
 *
 *  POST /pipeline               the part of the Upstash Redis REST API the app uses
 *  POST /apple/v1/chat/completions, GET /apple/v1/models
 *                               Apple's on-device model behind an OpenAI-style API,
 *                               when the `apple-fm` command is installed
 *
 * Started and stopped by scripts/local/cli.mjs. Not for hosting: there is no
 * memory limit, and everything is written to one file.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Values are strings, as in Redis. `expiresAt` is a time in milliseconds, or null. */
export class Store {
  constructor(file) {
    this.file = file;
    this.data = new Map(file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []);
  }

  entry(key) {
    const entry = this.data.get(key);
    if (entry?.expiresAt && entry.expiresAt <= Date.now()) {
      this.data.delete(key);
      return undefined;
    }
    return entry;
  }

  run([name, ...args]) {
    const key = String(args[0]);
    const entry = this.entry(key);
    switch (String(name).toUpperCase()) {
      case 'PING':
        return 'PONG';
      case 'GET':
        return entry?.value ?? null;
      case 'MGET':
        return args.map((k) => this.entry(String(k))?.value ?? null);
      case 'SET': {
        const options = args.slice(2).map((a) => String(a).toUpperCase());
        const seconds = options[0] === 'EX' ? Number(options[1]) : null;
        if (options.length && !(seconds > 0 && options.length === 2)) throw new Error('unsupported SET option');
        this.data.set(key, { value: String(args[1]), expiresAt: seconds ? Date.now() + seconds * 1000 : null });
        return 'OK';
      }
      case 'DEL':
        return args.filter((k) => this.data.delete(String(k))).length;
      case 'INCR':
      case 'INCRBY': {
        const value = Number(entry?.value ?? 0) + (args.length > 1 ? Number(args[1]) : 1);
        if (!Number.isSafeInteger(value)) throw new Error('value is not an integer');
        this.data.set(key, { value: String(value), expiresAt: entry?.expiresAt ?? null });
        return value;
      }
      case 'EXPIRE':
        if (!entry || (String(args[2]).toUpperCase() === 'NX' && entry.expiresAt)) return 0;
        entry.expiresAt = Date.now() + Number(args[1]) * 1000;
        return 1;
      case 'PTTL':
        return !entry ? -2 : entry.expiresAt ? entry.expiresAt - Date.now() : -1;
      case 'KEYS': {
        // Only a trailing * is supported.
        const prefix = key.replace(/\*$/, '');
        return [...this.data.keys()].filter((k) => k.startsWith(prefix) && this.entry(k));
      }
      default:
        throw new Error(`unsupported command ${name}`);
    }
  }

  save() {
    if (!this.file) return;
    writeFileSync(`${this.file}.tmp`, JSON.stringify([...this.data]), { mode: 0o600 });
    renameSync(`${this.file}.tmp`, this.file);
  }
}

const APPLE = process.env.APPLE_FM_BIN || join(homedir(), '.local/bin/apple-fm');

/** Apple's model takes one prompt, so earlier turns are written out as a transcript. */
export function toApplePrompt(messages) {
  const turns = messages.filter((m) => m.role !== 'system');
  const last = turns.at(-1)?.content ?? '';
  const earlier = turns.slice(0, -1).map((m) => `${m.role === 'user' ? 'User' : 'You'}: ${m.content}`).join('\n\n');
  return {
    instructions: messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n'),
    prompt: earlier ? `Conversation so far:\n${earlier}\n\nReply only to the user's latest message:\n${last}` : last,
  };
}

function askApple(body, signal) {
  return new Promise((resolve) => {
    const child = spawn(APPLE, [], { stdio: ['pipe', 'pipe', 'ignore'], signal, timeout: 120_000 });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('error', () => resolve({ ok: false, code: 'unavailable' }));
    child.on('close', () => {
      try {
        resolve(JSON.parse(out));
      } catch {
        resolve({ ok: false, code: 'generation_failed' });
      }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify({ ...toApplePrompt(body.messages), max_tokens: Math.min(body.max_tokens ?? 1000, 2000), temperature: body.temperature ?? 0.7 }));
  });
}

async function handleApple(path, body, response) {
  if (path === '/apple/v1/models') {
    return json(response, 200, { data: existsSync(APPLE) ? [{ id: 'apple-on-device', object: 'model', max_context_length: 8192 }] : [] });
  }
  if (!Array.isArray(body?.messages)) return json(response, 400, { error: { message: 'messages is required' } });
  const abort = new AbortController();
  response.on('close', () => abort.abort());
  const answer = await askApple(body, abort.signal);
  if (response.destroyed) return;
  if (!answer.ok) {
    const refused = answer.code === 'guardrail' || answer.code === 'refusal';
    if (refused && body.stream) return stream(response, '', 'content_filter');
    const status = { context_overflow: 413, rate_limited: 429, unavailable: 503 }[answer.code] ?? 500;
    return json(response, status, { error: { message: `Apple on-device model: ${answer.code}` } });
  }
  if (body.stream) return stream(response, answer.content, 'stop');
  json(response, 200, { choices: [{ message: { role: 'assistant', content: answer.content }, finish_reason: 'stop' }] });
}

function stream(response, text, reason) {
  response.writeHead(200, { 'content-type': 'text/event-stream' });
  if (text) response.write(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`);
  response.end(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: reason }] })}\n\ndata: [DONE]\n\n`);
}

function json(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

export function createServices({ store, token }) {
  return createServer(async (request, response) => {
    // Web pages always send Origin, and none of them has any business here.
    if (request.headers.origin) return json(response, 403, { error: 'forbidden' });
    let raw = '';
    for await (const chunk of request) {
      raw += chunk;
      if (raw.length > 1_000_000) return json(response, 413, { error: 'too large' });
    }
    try {
      const path = new URL(request.url, 'http://localhost').pathname;
      const body = raw ? JSON.parse(raw) : undefined;
      if (path.startsWith('/apple/v1/')) return await handleApple(path, body, response);
      if (path === '/health') return json(response, 200, { ok: true });
      if (path !== '/pipeline' || request.method !== 'POST') return json(response, 404, { error: 'not found' });
      if (request.headers.authorization !== `Bearer ${token}`) return json(response, 401, { error: 'unauthorized' });
      const results = body.map((command) => {
        try {
          return { result: store.run(command) };
        } catch (err) {
          return { error: err.message };
        }
      });
      store.save();
      json(response, 200, results);
    } catch {
      json(response, 400, { error: 'bad request' });
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { SERVICES_PORT, SERVICES_TOKEN, SERVICES_FILE } = process.env;
  if (!SERVICES_TOKEN) throw new Error('SERVICES_TOKEN is required');
  createServices({ store: new Store(SERVICES_FILE), token: SERVICES_TOKEN }).listen(Number(SERVICES_PORT), '127.0.0.1', () => console.log(`local services on 127.0.0.1:${SERVICES_PORT}`));
}
