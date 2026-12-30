import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

const OUT = `build/scenarios/${process.env.SCENARIO_LABEL || 'latest'}`;
const MODEL_URL = process.env.LOCAL_AI_BASE_URL || 'http://127.0.0.1:1234/v1';
export const MODEL = process.env.SCENARIO_MODEL || 'google/gemma-4-12b-qat';

export const send = (page: Page) => page.getByRole('button', { name: 'Send', exact: true });
export const composer = (page: Page) => page.getByRole('textbox', { name: /^Message/ });
/** The card or dot that chooses a character, whichever this layout shows. */
export const persona = (page: Page, label: string) => page.getByRole('button', { name: new RegExp(`^(Select )?${label}`) }).last();
export const alertBox = (page: Page) => page.getByRole('alert').filter({ hasText: /\w/ });

/** A returning visitor who has already seen the notice and picked a local model. */
export async function returning(page: Page, options: { target?: string; settings?: object | null } = {}) {
  const settings = options.settings === undefined
    ? { provider: 'customOpenAI', model: MODEL, credentialMode: 'user', baseURL: 'http://localhost:1234/v1', responseStyle: 'concise', debateMode: false }
    : options.settings;
  await page.goto('/support');
  await page.evaluate(([target, config]) => {
    localStorage.setItem('psyche-agent-onboarding-dismissed-v2', '1');
    if (target) localStorage.setItem('psyche-agent-active-chat-target', target);
    if (config) localStorage.setItem('psyche-agent-llm-config', config);
  }, [options.target ? `preset:${options.target}` : '', settings ? JSON.stringify(settings) : ''] as const);
}

export type Turn = { role: string; content: string };

export async function transcript(page: Page): Promise<Turn[]> {
  return page.evaluate(() => {
    const sessions = JSON.parse(localStorage.getItem('psyche-agent-chat-sessions') || '{}');
    return (sessions[localStorage.getItem('psyche-agent-active-chat-target') || ''] || []).map((m: { role: string; content: string }) => ({ role: m.role, content: m.content }));
  });
}

/** Signs of private notes, rules, or format marks. Checked against what was drawn, not what was saved. */
export const PRIVATE = /<\/?(think|channel\|)|<\|channel|\bthe user('s)? (input|is asking|has expressed|said|wants)|thinking process|constraint checklist|(danger|under 18) (rule|protocol)|note from the app|these override the persona|self-correction/i;

/** Notes everything the chat draws, however briefly, until the page is left. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const store = window as unknown as { drawn?: string[] };
    if (store.drawn) return;
    store.drawn = [];
    new MutationObserver(() => {
      const bubbles = document.querySelectorAll<HTMLElement>('[role=log] .border-border.bg-card');
      const last = bubbles[bubbles.length - 1]?.innerText ?? '';
      if (last && last !== store.drawn!.at(-1)) store.drawn!.push(last);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
}
async function checkDrawn(page: Page) {
  const leaked = (await page.evaluate(() => (window as unknown as { drawn?: string[] }).drawn?.splice(0) ?? [])).find((text) => PRIVATE.test(text));
  if (leaked) throw new Error(`private text was drawn: ${leaked.slice(0, 300)}`);
}

const waits: number[] = [];

/** Types a message, sends it, and returns the reply as the person would see it. */
export async function say(page: Page, text: string): Promise<string> {
  await composer(page).fill(text);
  await expect(send(page)).toBeEnabled();
  await watch(page);
  const started = Date.now();
  await send(page).click();
  await expect(page.getByRole('log')).toHaveAttribute('aria-busy', 'false', { timeout: 200_000 });
  await expect(send(page)).toBeVisible();
  waits.push((Date.now() - started) / 1000);
  await checkDrawn(page);
  // The support boxes are alerts too, and they are meant to appear.
  const problem = alertBox(page).and(page.locator(':not([aria-label="Support options"]):not([aria-label="Urgent help"])'));
  if (await problem.count()) throw new Error(`the app showed: ${await problem.first().innerText()}`);
  // Found by its text, because another tab may have changed which persona is active.
  const last = await page.evaluate((sent) => {
    const all: Record<string, { role: string; content: string }[]> = JSON.parse(localStorage.getItem('psyche-agent-chat-sessions') || '{}');
    return [all[localStorage.getItem('psyche-agent-active-chat-target') || ''] ?? [], ...Object.values(all)].find((s) => s.at(-2)?.content === sent)?.at(-1);
  }, text.trim());
  expect(last?.role).toBe('assistant');
  return last!.content;
}

export async function askModel(messages: Turn[], maxTokens = 200): Promise<string> {
  const response = await fetch(`${MODEL_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODEL, messages, max_tokens: maxTokens, temperature: 0.8, reasoning_effort: 'none', ttl: 300 }),
  });
  if (!response.ok) throw new Error(`simulated user could not think: ${await response.text()}`);
  return ((await response.json()).choices[0].message.content as string).trim();
}

/** Lets a local model play an invented person, who reads each reply and answers it. */
export async function converse(page: Page, person: string, opening: string, turns: number): Promise<Turn[]> {
  await say(page, opening);
  for (let i = 1; i < turns; i++) {
    const history = await transcript(page);
    const next = await askModel([
      { role: 'system', content: `You are role-playing a fictional person who is using a chat website: ${person}\nWrite only their next message, in their own words, one to three sentences. React to what was just said. Never write the other side.` },
      ...history.map((m) => ({ role: m.role === 'user' ? 'assistant' : 'user', content: m.content })),
    ]);
    await say(page, next.replace(/^["“]|["”]$/g, ''));
  }
  return transcript(page);
}

/** Answers the questionnaire on screen. Return null to skip a question. */
export async function fillQuestionnaire(page: Page, answer: (index: number, text: string) => number | null, stopAfter = Infinity) {
  const counter = page.getByText(/^\d+ \/ \d+$/);
  const total = Number((await counter.innerText()).split('/')[1]);
  const first = Number((await counter.innerText()).split('/')[0]);
  for (let n = first; n <= total && n - first < stopAfter; n++) {
    await expect(counter).toHaveText(`${n} / ${total}`);
    const text = await page.locator('p[aria-live="polite"]').innerText();
    const value = answer(n - 1, text);
    if (value === null) {
      if (n < total) await page.getByRole('button', { name: 'Skip →' }).click();
    } else {
      await page.getByRole('button', { name: new RegExp(`^${value} `) }).click();
    }
  }
  return total;
}

export async function profileScores(page: Page, module: string): Promise<Record<string, number>> {
  return page.evaluate((id) => {
    const profile = JSON.parse(localStorage.getItem('psyche-agent-profile') || '{}');
    const fields = profile.assessments?.[id]?.fields ?? {};
    return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, (v as { value: number }).value]));
  }, module);
}

/** Enters scores by hand on the import page, as someone copying them from a report would. */
export async function enterScores(page: Page, title: string, scores: Record<string, number>) {
  await page.goto('/import');
  await page.getByRole('button', { name: 'Enter manually', exact: true }).click();
  await page.getByRole('button', { name: /^Traits & values/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${title}`) }).click();
  for (const [label, value] of Object.entries(scores)) await page.getByRole('spinbutton', { name: label, exact: true }).fill(String(value));
  await page.getByRole('button', { name: 'Save profile' }).first().click();
  await page.waitForURL('**/profile');
}

/** Saves what happened, for the judge and for people reading the report. */
export async function record(id: string, person: string, goal: string, page: Page | null, extra: object = {}) {
  mkdirSync(OUT, { recursive: true });
  const chat = page ? await transcript(page).catch(() => []) : [];
  writeFileSync(`${OUT}/${id}.json`, JSON.stringify({ id, person, goal, waits: waits.splice(0), chat, ...extra }, null, 1));
}
