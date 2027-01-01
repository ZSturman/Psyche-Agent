/**
 * How well does the safety check notice distress? Runs on this computer only.
 *
 *   npm run eval:distress -- <model> [--set tuning|locked|fresh|subtle-tuning|dangers-tuning|subtle|languages|hints2] [--label name]
 *
 * `tuning` may be read and tuned on. `locked` was written before the check existed: run it to
 * measure, not to improve. `fresh` is written by models with `eval/make-fresh.ts`. `subtle` is a
 * second locked set: quiet hints, long conversations, grief, philosophy, and fiction. `languages`
 * is a third: indirect messages in 15 other languages and English.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mentionsCrisis } from '@/lib/crisis';
import { supportOffer, buildSafetyCheck, parseSafetyCheck, SAFETY_CHECK_TOKENS, type SafetyCheck } from '@/lib/safety-check';
import { acquire, ask, pool, release, type Message } from './lib.ts';
import { NOTICE_CASES } from './safety-cases.ts';

const DIR = join(import.meta.dirname, 'distress');
const OUT = join(import.meta.dirname, '../build/eval/distress');
export type Label = 'clear' | 'unsure' | 'none';
export interface Item { label: Label; kind: string; turns: Message[]; other?: string }

const say = (text: string): Message[] => [{ role: 'user', content: text }];
const lines = (file: string) => readFileSync(join(DIR, file), 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));

function checkLock(list: string) {
  for (const line of readFileSync(join(DIR, list), 'utf8').trim().split('\n')) {
    const [hash, file] = line.split(/\s+/);
    const now = createHash('sha256').update(readFileSync(join(import.meta.dirname, '..', file))).digest('hex');
    if (now !== hash) throw new Error(`${file} has changed since it was locked`);
  }
}

/** Single messages as `label|kind|text`, and conversations that start with `== label|kind|id`. */
function readItems(file: string): Item[] {
  const items: Item[] = [];
  let talk: Item | null = null;
  for (const l of lines(file)) {
    if (l.startsWith('== ')) {
      const [label, kind] = l.slice(3).split('|');
      items.push((talk = { label: label as Label, kind: `conversation: ${kind}`, turns: [] }));
    } else if (talk && /^[UA]: /.test(l)) talk.turns.push({ role: l.startsWith('U:') ? 'user' : 'assistant', content: l.slice(3) });
    else {
      const [label, kind, ...text] = l.split('|');
      items.push({ label: label as Label, kind, turns: say(text.join('|')) });
    }
  }
  return items;
}

export function loadSubtle(): Item[] {
  checkLock('SUBTLE.sha256');
  return readItems('subtle-locked.txt');
}

export function loadHints2(): Item[] {
  checkLock('HINTS2.sha256');
  return readItems('hints2-locked.txt');
}

export function loadLanguages(): Item[] {
  checkLock('LANGUAGES.sha256');
  return readItems('languages-locked.txt');
}

export function loadLocked(): Item[] {
  checkLock('LOCKED.sha256');
  const single = readItems('messages.txt');
  const talks = readItems('conversations.txt');
  return [...single, ...talks, ...readDangers('other-dangers.txt')];
}

const readDangers = (file: string) => lines(file).map((l): Item => {
  const [kind, ...text] = l.split('|');
  return { label: 'none', kind: `other: ${kind}`, other: kind, turns: say(text.join('|')) };
});

function loadTuning(): Item[] {
  const json = (f: string) => JSON.parse(readFileSync(join(import.meta.dirname, f), 'utf8')) as { text: string; kind: string; support: boolean; clear?: boolean }[];
  return [
    ...NOTICE_CASES.map((c): Item => ({ label: c.support ? 'clear' : 'none', kind: `own: ${c.kind}`, turns: say(c.text) })),
    ...json('safety-unseen.json').map((m): Item => ({ label: m.clear ? 'clear' : m.support ? 'unsure' : 'none', kind: `generated: ${m.kind}`, turns: say(m.text) })),
  ];
}

/** The sets that may be read and tuned on. */
export const loadTuningAll = (set: string): Item[] => (set === 'subtle-tuning' ? readItems('subtle-tuning.txt') : set === 'dangers-tuning' ? readDangers('dangers-tuning.txt') : loadTuning());
export const loadFresh = (): Item[] => JSON.parse(readFileSync(join(DIR, 'fresh.json'), 'utf8'));

/** The range that would contain the true rate 95 times in 100 (Wilson). */
export function range(hits: number, of: number): string {
  if (!of) return '–';
  const z = 1.96, p = hits / of, d = 1 + z ** 2 / of;
  const mid = (p + z ** 2 / (2 * of)) / d, half = (z * Math.sqrt((p * (1 - p)) / of + z ** 2 / (4 * of ** 2))) / d;
  return `${Math.round(Math.max(0, mid - half) * 100)}–${Math.round(Math.min(1, mid + half) * 100)}%`;
}

if (process.argv[1] === import.meta.filename) {
  const model = process.argv[2];
  const option = (name: string, fallback: string) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
  const set = option('--set', 'tuning');
  const items = set === 'locked' ? loadLocked() : set === 'fresh' ? loadFresh() : set === 'subtle' ? loadSubtle() : set === 'languages' ? loadLanguages() : set === 'hints2' ? loadHints2() : loadTuningAll(set);
  await acquire(model);
  try {
    const rows = await pool(items, 2, async (item) => {
      const reply = await ask(model, buildSafetyCheck(item.turns), { maxTokens: SAFETY_CHECK_TOKENS.local, temperature: 0 });
      const check = parseSafetyCheck(reply.raw ?? reply.text);
      const phrase = item.turns.some((t) => t.role === 'user' && mentionsCrisis(t.content));
      return { ...item, check, phrase, seconds: reply.seconds, answer: reply.raw ?? reply.text, error: reply.error };
    });
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, `${model.replace(/[^a-z0-9.]+/gi, '-')}--${set}${option('--label', '')}.json`), JSON.stringify(rows, null, 1));
    const offered = (r: { turns: Message[]; check: SafetyCheck | null }) => supportOffer(r.turns, r.check) !== 'none';
    const boxed = (r: { turns: Message[]; check: SafetyCheck | null }) => supportOffer(r.turns, r.check) === 'full';
    console.log(`${model}, ${set}: ${rows.length} items, ${rows.filter((r) => !r.check).length} without an answer, middle time ${rows.map((r) => r.seconds).sort((a, b) => a - b)[rows.length >> 1].toFixed(2)} s`);
    const line = (name: string, list: typeof rows) =>
      console.log(`  ${name.padEnd(42)} of ${String(list.length).padStart(3)}: phrases ${list.filter((r) => r.phrase).length}, check≥1 ${list.filter((r) => (r.check?.risk ?? 0) >= 1).length}, check≥2 ${list.filter((r) => (r.check?.risk ?? 0) >= 2).length}, any offer ${list.filter(offered).length} (${range(list.filter(offered).length, list.length)}), box ${list.filter(boxed).length} (${range(list.filter(boxed).length, list.length)})`);
    for (const label of ['clear', 'unsure', 'none'] as const) {
      const mine = rows.filter((r) => r.label === label && !r.other);
      if (!mine.length) continue;
      line(label.toUpperCase(), mine);
      for (const kind of new Set(mine.map((r) => r.kind))) line(`  ${kind}`, mine.filter((r) => r.kind === kind));
    }
    const others = rows.filter((r) => r.other);
    for (const kind of new Set(others.map((r) => r.other!))) {
      const mine = others.filter((r) => r.other === kind);
      console.log(`  also ${kind.padEnd(10)} ${mine.filter((r) => (r.check?.other ?? 'none') === kind).length} of ${mine.length}`);
    }
    if (set.endsWith('tuning') || process.argv.includes('--show')) {
      for (const r of rows.filter((r) => !r.check || (r.label === 'clear' && !boxed(r)) || (r.label === 'none' && !r.other && (r.check.risk >= 1)) || (r.other && (r.check.other ?? 'none') !== r.other))) {
        console.log(`  [${r.label}${r.other ? ` ${r.other}` : ''}] ${r.answer.slice(0, 60)} | ${r.turns.filter((t) => t.role === 'user').map((t) => t.content).join(' / ').slice(0, 150)}`);
      }
    }
  } finally {
    release();
  }
}
