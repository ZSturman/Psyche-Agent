import { test, expect } from '@playwright/test';

// Visual regression snapshots are pinned to Linux because font rendering
// differs across operating systems. Run on Linux locally or rely on CI to
// validate. Local snapshots are kept under tests/e2e/visual.spec.ts-snapshots.
test.skip(process.platform !== 'linux', 'Visual regression runs on Linux only.');

test.describe('visual regression', () => {
  test('home page', async ({ page }) => {
    await page.goto('/');
    // Wait for client hydration of dynamic ChatExperience.
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('home.png', { maxDiffPixelRatio: 0.02, fullPage: false });
  });

  test('profile page', async ({ page }) => {
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('profile.png', { maxDiffPixelRatio: 0.02, fullPage: false });
  });

  test('assess landing', async ({ page }) => {
    await page.goto('/assess');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot('assess.png', { maxDiffPixelRatio: 0.02, fullPage: false });
  });
});
