import { test, expect } from '@playwright/test';
import { LOCAL_SETTINGS, saveSettings, seedProfile, skipOnboarding } from './helpers';

test.describe('navigation smoke', () => {
  test('home renders the persona experience', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/PsycheAgent|psyche/i);
    await expect(page.getByRole('link', { name: 'PsycheAgent' })).toBeVisible();
  });

  test('top-level routes load without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (message) => {
      // Vercel's analytics scripts exist only on Vercel.
      if (message.type() === 'error' && !`${message.location().url} ${message.text()}`.includes('/_vercel/')) errors.push(message.text());
    });
    // Saved data is what used to make the server and browser render differently.
    await seedProfile(page);

    for (const path of ['/', '/assess', '/assess/personality', '/assess/moral', '/import', '/profile', '/agent', '/chat', '/legal/privacy', '/legal/terms', '/legal/crisis-protocol', '/legal/responsible-use', '/support']) {
      const response = await page.goto(path, { waitUntil: 'load' });
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
      expect(response?.status(), `route ${path}`).toBeLessThan(400);
    }

    expect(errors, 'no uncaught page errors').toEqual([]);
  });

  test('the More menu lists the profile page and closes with Escape', async ({ page }) => {
    await skipOnboarding(page);
    await page.goto('/profile');
    const more = page.getByRole('button', { name: /more/i }).first();
    await more.click();
    const link = page.getByRole('navigation').getByRole('link', { name: /^Profile/ });
    await expect(link).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(link).toBeHidden();
    await expect(more).toBeFocused();
  });

  test('404 route renders the custom not-found page', async ({ page }) => {
    const response = await page.goto('/this-route-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/page not found|404/i).first()).toBeVisible();
  });

  test('legal pages are reachable from the global footer', async ({ page }) => {
    await page.goto('/');
    const footerNav = page.getByRole('navigation', { name: 'Legal' });
    await expect(footerNav.getByRole('link', { name: 'Crisis support' })).toBeVisible();
    await expect(footerNav.getByRole('link', { name: 'Privacy' })).toBeVisible();
    await expect(footerNav.getByRole('link', { name: 'Terms' })).toBeVisible();
    await expect(footerNav.getByRole('link', { name: 'Responsible use' })).toBeVisible();
  });

  test('/.well-known/security.txt is served', async ({ request }) => {
    const res = await request.get('/.well-known/security.txt');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toMatch(/Contact:/i);
  });
});

test('nothing covers the message box or Send, and touch text boxes do not make Safari zoom', async ({ page, isMobile }) => {
  await skipOnboarding(page);
  await saveSettings(page, { ...LOCAL_SETTINGS, model: 'fake', baseURL: 'http://localhost:4978/v1' });
  await page.goto('/');
  const covered = (name: RegExp | string, role: 'button' | 'textbox') =>
    page.getByRole(role, { name, exact: true }).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [0.15, 0.5, 0.85].filter((x) => [0.3, 0.5, 0.7].some((y) => {
        const top = document.elementFromPoint(r.x + r.width * x, r.y + r.height * y);
        return top !== null && !el.contains(top);
      })).length;
    });
  await page.getByRole('textbox', { name: /^Message/ }).fill('Hello');
  for (const layout of ['welcome', 'conversation']) {
    expect(await covered('Send', 'button'), layout).toBe(0);
    expect(await covered(/^Message/, 'textbox'), layout).toBe(0);
    if (layout === 'welcome') {
      if (isMobile) expect(await page.getByRole('textbox', { name: /^Message/ }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
      await page.getByRole('button', { name: 'Send', exact: true }).click();
      await expect(page.getByRole('log')).toContainText('You said: Hello');
      await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeVisible();
      expect(await page.getByRole('link', { name: /Get help now/ }).evaluate((el) => {
        // One box per line of text, because the link can wrap.
        return [...el.getClientRects()].every((r) => el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)));
      }), 'the crisis link can be tapped').toBe(true);
    }
  }
});

test('the feedback button floats only where a mouse is used', async ({ page, isMobile }) => {
  await skipOnboarding(page);
  await page.goto('/support');
  const position = await page.getByRole('button', { name: 'Send feedback' }).evaluate((el) => getComputedStyle(el).position);
  expect(position).toBe(isMobile ? 'static' : 'fixed');
});
