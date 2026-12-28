import { test, expect } from '@playwright/test';
import { seedProfile, skipOnboarding } from './helpers';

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

    for (const path of ['/', '/assess', '/assess/personality', '/assess/moral', '/import', '/profile', '/agent', '/chat', '/legal/privacy', '/legal/terms', '/legal/responsible-use', '/support']) {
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
