/**
 * Asks the hosted model through the operator's own Worker, on the free daily allowance.
 * Any evaluation accepts its name: npm run eval:distress -- @cf/google/gemma-4-26b-a4b-it --set locked
 *
 * Needs BACKEND_URL and AI_TOKEN from .env.hosted.local. Only invented messages are ever sent.
 * Every answer is saved, so an evaluation that runs out of allowance stops and can be started
 * again with the same command after 00:00 UTC. Nothing already answered is asked twice.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const ROOT = join(import.meta.dirname, '..');
const CACHE = join(ROOT, 'build/eval/hosted-answers');
const asked = new Map<string, number>();

export const isHosted = (model: string) => model.startsWith('@cf/');

function settings() {
  const file = join(ROOT, '.env.hosted.local');
  const env = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
  if (!env.BACKEND_URL || !env.AI_TOKEN) throw new Error('BACKEND_URL and AI_TOKEN are missing from .env.hosted.local');
  return { url: `${env.BACKEND_URL}/ai/v1/chat/completions`, token: env.AI_TOKEN };
}

export interface HostedReply { text: string; seconds: number; outputTokens: number; neurons: number; error?: string }

/** `kind` keeps a second try after a refused reply apart from the first. */
export async function askHosted(body: object, kind = ''): Promise<HostedReply> {
  const { url, token } = settings();
  const text = JSON.stringify(body);
  // The same question may be asked several times on purpose. Each time has its own saved answer.
  const nth = asked.get(kind + text) ?? 0;
  asked.set(kind + text, nth + 1);
  const file = join(CACHE, `${createHash('sha256').update(`${kind}#${nth}#${text}`).digest('hex').slice(0, 32)}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  for (let tries = 0; ; tries++) {
    const started = performance.now();
    let status = 0;
    try {
      const response = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: text, signal: AbortSignal.timeout(90_000) });
      status = response.status;
      const answer = await response.json();
      if (response.ok) {
        const reply = { text: answer.choices[0].message.content ?? '', seconds: (performance.now() - started) / 1000, outputTokens: answer.usage?.completion_tokens ?? 0, neurons: answer.usage?.neurons ?? 0 };
        mkdirSync(CACHE, { recursive: true });
        writeFileSync(file, JSON.stringify(reply));
        return reply;
      }
    } catch {
      // Tried again below.
    }
    if (status === 402) {
      console.log('\nToday’s free allowance is used up. Every answer so far is saved. Run the same command again after 00:00 UTC.');
      process.exit(75);
    }
    if (tries === 4) return { text: '', seconds: 0, outputTokens: 0, neurons: 0, error: `status ${status}` };
    await new Promise((resolve) => setTimeout(resolve, 2000 * 2 ** tries));
  }
}
