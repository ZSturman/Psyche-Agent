/** The copy for invited testers (DEMO_ONLY): visitors see the demo and nothing else. */
import { expect, test, type Page } from '@playwright/test';
import { LOCAL_SETTINGS, saveSettings, skipOnboarding } from './helpers';

async function open(page: Page, demo: { status?: string }) {
  await skipOnboarding(page);
  // Settings from an ordinary copy must not leak in.
  await saveSettings(page, { ...LOCAL_SETTINGS, apiKey: 'old-key' });
  await page.route('**/api/chat', async (route) => {
    if (route.request().method() !== 'GET') return route.fulfill({ status: 500, body: '' });
    const config = await (await route.fetch()).json();
    return route.fulfill({ json: { ...config, credentialMode: 'app', defaultProvider: 'groq', defaultModel: config.models.groq[0].id, availability: { ...config.availability, groq: demo.status !== 'used_up' }, demo: { ...config.demo, only: true, status: 'ready', requiresCode: true, hasAccess: false, messagesPerDay: 10, ...demo } } });
  });
  await page.goto('/');
}
const box = (page: Page) => page.getByRole('textbox', { name: /^Message/ });

async function trySend(page: Page) {
  await expect(async () => {
    await box(page).fill('Hello');
    await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeEnabled({ timeout: 2000 });
  }).toPass();
  await page.getByRole('button', { name: 'Send', exact: true }).click();
}

test('asks for the invitation code and offers no other way in', async ({ page }) => {
  await open(page, {});
  await trySend(page);
  await expect(page.getByLabel('Access code from your invitation')).toBeVisible();
  await expect(page.getByLabel('Provider')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Your key' })).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText(/own (API )?key/i);
});

test('when used up, says so without suggesting a key', async ({ page }) => {
  await open(page, { status: 'used_up' });
  await trySend(page);
  await expect(page.getByRole('alert').filter({ hasText: /\w/ })).toContainText('Try again tomorrow');
  await expect(page.locator('main')).not.toContainText(/own (API )?key/i);
});
