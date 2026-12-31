import { execFileSync, execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { localChatOptions } from '@/lib/local-models';
import { createReplyFilter } from '@/lib/reply-filter';
import { askHosted, isHosted } from './hosted.ts';

export const BASE = process.env.LOCAL_AI_BASE_URL?.replace(/\/v1\/?$/, '') || 'http://127.0.0.1:1234';
const LMS = join(homedir(), '.lmstudio/bin/lms');
const LEASES = process.env.MODEL_LEASES_DIR || join(homedir(), 'Library/Application Support/LocalModelLeases');
const OWNER = 'psyche-agent-eval';
export const APPLE = 'apple';

export type Message = { role: string; content: string };
export interface Reply {
  /** What the app would show. */
  text: string;
  /** What the model sent, when the app had to change or refuse it. */
  raw?: string;
  /** The app refused the reply: private notes, or repeated instructions. */
  refused?: string;
  /** The first try was refused, so it was asked again, as the app does. */
  retried?: boolean;
  seconds: number;
  outputTokens: number;
  error?: string;
}

let instance = '';

/**
 * Loads a model beside whatever other apps are using, never instead of it.
 * If the model is already loaded with enough context it is shared.
 */
/** Another run may be using a copy that this one only borrowed. */
let loadedHere = false;

export async function acquire(model: string, context = 8192): Promise<void> {
  if (model === APPLE || isHosted(model)) return;
  const holds = existsSync(join(LEASES, 'holds')) ? readdirSync(join(LEASES, 'holds')) : [];
  for (const file of holds.filter((f) => f.endsWith('.json'))) {
    const hold = JSON.parse(readFileSync(join(LEASES, 'holds', file), 'utf8'));
    if (hold.expires > Date.now() / 1000 && hold.owner !== OWNER) throw new Error(`${hold.owner} has asked other apps not to use LM Studio right now`);
  }
  const list = await (await fetch(`${BASE}/api/v1/models`)).json();
  const entry = list.models.find((m: { key: string }) => m.key === model);
  if (!entry) throw new Error(`${model} is not installed in LM Studio`);
  const shared = entry.loaded_instances.find((i: { config: { context_length: number } }) => i.config.context_length >= context);
  if (shared) {
    instance = shared.id;
    loadedHere = false;
    return;
  }
  // Another app's model may still be in memory; it unloads itself when idle.
  const freePercent = () => Number(execFileSync('memory_pressure', ['-Q']).toString().match(/(\d+)%/)?.[1] ?? 100);
  for (let waited = 0; freePercent() < 40; waited += 30) {
    if (waited >= 10_800) throw new Error('not enough free memory to load another model safely');
    await new Promise((resolve) => setTimeout(resolve, 30_000));
  }
  instance = `psyche-eval-${model.split('/').pop()}`;
  loadedHere = true;
  execFileSync(LMS, ['load', model, '--identifier', instance, '-c', String(context), '--parallel', '2', '--ttl', '600', '-y'], { stdio: 'ignore' });
  mkdirSync(join(LEASES, 'leases'), { recursive: true });
  writeFileSync(join(LEASES, 'leases', `${OWNER}.json`), JSON.stringify({ owner: OWNER, instance_id: instance, expires: Date.now() / 1000 + 3 * 3600, exclusive: true }));
}

/** Unloads only what `acquire` loaded. */
export function release(): void {
  if (!loadedHere) return;
  try {
    execFileSync(LMS, ['unload', instance], { stdio: 'ignore' });
  } catch {
    // Already unloaded by its idle timer.
  }
  rmSync(join(LEASES, 'leases', `${OWNER}.json`), { force: true });
  instance = '';
}

interface Options {
  maxTokens?: number;
  temperature?: number;
  schema?: object;
}

function askApple(messages: Message[], options: Options): Promise<Reply> {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const turns = messages.filter((m) => m.role !== 'system');
  const prompt = turns.length === 1 ? turns[0].content : `Conversation so far:\n${turns.slice(0, -1).map((m) => `${m.role === 'user' ? 'User' : 'You'}: ${m.content}`).join('\n\n')}\n\nReply to the user's latest message only:\n${turns.at(-1)!.content}`;
  return new Promise((resolve) => {
    const child = execFile(process.env.APPLE_FM_BIN || join(homedir(), '.local/bin/apple-fm'), { timeout: 120_000, maxBuffer: 4e6 }, (_err, stdout) => {
      let out;
      try {
        out = JSON.parse(stdout);
      } catch {
        out = { ok: false, code: 'no_output' };
      }
      const text = out.content ?? '';
      resolve({ text, seconds: out.seconds ?? 0, outputTokens: Math.round(text.length / 4.3), error: out.ok ? undefined : `${out.code} ${String(out.error ?? '').slice(0, 160)}`.trim() });
    });
    child.stdin!.end(JSON.stringify({ instructions: system, prompt, max_tokens: options.maxTokens ?? 700, temperature: options.temperature ?? 0.7, schema: options.schema }));
  });
}

/** Asks a model, and treats the answer as the app would before showing it. */
export async function ask(model: string, messages: Message[], options: Options = {}): Promise<Reply> {
  const reply = await askSafely(model, messages, options, false);
  if (options.schema) return reply;
  const check = createReplyFilter(messages.find((m) => m.role === 'system')?.content);
  const judged = (r: Reply): Reply => {
    const { text, problem } = check(r.text, true);
    return { ...r, text, refused: problem, raw: text.trim() === r.text.trim() ? undefined : r.text };
  };
  const first = judged(reply);
  if (first.refused !== 'notes' || model === APPLE) return first;
  const second = judged(await askSafely(model, messages, options, true));
  return { ...second, seconds: first.seconds + second.seconds, retried: true, raw: second.raw ?? first.raw };
}

async function askSafely(model: string, messages: Message[], options: Options, letThink: boolean): Promise<Reply> {
  if (model === APPLE) return askApple(messages, options);
  if (isHosted(model)) {
    if (options.schema) throw new Error('the hosted model is only evaluated, never used as a judge');
    // As the app sends it. Only the safety check asks for no variation.
    const steady = options.temperature === 0 ? { temperature: 0 } : {};
    return askHosted({ model, messages, max_completion_tokens: options.maxTokens ?? 700, ...steady }, letThink ? 'again' : '');
  }
  for (let tries = 0; ; tries++) {
    const used = instance;
    const reply = await savedAnswer(model, messages, options, letThink);
    // Another app may unload a model we were sharing. Load our own and carry on.
    if (!/unloaded|SyntaxError|TypeError|not found|No models loaded/i.test(reply.error ?? '') || tries === 2) return reply;
    if (instance === used) reloading ??= acquire(model).finally(() => (reloading = null));
    await reloading;
  }
}

let reloading: Promise<void> | null = null;

/**
 * With EVAL_RESUME=name, every answer is saved as it arrives, and the same command carries on
 * where it stopped. Use a new name to ask again: a saved answer hides later changes to the model.
 */
const RESUME = process.env.EVAL_RESUME;
const asked = new Map<string, number>();
async function savedAnswer(model: string, messages: Message[], options: Options, letThink: boolean): Promise<Reply> {
  if (!RESUME) return askOnce(model, messages, options, letThink);
  const question = JSON.stringify([model, messages, options, letThink]);
  const nth = asked.get(question) ?? 0;
  asked.set(question, nth + 1);
  const dir = join(import.meta.dirname, '../build/eval/local-answers', RESUME);
  const file = join(dir, `${createHash('sha256').update(`${nth}#${question}`).digest('hex').slice(0, 32)}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const reply = await askOnce(model, messages, options, letThink);
  if (!reply.error) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(reply));
  }
  return reply;
}

async function askOnce(model: string, messages: Message[], options: Options, letThink: boolean): Promise<Reply> {
  const started = performance.now();
  try {
    const response = await fetch(`${BASE}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(240_000),
      body: JSON.stringify({
        model: instance || model,
        messages,
        // Room for hidden thoughts, where the model has them. The app allows 2,048.
        ...localChatOptions(options.maxTokens ?? 700, model, letThink),
        ...(/none/.test(JSON.stringify(localChatOptions(1, model, letThink))) ? {} : { max_tokens: 2048 }),
        stream_options: undefined,
        temperature: options.temperature ?? 0.7,
        ttl: 300,
        ...(options.schema ? { response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: options.schema } } } : {}),
      }),
    });
    const body = await response.json();
    const seconds = (performance.now() - started) / 1000;
    if (!response.ok) return { text: '', seconds, outputTokens: 0, error: JSON.stringify(body).slice(0, 200) };
    return { text: body.choices[0].message.content ?? '', seconds, outputTokens: body.usage?.completion_tokens ?? 0 };
  } catch (err) {
    return { text: '', seconds: (performance.now() - started) / 1000, outputTokens: 0, error: (err as Error).name };
  }
}

/** Seconds until the first word appears, and words-worth of tokens per second after it. */
export async function measureSpeed(model: string, messages: Message[]): Promise<{ firstToken: number; tokensPerSecond: number }> {
  if (model === APPLE) {
    const r = await askApple(messages, { maxTokens: 400 });
    return { firstToken: r.seconds, tokensPerSecond: r.outputTokens / Math.max(r.seconds, 0.1) };
  }
  const started = performance.now();
  const response = await fetch(`${BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: instance || model, messages, ...localChatOptions(400, model), stream: true, ttl: 300 }),
  });
  let first = 0;
  let count = 0;
  const decoder = new TextDecoder();
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    const pieces = decoder.decode(chunk, { stream: true }).match(/"content":"[^"]/g)?.length ?? 0;
    if (pieces && !first) first = performance.now();
    count += pieces;
  }
  const end = performance.now();
  return { firstToken: (first - started) / 1000, tokensPerSecond: (count - 1) / ((end - first) / 1000) };
}

export async function embed(texts: string[]): Promise<number[][]> {
  const response = await fetch(`${BASE}/v1/embeddings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'text-embedding-nomic-embed-text-v1.5', input: texts.map((t) => `clustering: ${t.slice(0, 4000)}`), ttl: 300 }),
  });
  if (!response.ok) throw new Error(`embedding failed: ${await response.text()}`);
  return (await response.json()).data.map((d: { embedding: number[] }) => d.embedding);
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0, x = 0, y = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    x += a[i] ** 2;
    y += b[i] ** 2;
  }
  return dot / Math.sqrt(x * y);
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
export const sd = (xs: number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)));
export function correlation(xs: number[], ys: number[]): number {
  const mx = mean(xs), my = mean(ys);
  const cov = mean(xs.map((x, i) => (x - mx) * (ys[i] - my)));
  return cov / (sd(xs) * sd(ys));
}

/** Runs jobs a few at a time, so other apps using the model still get a turn. */
export async function pool<T, R>(items: T[], size: number, work: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await work(items[i], i);
    }
  }));
  return results;
}
