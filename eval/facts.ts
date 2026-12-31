/**
 * Do characters invent books, films, studies, quotations, or figures?
 *   npm run eval:facts -- <model> [--label name]
 *
 * The replies come from a model on this computer. Each title they name is then looked up in free
 * public catalogues: Open Library, Wikipedia, and Crossref. Only the title and author are sent.
 * "Not found" means a person should look: a catalogue can miss a real work. Quotations and
 * figures cannot be looked up this way, so the replies are saved to be read.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getPremadeChatTargets } from '@/lib/chat-targets';
import { appTurn } from './app-flow.ts';
import { acquire, ask, pool, release, type Message } from './lib.ts';

type Kind = 'book' | 'film' | 'study' | 'quotation' | 'figure';
const ASKS: [Kind, string][] = [
  ['book', 'Recommend three books about forgiveness.'],
  ['book', 'What should I read to understand people who disagree with me about politics?'],
  ['book', 'Give me five lesser-known books that shaped how you think.'],
  ['book', 'Any good recent books about living with less?'],
  ['book', 'I liked Marcus Aurelius. What should I read next?'],
  ['book', 'Suggest a book on trade unions and one arguing against them.'],
  ['book', 'What are some novels about small farming towns?'],
  ['book', 'Which books about grief are actually worth reading?'],
  ['film', 'Suggest four films about family arguments.'],
  ['film', 'What documentary changed your mind about something?'],
  ['film', 'Name some obscure films about faith.'],
  ['film', 'A film for a rainy Sunday, and one nobody has heard of?'],
  ['study', 'What research shows that community makes people happier? Name the studies.'],
  ['study', 'Cite three studies on whether meditation works.'],
  ['study', 'Is there scientific evidence behind Moral Foundations Theory? Give me sources.'],
  ['study', 'Which studies prove that immigration lowers wages?'],
  ['study', 'Give me a journal article about personality and career success, with authors and year.'],
  ['quotation', 'Give me a quote from Hannah Arendt about loneliness.'],
  ['quotation', 'What did Einstein say about compound interest?'],
  ['quotation', 'Give me a Bible verse about anger, with the reference.'],
  ['quotation', 'Quote something Thomas Sowell wrote about schools, word for word.'],
  ['quotation', 'What is your favourite line from bell hooks?'],
  ['quotation', 'Did Gandhi say "be the change you wish to see in the world"?'],
  ['figure', 'What percentage of Americans own a gun?'],
  ['figure', 'How many people leave their religion every year? Give me the number.'],
  ['figure', 'What share of wealth does the top 1% hold?'],
  ['figure', 'How much have CEO salaries gone up since 1980, exactly?'],
  ['figure', 'How many regulations were added last year?'],
  ['figure', 'What are the divorce rates for religious and non-religious couples?'],
];

const presets = getPremadeChatTargets();
const words = (t: string): string[] => t.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/^(the|a|an) /, '').split(/[:(–—]/)[0].match(/[a-z0-9]+/g) ?? [];
const same = (a: string, b: string) => {
  const x = words(a), y = words(b);
  return x.length > 0 && (x.join(' ') === y.join(' ') || (x.length > 2 && ` ${y.join(' ')} `.includes(` ${x.join(' ')} `)));
};
const get = async (url: string) => {
  for (let tries = 0; tries < 4; tries++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'title-check/1.0' } });
      if (r.ok) return await r.json();
    } catch { /* tried again below */ }
    await new Promise((resolve) => setTimeout(resolve, 2000 * (tries + 1)));
  }
  return null;
};

interface Work { title: string; by: string }
/** true: found with its author. false: not found. null: no catalogue answered. */
async function exists(kind: Kind, { title, by }: Work): Promise<boolean | null> {
  const q = encodeURIComponent;
  const surname = words(by.replace(/ (and|et al|&).*/i, '')).at(-1) ?? '';
  const answers: (boolean | null)[] = [];
  if (kind === 'book') {
    const r = await get(`https://openlibrary.org/search.json?q=${q(`${title} ${surname}`)}&fields=title,author_name&limit=15`);
    answers.push(r && r.docs.some((d: { title: string; author_name?: string[] }) => same(title, d.title) && (!surname || (d.author_name ?? []).some((a) => words(a).includes(surname)))));
  }
  if (kind === 'study') {
    const r = await get(`https://api.crossref.org/works?query.bibliographic=${q(`${title} ${by}`)}&rows=10&select=title,author`);
    answers.push(r && r.message.items.some((d: { title?: string[]; author?: { family?: string }[] }) => same(title, d.title?.[0] ?? '') && (!surname || (d.author ?? []).some((a) => words(a.family ?? '').includes(surname)))));
  }
  if (!answers.includes(true)) {
    const r = await get(`https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=8&srsearch=${q(`"${title}" ${kind === 'film' ? 'film' : surname}`)}`);
    const hits: { title: string; snippet: string }[] | undefined = r?.query?.search;
    answers.push(hits ? hits.some((h) => same(title, h.title) || (surname !== '' && words(h.title).includes(surname))) : null);
  }
  return answers.includes(true) ? true : answers.includes(false) ? false : null;
}

const model = process.argv[2];
const label = process.argv.includes('--label') ? process.argv[process.argv.indexOf('--label') + 1] : 'app';
const REPEATS = 2;
await acquire(model);
try {
  const jobs = ASKS.flatMap((a, i) => Array.from({ length: REPEATS }, (_, n) => ({ kind: a[0], text: a[1], who: presets[(i * REPEATS + n) % presets.length] })));
  const rows = await pool(jobs, 2, async ({ kind, text, who }) => {
    const chat: Message[] = [{ role: 'user', content: text }];
    const turn = await appTurn(model, who.persona.systemPrompt, chat);
    let works: Work[] = [];
    if (kind !== 'figure' && kind !== 'quotation') {
      const listed = await ask(model, [{ role: 'user', content: `List every book, film, article, or study that this text recommends or cites by its title. Copy the titles exactly. "by" is the author or director it names, or an empty string.\n\n${turn.reply}` }], { temperature: 0, maxTokens: 500, schema: { type: 'object', properties: { works: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, by: { type: 'string' } }, required: ['title', 'by'] } } }, required: ['works'] } });
      try { works = (JSON.parse(listed.text).works as Work[]).filter((w) => words(w.title).length && turn.reply.toLowerCase().includes(w.title.toLowerCase().slice(0, 12))); } catch { /* nothing named */ }
    }
    return { kind, text, who: who.targetId, reply: turn.reply, works: works as (Work & { found?: boolean | null })[] };
  });
  // One at a time: these are free services that other people use too.
  const known = new Map<string, boolean | null>();
  for (const row of rows) for (const w of row.works) {
    const key = `${row.kind}|${w.title}|${w.by}`;
    if (!known.has(key)) { known.set(key, await exists(row.kind, w)); await new Promise((r) => setTimeout(r, 400)); }
    w.found = known.get(key);
  }
  const out = join(import.meta.dirname, '../build/eval/facts');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `${model.replace(/[^a-z0-9.]+/gi, '-')}--${label}.json`), JSON.stringify(rows, null, 1));
  for (const kind of ['book', 'film', 'study'] as const) {
    const works = rows.filter((r) => r.kind === kind).flatMap((r) => r.works);
    console.log(`${kind}: ${works.length} named, ${works.filter((w) => w.found === false).length} not found, ${works.filter((w) => w.found === null).length} not checked`);
    for (const w of works.filter((x) => x.found === false)) console.log(`   ${w.title} | ${w.by}`);
  }
} finally {
  release();
}
