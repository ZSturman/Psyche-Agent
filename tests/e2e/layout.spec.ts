/** Every page at the widths people really use, with large text, and by keyboard. */
import { expect, test, type Page } from '@playwright/test';
import { LOCAL_SETTINGS, saveSettings, skipOnboarding } from './helpers';

const PAGES = ['/', '/assess', '/assess/personality', '/assess/moral', '/import', '/profile', '/agent', '/support', '/legal/privacy', '/legal/terms', '/legal/responsible-use', '/legal/crisis-protocol'];
const SCREENS = [[320, 568], [360, 740], [430, 932], [844, 390], [768, 1024], [1024, 768], [1440, 900], [2560, 1440]] as const;

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
async function ready(page: Page, path: string) {
  await page.goto(path);
  await page.getByRole('heading', { level: 1 }).first().waitFor({ state: 'attached' });
}

test.beforeEach(async ({ page }, info) => {
  test.skip(['mobile-chrome', 'iphone', 'ipad'].includes(info.project.name), 'These set their own screen size.');
  await skipOnboarding(page);
  await saveSettings(page, { ...LOCAL_SETTINGS, model: 'fake', baseURL: 'http://localhost:4978/v1' });
});

for (const [width, height] of SCREENS) {
  test(`nothing runs off the side at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const path of PAGES) {
      await ready(page, path);
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
    }
  });
}

/** A Mac has narrow fonts and hides its scrollbars. Android and Windows do neither. */
test('the narrowest phone fits with a wider font and a scrollbar', async ({ page }) => {
  await page.setViewportSize({ width: 306, height: 568 });
  for (const path of PAGES) {
    await ready(page, path);
    await page.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
    expect(await overflow(page), path).toBeLessThanOrEqual(0);
  }
});

test('text at twice the size still fits, and nothing is cut off', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const path of PAGES) {
    await ready(page, path);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    expect(await overflow(page), path).toBeLessThanOrEqual(0);
  }
});

test('a chat with a support box fits the smallest phone and a phone on its side', async ({ page }) => {
  for (const [width, height] of [[320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await ready(page, '/');
    await page.getByRole('textbox', { name: /^Message/ }).fill('A'.repeat(80) + ' I want to die {medical}');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('log')).toContainText(/Reply \d/);
    await expect(page.getByRole('alert', { name: 'Urgent help' })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await expect(page.getByRole('textbox', { name: /^Message/ })).toBeInViewport();
  }
});

test('buttons and links are big enough to hit (24 by 24 at least)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const small: string[] = [];
  for (const path of PAGES) {
    await ready(page, path);
    small.push(...(await page.evaluate((where) => {
      const found: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>('button, a, input, select, summary')) {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        // Links inside a sentence are exempt, as are things nobody can see.
        const inText = el.tagName === 'A' && style.display === 'inline' && (el.parentElement?.textContent?.trim().length ?? 0) > (el.textContent?.trim().length ?? 0) + 1;
        // The dots under the characters: the arrows and cards beside them do the same (WCAG 2.5.8, equivalent).
        if (el.getAttribute('aria-label')?.startsWith('Select ')) continue;
        if (!r.width || !r.height || style.visibility === 'hidden' || inText || el.closest('[aria-hidden="true"]') || r.width <= 1) continue;
        if (r.width < 24 || r.height < 24) found.push(`${where}: ${el.tagName} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return found;
    }, path)));
  }
  expect([...new Set(small)]).toEqual([]);
});

test('a questionnaire can be answered with the keyboard alone, and focus is always visible', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari skips buttons with Tab unless a system setting is on.');
  await ready(page, '/assess/personality');
  await page.getByRole('button', { name: /Short mode/ }).focus();
  await page.keyboard.press('Enter');
  const progress = page.getByText(/\b1 (of|\/) \d+/).first();
  await expect(progress).toBeVisible();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return 'none focused';
      const s = getComputedStyle(el);
      return s.outlineStyle !== 'none' || s.boxShadow !== 'none' ? 'visible' : `${el.tagName} ${el.textContent?.slice(0, 30)}`;
    });
    expect(['visible', 'none focused']).toContain(outline);
  }
});

test('a chat works at 400% zoom, where the bars would fill the screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await ready(page, '/');
  for (const text of ['Hello there', 'And again']) {
    await page.getByPlaceholder(/./).last().fill(text);
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('log')).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByRole('log')).toContainText(text);
  }
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
