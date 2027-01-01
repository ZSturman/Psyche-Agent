/** What one visitor writes must never reach another. */
import { expect, test } from '@playwright/test';
import { LOCAL_SETTINGS, saveSettings, seedProfile } from './helpers';

const PAGES = ['/', '/profile', '/agent', '/assess', '/assess/personality', '/import'];

test('a second visitor sees nothing of the first one’s chat, results, or settings', async ({ page, browser, baseURL }) => {
  const secret = `mango-${Date.now()}`;
  await saveSettings(page, { ...LOCAL_SETTINGS, model: 'fake', baseURL: 'http://localhost:4978/v1' });
  await seedProfile(page);
  await page.goto('/');
  await page.getByRole('textbox', { name: /^Message/ }).fill(`My secret is ${secret}`);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByRole('log')).toContainText(`You said: My secret is ${secret}`);
  expect(await page.evaluate((s) => JSON.stringify(localStorage).includes(s), secret), 'the first visitor keeps it').toBe(true);

  const other = await browser.newContext({ baseURL });
  const visitor = await other.newPage();
  const seen: string[] = [];
  visitor.on('response', async (r) => {
    if (/text|json/.test(r.headers()['content-type'] ?? '')) seen.push(await r.text().catch(() => ''));
  });
  for (const path of PAGES) {
    await visitor.goto(path);
    await visitor.getByRole('heading', { level: 1 }).first().waitFor({ state: 'attached' });
    expect(await visitor.content(), path).not.toContain(secret);
  }
  await visitor.goto('/profile');
  await expect(visitor.getByText('No results yet')).toBeVisible();
  expect(await visitor.evaluate((s) => JSON.stringify(localStorage).includes(s), secret)).toBe(false);
  expect(seen.join('')).not.toContain(secret);
  await other.close();
});

test('the server has nowhere to ask for anyone’s messages or results', async ({ request }) => {
  for (const path of ['/api/chats', '/api/messages', '/api/history', '/api/profile', '/api/profiles', '/api/users', '/api/export']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  const config = JSON.stringify(await (await request.get('/api/chat')).json());
  expect(config).not.toMatch(/sk-|token|secret|password/i);
  expect((await request.get('/api/session')).status()).toBe(405);
});
