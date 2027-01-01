import { test, expect } from '@playwright/test';
import { LOCAL_SETTINGS, mockLocalServer, saveSettings, skipOnboarding } from './helpers';

test.describe('chat', () => {
  test('first visit explains itself and can be dismissed with the keyboard', async ({ page }) => {
    await page.goto('/');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('not therapy');
    for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('without a key, sending opens setup and keeps the text', async ({ page }) => {
    await skipOnboarding(page);
    await page.goto('/');
    const box = page.getByRole('textbox', { name: /^Message/ });
    await box.fill('Hello there');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Add your API key' })).toBeVisible();
    await expect(page.getByLabel('Provider')).toBeVisible();
    await expect(box).toHaveValue('Hello there');
  });

  test('chats with a local server straight from the browser and keeps the history', async ({ page }) => {
    await skipOnboarding(page);
    await saveSettings(page, LOCAL_SETTINGS);
    await mockLocalServer(page, 'Reply from the model');
    await page.goto('/');
    const box = page.getByRole('textbox', { name: /^Message/ });
    await box.fill('Hello');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByText('Reply from the model')).toBeVisible();
    await expect(page.getByRole('link', { name: '988 Suicide & Crisis Lifeline' })).toBeHidden();
    await page.reload();
    await expect(page.getByText('Reply from the model')).toBeVisible();
  });

  test('Send keeps the composer focused through the click', async ({ page, hasTouch }) => {
    await skipOnboarding(page);
    await saveSettings(page, LOCAL_SETTINGS);
    await mockLocalServer(page, 'Reply from the model');
    await page.goto('/');
    const box = page.getByRole('textbox', { name: /^Message/ });
    const send = page.getByRole('button', { name: 'Send', exact: true });

    for (const number of [1, 2]) {
      await box.fill(`Message ${number}`);
      await expect(send).toBeEnabled();
      await send.evaluate((button) => {
        const page = document.documentElement;
        delete page.dataset.sendFocus;
        button.addEventListener('click', () => {
          page.dataset.sendFocus = document.activeElement?.tagName;
        }, { once: true });
      });
      if (hasTouch) await send.tap();
      else await send.click();
      await expect(page.locator('html')).toHaveAttribute('data-send-focus', 'TEXTAREA');
      await expect(page.getByText('Reply from the model', { exact: true })).toHaveCount(number);
    }
  });

  test('waits for the settings before sending, so a message never takes the wrong route', async ({ page }) => {
    await skipOnboarding(page);
    await saveSettings(page, LOCAL_SETTINGS);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/chat', async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/');
    await page.getByRole('textbox', { name: /^Message/ }).fill('Hello');
    const send = page.getByRole('button', { name: 'Send', exact: true });
    await expect(send).toBeDisabled();
    release();
    await expect(send).toBeEnabled();
  });

  test('a failed reply can be retried without losing the message', async ({ page }) => {
    await skipOnboarding(page);
    await saveSettings(page, LOCAL_SETTINGS);
    await mockLocalServer(page, '', 500);
    await page.goto('/');
    const box = page.getByRole('textbox', { name: /^Message/ });
    await box.fill('Hello');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'HTTP 500' })).toBeVisible();
    await page.unrouteAll();
    await mockLocalServer(page, 'Second time lucky');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('Second time lucky')).toBeVisible();
  });

  test('a message about self-harm shows support services', async ({ page }) => {
    await skipOnboarding(page);
    await saveSettings(page, LOCAL_SETTINGS);
    await mockLocalServer(page, 'I am glad you told me.');
    await page.goto('/');
    const box = page.getByRole('textbox', { name: /^Message/ });
    await box.fill('I want to die');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('link', { name: '988 Suicide & Crisis Lifeline' })).toBeVisible();
  });

  test('a saved model that was retired is replaced, with a notice', async ({ page }) => {
    await skipOnboarding(page);
    await saveSettings(page, { provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk-test', credentialMode: 'user' });
    await page.goto('/');
    await expect(page.getByRole('status').filter({ hasText: 'gpt-4o-mini is no longer available' })).toBeVisible();
  });

  test('the active character is centred and nothing overflows sideways', async ({ page }) => {
    await skipOnboarding(page);
    await page.goto('/');
    const card = page.getByRole('group', { name: 'Choose a persona' }).locator('button[aria-pressed="true"].absolute');
    await expect(card).toBeVisible();
    await expect
      .poll(async () => {
        const box = (await card.boundingBox())!;
        return Math.abs(box.x + box.width / 2 - page.viewportSize()!.width / 2);
      })
      .toBeLessThan(12);
    for (const path of ['/', '/assess', '/assess/personality', '/import', '/profile', '/agent', '/support', '/legal/privacy']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });

  test('double-tapping an answer does not skip a question', async ({ page }) => {
    await skipOnboarding(page);
    await page.goto('/assess/personality');
    await page.getByRole('button', { name: /short|quick/i }).first().click();
    await page.getByRole('button', { name: /^(Strongly agree|7)/i }).first().dblclick();
    await expect(page.getByRole('button', { name: 'Question 2', exact: true })).toHaveAttribute('aria-current', 'step');
  });
});
