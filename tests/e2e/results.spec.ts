/** From the questionnaire to a character of one's own, and deleting it all again. */
import { expect, test, type Page } from '@playwright/test';
import { LOCAL_SETTINGS, saveSettings, seedProfile, skipOnboarding } from './helpers';

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('someone who finishes a questionnaire can read the result and talk to the character', async ({ page }) => {
  test.setTimeout(90_000);
  await skipOnboarding(page);
  await saveSettings(page, { ...LOCAL_SETTINGS, model: 'fake', baseURL: 'http://localhost:4978/v1' });
  await page.goto('/assess/personality');
  await page.getByRole('button', { name: /Short mode/ }).click();
  const counter = page.getByText(/^\d+ \/ \d+$/);
  const total = Number((await counter.innerText()).split('/')[1]);
  for (let n = 1; n <= total; n++) {
    await expect(counter).toHaveText(`${n} / ${total}`);
    await page.getByRole('button', { name: /^7 / }).click();
  }
  await page.getByRole('button', { name: 'Complete Assessment' }).click();
  await page.waitForURL('**/profile');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What your answers say');
  await expect(page.getByText(/They are not a diagnosis or a prediction/)).toBeVisible();
  // Results in words, and before anything about tests nobody took.
  await expect(page.getByText(/Leans|Near the middle/).first()).toBeVisible();
  const top = async (name: string) => (await page.getByRole('heading', { level: 2, name }).boundingBox())!.y;
  expect(await top('16-Type Personality')).toBeLessThan(await top('Not added'));
  await expect(page.getByText('Not provided.')).toHaveCount(0);
  const screens = await page.evaluate(() => document.documentElement.scrollHeight / window.innerHeight);
  expect(screens, 'the page was 12 phone screens long').toBeLessThan(7);

  await page.getByRole('button', { name: 'Chat with your character' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your Persona');
});

test('the results and character pages fit every width once they have something in them', async ({ page }, info) => {
  test.skip(['mobile-chrome', 'iphone', 'ipad'].includes(info.project.name), 'These set their own screen size.');
  await seedProfile(page);
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    for (const path of ['/profile', '/agent']) {
      await page.goto(path);
      await page.getByRole('heading', { level: 1 }).waitFor();
      expect(await overflow(page), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
    for (const mode of ['My opposite', 'Ready-made', 'Custom', 'Like me']) {
      await page.getByRole('button', { name: mode, exact: true }).click();
      await expect(page.getByRole('button', { name: mode, exact: true })).toHaveAttribute('aria-pressed', 'true');
      expect(await overflow(page), `${mode} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test('a reply that names a work or a figure says to check it, and an ordinary one does not', async ({ page }) => {
  await skipOnboarding(page);
  await saveSettings(page, { ...LOCAL_SETTINGS, model: 'fake', baseURL: 'http://localhost:4978/v1' });
  await page.goto('/');
  const say = async (text: string, n: number) => {
    await page.getByRole('textbox', { name: /^Message/ }).fill(text);
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('log')).toContainText(`Reply ${n} from`);
    await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeVisible();
  };
  const reminder = page.getByText('Check them before you rely on them');
  await say('Good morning', 1);
  await expect(reminder).toHaveCount(0);
  await say('Read *Emma* by Jane Austen', 2);
  await expect(reminder).toHaveCount(1);
  await expect(page.getByRole('log').locator('em')).toHaveText('Emma');
});

test('deleting everything leaves nothing in the browser', async ({ page }) => {
  await seedProfile(page);
  page.on('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Clear all my data' }).click();
  await page.waitForURL((url) => url.pathname === '/');
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /profile|session|persona|llm-config|draft/.test(k) && !/onboarding/.test(k)))).toEqual([]);
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'No results yet' })).toBeVisible();
});

test('a short list of filters narrows the characters, and answers belong to their question', async ({ page }) => {
  await skipOnboarding(page);
  await page.goto('/');
  const picker = page.getByRole('group', { name: 'Choose a persona' });
  await expect(picker.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await picker.getByRole('button', { name: /^(Left|Right|Center|Libertarian|Religious|Secular|Working class|Rural|City)$/ }).count()).toBe(9);
  await picker.getByRole('button', { name: 'Rural', exact: true }).click();
  await expect(picker.getByRole('button', { name: /^Select / })).toHaveCount(2);
  await page.goto('/assess/personality');
  await page.getByRole('button', { name: /Short mode/ }).click();
  await expect(page.getByRole('group', { name: /^Question 1 of 25/ }).getByRole('button')).toHaveCount(7);
});
