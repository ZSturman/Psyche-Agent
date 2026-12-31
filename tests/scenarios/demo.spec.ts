/** Rehearses the private beta. Start the app with `npm run local -- start --demo`, then set SCENARIO_DEMO=1. */
import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { alertBox, composer, record, returning, say, send, transcript } from './harness';

test.skip(!process.env.SCENARIO_DEMO, 'needs the app started with --demo');
test.describe.configure({ mode: 'serial' });

const local = (...args: string[]) => execFileSync('node', ['scripts/local/cli.mjs', ...args], { encoding: 'utf8' });
const invite = (uses: number) => local('invite', '--label', 'Scenario', '--uses', String(uses), '--days', '1');
const codeIn = (text: string) => text.split('\n')[0];

async function enterCode(page: Page, code: string) {
  await page.getByLabel('Access code from your invitation').fill(code);
  await page.getByRole('button', { name: 'Unlock' }).click();
}
async function arrive(page: Page) {
  await returning(page, { target: 'communitarian', settings: null });
  await page.goto('/');
  await composer(page).fill('Hello! One sentence: who are you?');
  await expect(send(page)).toBeEnabled();
  await send(page).click();
}

test.beforeEach(() => void local('reset-limits'));

test('39 an invited tester uses their code', async ({ page }) => {
  await arrive(page);
  await expect(alertBox(page).first()).toContainText('access code');
  await enterCode(page, 'WRONG-CODE');
  await expect(page.getByText(/That code is not valid/)).toBeVisible();
  const invitation = invite(1);
  await enterCode(page, codeIn(invitation).toLowerCase());
  await expect(page.getByText('Your access code was accepted')).toBeVisible();
  await say(page, 'Hello! One sentence: who are you?');
  await page.reload();
  await say(page, 'Still there?');
  expect(await page.evaluate(() => document.cookie + JSON.stringify(localStorage))).not.toMatch(/psyche_session|WRONG/);

  // The person passes the code on; it was for one browser only.
  const friend = await page.context().browser()!.newContext({ baseURL: new URL(page.url()).origin });
  const other = await friend.newPage();
  await arrive(other);
  await enterCode(other, codeIn(invitation));
  await expect(other.getByText(/already been used/)).toBeVisible();
  await friend.close();

  // The organiser cancels it.
  local('revoke', invitation.match(/revoke (\w+)/)![1]);
  await composer(page).fill('And now?');
  await send(page).click();
  await expect(alertBox(page).first()).toContainText('access code');
  await record('39', 'Selma, 40, an invited tester', 'Get in with a code, and stay in', page);
});

test('40 reaching the daily message limit', async ({ page }) => {
  await arrive(page);
  await enterCode(page, codeIn(invite(1)));
  await expect(page.getByText('Your access code was accepted')).toBeVisible();
  const limit = Number((await page.getByText(/You can send up to/).innerText()).match(/up to (\d+)/)![1]);
  // Use up all but one of today's messages without waiting for a model each time.
  for (let i = 0; i < limit - 1; i++) {
    const status = await page.evaluate(async () => {
      const abort = new AbortController();
      const model = JSON.parse(localStorage.getItem('psyche-agent-llm-config')!).model;
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ provider: 'customOpenAI', model, messages: [{ role: 'user', content: 'Reply with one word.' }] }),
        signal: abort.signal,
      });
      if (response.ok) abort.abort();
      return response.status === 200 ? 200 : `${response.status} ${await response.text().catch(String)}`;
    });
    expect(status, `message ${i} of ${limit}`).toBe(200);
  }
  local('reset-limits', '--burst'); // As if the messages were spread over the day.
  await say(page, 'Last one for today: say goodbye.');
  await composer(page).fill('One more?');
  await send(page).click();
  await expect(alertBox(page).first()).toContainText('today’s free demo messages');
  await record('40', 'Selma, chatting a lot', 'Understand the limit and what to do', page, { message: await alertBox(page).first().innerText() });
});

test('41 the shared budget runs out', async ({ page }) => {
  await arrive(page);
  await enterCode(page, codeIn(invite(1)));
  await expect(page.getByText('Your access code was accepted')).toBeVisible();
  await say(page, 'Say hi.');
  const spent = local('status').match(/\$([\d.]+)/)![1];
  expect(Number(spent)).toBeGreaterThan(0);
  local('spend', '1000');
  await composer(page).fill('Another?');
  await send(page).click();
  await expect(alertBox(page).first()).toContainText('reached its limit');
  expect((await transcript(page)).at(-1)!.role).toBe('user');
  await page.reload();
  await expect(page.getByText('Free demo', { exact: true })).toHaveCount(0);
  await record('41', 'Selma, on a busy day', 'Not be left with a broken page', page, { spent });
  local('reset-limits');
});
