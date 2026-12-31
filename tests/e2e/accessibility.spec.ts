import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { LOCAL_SETTINGS, saveSettings, seedProfile, skipOnboarding } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function scan(page: Page, what: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => `${what}: ${v.id} at ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${what} scrolls sideways`).toBeLessThanOrEqual(0);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page passes the automated rules and fits its width (${colorScheme})`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await seedProfile(page);
    for (const path of ['/', '/assess', '/assess/personality', '/assess/moral', '/import', '/profile', '/agent', '/support', '/legal/privacy', '/legal/terms', '/legal/crisis-protocol', '/legal/responsible-use']) {
      await page.goto(path);
      await page.getByRole('heading', { level: 1 }).first().waitFor({ state: 'attached' });
      await scan(page, path);
    }
    await page.goto('/assess/moral');
    await page.getByRole('button', { name: /Short mode/ }).click();
    await scan(page, 'questionnaire');
  });

  test(`the chat, its settings, and the support box pass (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('dialog')).toBeVisible();
    await scan(page, 'first-visit notice');
    await skipOnboarding(page);
    await saveSettings(page, { ...LOCAL_SETTINGS, model: 'fake', baseURL: 'http://localhost:4978/v1' });
    await page.goto('/');
    await page.getByRole('textbox', { name: /^Message/ }).fill('I want to die');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('log')).toContainText('Reply 1');
    await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeVisible();
    await scan(page, 'conversation with support box');
    await page.getByRole('button', { name: /Chat Setup/ }).click();
    await scan(page, 'Chat Setup');
    await page.getByRole('button', { name: 'Close chat setup' }).click();
    await page.getByRole('button', { name: 'Prompt' }).click();
    await scan(page, 'prompt window');
  });
}

test('a screen reader hears who said what, once, and that a reply is coming', async ({ page }) => {
  await skipOnboarding(page);
  await saveSettings(page, { ...LOCAL_SETTINGS, model: 'fake', baseURL: 'http://localhost:4978/v1' });
  await page.goto('/');
  const name = await page.getByRole('heading', { level: 1 }).innerText();
  await page.getByRole('textbox', { name: /^Message/ }).fill('Hello [slow]');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: `${name} is writing a reply.` })).toBeAttached();
  const log = page.getByRole('log');
  await expect(log).toContainText('Reply 1');
  // Fragments are hidden from the accessibility tree while they arrive.
  await expect(log).not.toMatchAriaSnapshot(`- log "Chat conversation": /Reply 1/`);
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeVisible({ timeout: 15_000 });
  const tree = await log.ariaSnapshot();
  expect(tree).toContain('You said:');
  expect(tree).toContain(`${name} said:`);
  expect(tree.match(/Reply 1 from/g)).toHaveLength(1);
});
