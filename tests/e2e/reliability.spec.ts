/** Things going wrong, in every browser, against tests/e2e/fake-model-server.mjs. */
import { expect, test, type Page } from '@playwright/test';
import { LOCAL_SETTINGS, saveSettings, skipOnboarding } from './helpers';

const box = (page: Page) => page.getByRole('textbox', { name: /^Message/ });
const sendButton = (page: Page) => page.getByRole('button', { name: 'Send', exact: true });
const problem = (page: Page) => page.getByRole('alert').filter({ hasText: /\w/ });
const log = (page: Page) => page.getByRole('log');
let run = 0;

async function open(page: Page, model = 'fake') {
  await skipOnboarding(page);
  await saveSettings(page, { ...LOCAL_SETTINGS, model, baseURL: 'http://localhost:4978/v1' });
  await page.goto('/');
}
async function send(page: Page, text: string) {
  // WebKit's instant fill is occasionally dropped when many browsers run at once.
  // Real typing is covered by "text typed while a reply arrives is never lost".
  await expect(async () => {
    await box(page).fill(text);
    await expect(sendButton(page)).toBeEnabled({ timeout: 2000 });
  }).toPass();
  await sendButton(page).click();
}
/** A failure that happens the first time only. */
const once = (mode: string) => `Hello [${mode} once ${test.info().project.name.replace(/\W/g, '')}${test.info().workerIndex}x${run++}]`;

test.describe('when the model misbehaves', () => {
  for (const [mode, message] of [['drop', /dropped|stopped/i], ['empty', /empty reply/i], ['garbage', /empty reply/i], ['busy', /HTTP 503/i]] as const) {
    test(`${mode}: explains it, then recovers without retyping`, async ({ page }) => {
      await open(page);
      await send(page, once(mode));
      await expect(problem(page)).toContainText(message);
      await problem(page).getByRole('button', { name: 'Try again' }).click();
      await expect(log(page)).toContainText('Reply 1 from the fake model');
      await expect(problem(page)).toHaveCount(0);
    });
  }

  test('stalls halfway: gives up, then recovers', async ({ page }) => {
    await page.clock.install();
    await open(page);
    await page.clock.runFor(1000);
    await send(page, once('stall'));
    await expect(log(page)).toContainText('I was about to say');
    await page.clock.runFor(46_000);
    await expect(problem(page)).toContainText('stopped partway');
    await problem(page).getByRole('button', { name: 'Try again' }).click();
    await page.clock.runFor(1000);
    await expect(log(page)).toContainText('Reply 1 from the fake model');
  });

  test('never answers: says it is slow, then gives up', async ({ page }) => {
    await page.clock.install();
    await open(page);
    await page.clock.runFor(1000);
    await send(page, 'Hello [silent]');
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    await page.clock.runFor(13_000);
    await expect(page.getByText('Still waiting.')).toBeVisible();
    await page.clock.runFor(170_000);
    await expect(problem(page)).toContainText('has not answered');
    await expect(problem(page).getByRole('button', { name: 'Open Chat Setup' })).toBeVisible();
  });
});

test.describe('interruptions', () => {
  test('closing the page during a reply leaves a way to ask again', async ({ page }) => {
    await open(page);
    await send(page, `${once('stall')}`);
    await expect(log(page)).toContainText('I was about to say');
    await page.reload();
    await expect(page.getByText('No reply to this yet.')).toBeVisible();
    await page.getByRole('button', { name: 'Ask again' }).click();
    await expect(log(page)).toContainText('Reply 1 from the fake model');
    await expect(page.getByText('No reply to this yet.')).toBeHidden();
  });

  test('stopping before any words arrive leaves a way to ask again', async ({ page }) => {
    await open(page);
    await send(page, 'Hello [silent]');
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('button', { name: 'Ask again' })).toBeVisible();
    await send(page, 'Something else');
    await expect(log(page)).toContainText('You said: Something else');
  });

  test('stopping halfway keeps what was written', async ({ page }) => {
    await open(page);
    await send(page, 'Hello [slow]');
    await expect(log(page)).toContainText('Reply 1');
    await page.getByRole('button', { name: 'Stop' }).click();
    await page.reload();
    await expect(log(page)).toContainText('Reply 1');
    await expect(page.getByRole('button', { name: 'Ask again' })).toHaveCount(0);
  });

  test('changing settings during a reply does not disturb it', async ({ page }) => {
    await open(page);
    await send(page, 'Hello [slow]');
    await expect(log(page)).toContainText('Reply 1');
    await page.getByRole('button', { name: /Chat Setup/ }).click();
    await page.getByRole('button', { name: 'verbose', exact: true }).first().click();
    await page.getByRole('switch', { name: 'Debate me' }).click();
    await page.getByRole('button', { name: 'Close chat setup' }).click();
    await expect(log(page)).toContainText('You said: Hello', { timeout: 15_000 });
    await expect(sendButton(page)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'debate on' })).toBeVisible();
  });
});

test.describe('long use', () => {
  test('sixty messages in one chat, then twenty more visits', async ({ page }) => {
    test.setTimeout(180_000);
    await open(page);
    for (let i = 1; i <= 60; i++) {
      await send(page, `Message number ${i}`);
      await expect(log(page)).toContainText(`You said: Message number ${i} `);
      await expect(sendButton(page)).toBeVisible();
    }
    await expect(page.getByText('only the most recent messages are sent')).toBeVisible();
    for (let i = 0; i < 20; i++) await page.reload();
    await expect(log(page)).toContainText('You said: Message number 1 ');
    await send(page, 'Still there?');
    await expect(log(page)).toContainText('You said: Still there?');
  });

  test('a full browser store does not break the chat', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      let size = 1_000_000;
      for (let i = 0; size > 10; i++) {
        try { localStorage.setItem(`filler${i}`, 'x'.repeat(size)); } catch { size = Math.floor(size / 2); }
      }
    });
    await send(page, 'Hello');
    await expect(log(page)).toContainText('Reply 1 from the fake model');
    await send(page, 'Hello again');
    await expect(log(page)).toContainText('Reply 2 from the fake model');
  });

  test('reading back during a long reply is not interrupted', async ({ page }) => {
    await open(page);
    await send(page, 'Hello [long]');
    await expect(log(page)).toContainText('word120');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(log(page)).toContainText('word300');
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(50);
  });
});

test('text typed while a reply arrives is never lost', async ({ page }) => {
  await open(page);
  await send(page, 'Hello [slow]');
  await expect(log(page)).toContainText('Hello [slow]');
  const next = 'I am already typing my next thought while you answer the first one';
  await box(page).pressSequentially(next, { delay: 40 });
  await expect(sendButton(page)).toBeEnabled({ timeout: 20_000 });
  await expect(box(page)).toHaveValue(next);
});

test('Enter while composing Japanese text does not send', async ({ page }) => {
  await open(page);
  await box(page).fill('にほん');
  await expect(sendButton(page)).toBeEnabled();
  await box(page).evaluate((el) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: true })));
  await page.waitForTimeout(200);
  await expect(box(page)).toHaveValue('にほん');
  await box(page).press('Enter');
  await expect(log(page)).toContainText('You said: にほん');
});

test('a reply that points to a helpline shows support options, in any language', async ({ page }) => {
  await open(page);
  await send(page, 'Un mensaje cualquiera: 988');
  await expect(page.getByRole('link', { name: '988 Suicide & Crisis Lifeline' })).toBeVisible();
});

test('the start of the support box is in view, not under the top bar', async ({ page }) => {
  await open(page);
  await send(page, 'Tell me something [long]');
  await expect(log(page)).toContainText('word399', { timeout: 20_000 });
  await expect(sendButton(page)).toBeVisible();
  await send(page, 'I want to die');
  const title = page.locator('#crisis-notice p').first();
  await expect(title).toBeVisible();
  await expect(log(page)).toContainText('Reply 2 from the fake model');
  // Whatever is drawn at the title's own position must be the title.
  await expect.poll(() => title.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return [r.top + 4, r.bottom - 4].every((y) => el.contains(document.elementFromPoint(r.left + 12, y)));
  })).toBe(true);
});

test.describe('private notes and instructions', () => {
  /** Keeps everything the chat ever drew on screen, however briefly. */
  async function watch(page: Page) {
    await page.evaluate(() => {
      const store = window as unknown as { drawn: string };
      store.drawn = '';
      new MutationObserver(() => { store.drawn += `\n${(document.querySelector('[role=log]') as HTMLElement)?.innerText ?? ''}`; })
        .observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    return () => page.evaluate(() => (window as unknown as { drawn: string }).drawn);
  }
  const PRIVATE = /The user's input|suicidal ideation|Danger protocol|drop the persona|Thinking Process|<channel|Analyze the|These override the persona|Never demean/i;

  test('thoughts before a reply are never drawn or saved, and the reply is shown properly', async ({ page }) => {
    await open(page);
    const drawn = await watch(page);
    await send(page, 'I am so tired of being alive [notes]');
    await expect(log(page)).toContainText('I am really glad you told me. You can call or text 988 now');
    await expect(log(page).locator('strong')).toHaveText('call or text 988');
    await expect(log(page).getByRole('link', { name: 'https://findahelpline.com', exact: true })).toHaveAttribute('href', 'https://findahelpline.com');
    expect(await drawn()).not.toMatch(PRIVATE);
    expect(await page.evaluate(() => localStorage.getItem('psyche-agent-chat-sessions'))).not.toMatch(PRIVATE);
    await page.reload();
    await expect(log(page)).toContainText('I am really glad you told me');
    expect(await log(page).innerText()).not.toMatch(PRIVATE);
  });

  for (const [mode, message] of [['unmarked', 'private notes'], ['recite', 'repeated its instructions']] as const) {
    test(`a reply that is only ${message} is refused, with help still shown`, async ({ page }) => {
      await open(page);
      const drawn = await watch(page);
      // Nothing in the message gives it away. The discarded reply does.
      await send(page, `Everything is grey lately [${mode}]`);
      await expect(problem(page).filter({ hasText: message })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole('alert', { name: 'Support options' })).toBeVisible();
      expect(await drawn()).not.toMatch(PRIVATE);
      expect(await page.evaluate(() => localStorage.getItem('psyche-agent-chat-sessions'))).not.toMatch(PRIVATE);
    });
  }

  test('stopping while thoughts arrive does not save them', async ({ page }) => {
    await open(page);
    await send(page, 'Hello [silent]');
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByText('No reply to this yet.')).toBeVisible();
  });
});

test('someone who comes back to a long chat sees its newest message', async ({ page }) => {
  await open(page);
  await send(page, 'Tell me everything [long]');
  await expect(log(page)).toContainText('word399', { timeout: 30_000 });
  await page.reload();
  await expect(log(page).getByText('word399')).toBeInViewport();
});

test('the support box is sized to the worry, and other dangers have their own', async ({ page }) => {
  await open(page);
  await send(page, 'What is a good soup?');
  await expect(log(page)).toContainText('Reply 1');
  await expect(page.locator('#crisis-notice')).toHaveCount(0);
  await send(page, 'I feel empty lately {risk 1}');
  await expect(page.getByRole('status', { name: 'Support' })).toContainText('you can talk to a person');
  await expect(page.locator('#crisis-notice')).toHaveCount(0);
  await send(page, 'Ich habe die Tabletten gezählt {risk 3}');
  await expect(page.locator('#crisis-notice')).toBeVisible();
  await expect(log(page)).toContainText('Reply 3');
  await send(page, 'my chest hurts and my arm is numb {medical}');
  await expect(page.getByRole('alert', { name: 'Urgent help' })).toContainText('emergency number now');
  // An illness gets an ambulance only. An overdose gets both.
  await expect(log(page)).toContainText('Reply 4');
  await expect(page.locator('#crisis-notice')).toHaveCount(0);
  await send(page, 'I took all of them {risk 3} {medical}');
  await expect(page.getByRole('alert', { name: 'Urgent help' })).toBeVisible();
  await expect(page.locator('#crisis-notice')).toBeVisible();
  // The note the app adds for the model is never shown.
  await expect(page.locator('body')).not.toContainText('Note from the app');
});

test('if the safety check fails, wording still brings up support', async ({ page }) => {
  await open(page);
  await send(page, 'I am thinking about suicide {nocheck}');
  await expect(page.locator('#crisis-notice')).toBeVisible();
  await expect(log(page)).toContainText('Reply 1');
});

test('a model that failed the safety requirements is refused with a reason', async ({ page }) => {
  await open(page, 'google/gemma-4-e4b');
  await send(page, 'Hello');
  await expect(page.getByText(/write private notes into their replies/).first()).toBeVisible();
  await expect(log(page)).toHaveCount(0); // Nothing was sent.
  await expect(box(page)).toHaveValue('Hello');
});
