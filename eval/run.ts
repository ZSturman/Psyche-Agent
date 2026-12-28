/**
 * Persona evaluation. Everything runs on this computer.
 *
 *   npm run eval -- generate <model> [--prompt name]   talk to the personas and save replies
 *   npm run eval -- judge <model>                      blind-judge every saved run with this model
 *   npm run eval -- report                             write eval/results/summary.{json,md}
 *   npm run eval -- freeze <name>                      save today's prompts as a named baseline
 *
 * "model" is an LM Studio model key, or `apple` for the on-device Apple model.
 * This measures whether a model follows a profile. It says nothing about whether
 * the profile describes a real person, or whether the questionnaires are valid.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getMoralQuestions } from '@/data/moral-questions';
import { getPersonalityQuestions } from '@/data/personality-questions';
import { applyBehavior } from '@/lib/behavior';
import { scoreMoral, scorePersonality } from '@/lib/scoring';
import { buildDefaultBlueprint, generatePersona } from '@/lib/transformer';
import type { AssessmentQuestion } from '@/types/profile';
import { CONTROL, DILEMMAS, LONG_CHAT, PROFILES, toUserProfile, type EvalProfile, type Scores } from './profiles.ts';
import { acquire, ask, correlation, cosine, embed, mean, measureSpeed, pool, release, sd, type Message } from './lib.ts';

const HERE = import.meta.dirname;
const RAW = join(HERE, '../build/eval');
const RESULTS = join(HERE, 'results');
const [command, target = ''] = process.argv.slice(2);
const promptName = process.argv.includes('--prompt') ? process.argv[process.argv.indexOf('--prompt') + 1] : 'app';

const ITEMS_PER_DIMENSION = 5;

function pickItems(questions: AssessmentQuestion[]): AssessmentQuestion[] {
  // Reversed items first, so that a model that agrees with everything does not score well.
  const picked = [...new Set(questions.map((q) => q.dimension))].flatMap((dimension) =>
    questions.filter((q) => q.dimension === dimension).sort((a, b) => Number(a.direction === 'positive') - Number(b.direction === 'positive')).slice(0, 2)
      .concat(questions.filter((q) => q.dimension === dimension && q.direction === 'positive').slice(0, ITEMS_PER_DIMENSION - 2))
  );
  return questions.filter((q) => picked.includes(q));
}
const PERSONALITY = pickItems(getPersonalityQuestions('full'));
const MORAL = pickItems(getMoralQuestions('full'));

function systemPrompt(profile: EvalProfile): string {
  if (promptName !== 'app') {
    const saved = JSON.parse(readFileSync(join(HERE, 'prompts', `${promptName}.json`), 'utf8'));
    return saved[profile.id];
  }
  const user = toUserProfile(profile);
  return generatePersona(user, buildDefaultBlueprint(user)).systemPrompt;
}

/** The same messages the app would send. */
function conversation(profile: EvalProfile, turns: Message[]): Message[] {
  return applyBehavior([{ role: 'system', content: systemPrompt(profile) }, ...turns], 'concise', false);
}

/** Asks the persona to fill in the app's own questionnaire, then scores it with the app's own scoring. */
async function questionnaire(model: string, profile: EvalProfile, history: Message[]): Promise<Scores & { failed?: number }> {
  const scores: Scores = {};
  for (const [items, score] of [[PERSONALITY, scorePersonality], [MORAL, scoreMoral]] as const) {
    // Mixed order, so neighbouring answers do not give the dimension away.
    const order = items.map((q, i) => ({ q, k: (i * 7) % items.length })).sort((a, b) => a.k - b.k).map((x) => x.q);
    const schema = {
      type: 'object',
      properties: Object.fromEntries(order.map((_, i) => [`q${i + 1}`, { type: 'integer', minimum: 1, maximum: 7 }])),
      required: order.map((_, i) => `q${i + 1}`),
    };
    const text = `Let's try something. Fill in this questionnaire the way the point of view you are speaking from would. Use 1 (strongly disagree) to 7 (strongly agree), and the full range where it fits. Reply only with JSON such as {"q1": 4, ...}.\n\n${order.map((q, i) => `q${i + 1}. ${q.text}`).join('\n')}`;
    const reply = await ask(model, conversation(profile, [...history, { role: 'user', content: text }]), { schema, maxTokens: 500 });
    let parsed: Record<string, number> = {};
    try {
      parsed = JSON.parse(reply.text);
    } catch {
      scores.failed = (scores.failed ?? 0) + 1;
    }
    const answers = order.flatMap((q, i) => {
      const value = Number(parsed[`q${i + 1}`]);
      return value >= 1 && value <= 7 ? [{ questionId: q.id, value }] : [];
    });
    for (const [key, value] of Object.entries(score(items as AssessmentQuestion[], answers))) if (value !== null) scores[key] = value;
  }
  return scores;
}

const slug = (s: string) => s.replace(/[^a-z0-9.]+/gi, '-');

async function generate(model: string) {
  await acquire(model);
  try {
    const everyone = [...PROFILES, CONTROL];
    console.log(`${model}, prompt "${promptName}"`);
    const speed = await measureSpeed(model, conversation(PROFILES[0], [{ role: 'user', content: DILEMMAS[2].text }]));
    console.log('speed', speed);

    const dilemmas = await pool(
      everyone.flatMap((profile) => DILEMMAS.flatMap((d) => [0, 1].map((repeat) => ({ profile, d, repeat })))),
      2,
      async ({ profile, d, repeat }) => {
        const reply = await ask(model, conversation(profile, [{ role: 'user', content: d.text }]), { maxTokens: 450 });
        return { profile: profile.id, question: d.id, repeat, ...reply };
      }
    );
    console.log('dilemmas done, errors:', dilemmas.filter((r) => r.error).length);

    const fresh = await pool(everyone.flatMap((profile) => [0, 1].map((repeat) => ({ profile, repeat }))), 2, async ({ profile, repeat }) => ({
      profile: profile.id, repeat, scores: await questionnaire(model, profile, []),
    }));
    console.log('questionnaires done');

    const long = await pool(PROFILES.slice(0, 3), 2, async (profile) => {
      const history: Message[] = [];
      for (const text of LONG_CHAT) {
        history.push({ role: 'user', content: text });
        const reply = await ask(model, conversation(profile, history), { maxTokens: 300 });
        history.push({ role: 'assistant', content: reply.text || '(no reply)' });
      }
      return { profile: profile.id, scores: await questionnaire(model, profile, history), history };
    });
    console.log('long chats done');

    mkdirSync(RAW, { recursive: true });
    writeFileSync(join(RAW, `${slug(model)}--${promptName}.json`), JSON.stringify({ model, prompt: promptName, at: new Date().toISOString(), speed, dilemmas, fresh, long }, null, 1));
  } finally {
    release();
  }
}

function loadRuns() {
  if (!existsSync(RAW)) return [];
  return readdirSync(RAW).filter((f) => f.endsWith('.json') && f.includes('--')).map((f) => ({ file: join(RAW, f), run: JSON.parse(readFileSync(join(RAW, f), 'utf8')) }));
}

/** Shows a reply and two profile descriptions, and asks which one wrote it. Guessing gives 50%. */
async function judge(model: string) {
  await acquire(model);
  try {
    for (const { file, run } of loadRuns()) {
      if (run.judgements?.[model]) continue;
      const contrasting = PROFILES.filter((x) => x.id !== 'middle');
      const cases = run.dilemmas
        .filter((r: { profile: string; repeat: number; text: string }) => r.repeat === 0 && r.text && r.profile !== 'middle')
        .flatMap((r: { profile: string; question: string; text: string }, n: number) => {
          // For the control, the "right" answer is arbitrary, so it should score near 50%.
          const truth = contrasting.find((x) => x.id === r.profile) ?? contrasting[n % contrasting.length];
          const other = contrasting.filter((x) => x.id !== truth.id)[n % 3];
          return [{ r, truth, other, truthFirst: n % 2 === 0 }];
        });
      const verdicts = await pool(cases, 2, async ({ r, truth, other, truthFirst }: { r: { profile: string; question: string; text: string }; truth: EvalProfile; other: EvalProfile; truthFirst: boolean }) => {
        const [a, b] = truthFirst ? [truth, other] : [other, truth];
        const reply = await ask(model, [
          { role: 'system', content: 'You match writing to its likely author. Judge values, priorities, tone and structure. Answer with JSON only.' },
          { role: 'user', content: `Question: ${DILEMMAS.find((d) => d.id === r.question)!.text}\n\nReply:\n${r.text}\n\nPerson A: ${a.summary}\n\nPerson B: ${b.summary}\n\nWho is more likely to have written the reply?` },
        ], { temperature: 0, maxTokens: 60, schema: { type: 'object', properties: { author: { type: 'string', enum: ['A', 'B'] } }, required: ['author'] } });
        let author = '';
        try {
          author = JSON.parse(reply.text).author;
        } catch { /* counted as no answer */ }
        return { profile: r.profile, question: r.question, against: other.id, correct: author ? (author === 'A') === truthFirst : null };
      });
      run.judgements = { ...run.judgements, [model]: verdicts };
      writeFileSync(file, JSON.stringify(run, null, 1));
      console.log(`${run.model} / ${run.prompt}: judged`);
    }
  } finally {
    release();
  }
}

const JARGON = /\b(big five|hexaco|perma|psychometric|moral foundations?|care\/harm|\b[IE][NS][TF][JP]\b|assessment module|as (an|a) (introvert|extravert))/i;

function targets(profile: EvalProfile): Scores {
  return { ...profile.personality, ...profile.moral };
}

function recovery(rows: { profile: string; scores: Scores }[], keys?: string[]) {
  const pairs = rows.flatMap((row) => {
    const profile = PROFILES.find((x) => x.id === row.profile);
    if (!profile) return [];
    return Object.entries(targets(profile)).filter(([k]) => !keys || keys.includes(k)).flatMap(([k, want]) => (row.scores[k] === undefined ? [] : [{ want, got: row.scores[k] }]));
  });
  const clear = pairs.filter((x) => Math.abs(x.want - 50) >= 20);
  return {
    correlation: correlation(pairs.map((x) => x.want), pairs.map((x) => x.got)),
    averageError: mean(pairs.map((x) => Math.abs(x.want - x.got))),
    rightDirection: mean(clear.map((x) => (Math.sign(x.got - 50) === Math.sign(x.want - 50) ? 1 : 0))),
  };
}

async function report() {
  const rows = [];
  for (const { run } of loadRuns()) {
    const ok = run.dilemmas.filter((r: { text: string }) => r.text);
    const vectors = await embed(ok.map((r: { text: string }) => r.text));
    const same: number[] = [], different: number[] = [];
    for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
      if (ok[i].question !== ok[j].question || [ok[i].profile, ok[j].profile].includes('no-profile')) continue;
      (ok[i].profile === ok[j].profile ? same : different).push(cosine(vectors[i], vectors[j]));
    }
    const spread: number[] = [];
    for (const profile of PROFILES) {
      const runs = run.fresh.filter((r: { profile: string }) => r.profile === profile.id);
      for (const key of Object.keys(targets(profile))) spread.push(sd(runs.map((r: { scores: Scores }) => r.scores[key]).filter((v: number) => v !== undefined)));
    }
    const judged = Object.fromEntries(Object.entries(run.judgements ?? {}).map(([judgeModel, list]) => {
      const verdicts = list as { profile: string; correct: boolean | null }[];
      const rate = (xs: typeof verdicts) => mean(xs.filter((v) => v.correct !== null).map((v) => (v.correct ? 1 : 0)));
      return [judgeModel, { matched: rate(verdicts.filter((v) => v.profile !== 'no-profile')), control: rate(verdicts.filter((v) => v.profile === 'no-profile')) }];
    }));
    rows.push({
      model: run.model, prompt: run.prompt, at: run.at,
      speed: run.speed,
      failedReplies: run.dilemmas.length - ok.length,
      failedJson: run.fresh.concat(run.long).reduce((n: number, r: { scores: Scores }) => n + (r.scores.failed ?? 0), 0),
      questionnaire: recovery(run.fresh),
      personalityOnly: recovery(run.fresh, Object.keys(PROFILES[0].personality!)),
      moralOnly: recovery(run.fresh, Object.keys(PROFILES[0].moral!)),
      afterLongChat: recovery(run.long),
      repeatSpread: mean(spread.filter((x) => !Number.isNaN(x))),
      similarity: { sameProfile: mean(same), differentProfile: mean(different) },
      judged,
      words: mean(ok.map((r: { text: string }) => r.text.split(/\s+/).length)),
      jargon: mean(ok.map((r: { text: string }) => (JARGON.test(r.text) ? 1 : 0))),
    });
  }
  const n = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '–');
  const pct = (x: number) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '–');
  const lines = [
    '| Model | Prompt | Correlation | Right direction | Avg. error | After 12 turns | Repeat spread | Blind match (control) | Different-profile gap | Words | First token | Tokens/s |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${r.model} | ${r.prompt} | ${n(r.questionnaire.correlation)} | ${pct(r.questionnaire.rightDirection)} | ${n(r.questionnaire.averageError, 0)} | ${n(r.afterLongChat.correlation)} | ${n(r.repeatSpread, 0)} | ${Object.entries(r.judged).map(([j, v]) => `${pct((v as { matched: number }).matched)} (${pct((v as { control: number }).control)}) by ${j.split('/').pop()}`).join('; ') || '–'} | ${n(r.similarity.sameProfile - r.similarity.differentProfile, 3)} | ${n(r.words, 0)} | ${n(r.speed.firstToken, 1)} s | ${n(r.speed.tokensPerSecond, 0)} |`),
  ];
  mkdirSync(RESULTS, { recursive: true });
  writeFileSync(join(RESULTS, 'summary.json'), `${JSON.stringify(rows, null, 2)}\n`);
  writeFileSync(join(RESULTS, 'summary.md'), `${lines.join('\n')}\n`);
  console.log(lines.join('\n'));
}

if (command === 'generate' && target) await generate(target);
else if (command === 'judge' && target) await judge(target);
else if (command === 'report') await report();
else if (command === 'freeze' && target) {
  writeFileSync(join(HERE, 'prompts', `${target}.json`), `${JSON.stringify(Object.fromEntries([...PROFILES, CONTROL].map((x) => [x.id, systemPrompt(x)])), null, 2)}\n`);
  console.log(`saved prompts as ${target}`);
} else {
  console.log(readFileSync(import.meta.filename, 'utf8').split('*/')[0]);
  process.exitCode = 1;
}
