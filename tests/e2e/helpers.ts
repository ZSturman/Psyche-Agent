import type { Page } from '@playwright/test';

/** Skips the first-visit notice. */
export async function skipOnboarding(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('psyche-agent-onboarding-dismissed-v2', '1');
  });
}

export async function saveSettings(page: Page, config: object) {
  await page.addInitScript((value) => {
    localStorage.setItem('psyche-agent-llm-config', value);
  }, JSON.stringify(config));
}

/** Saves a small profile through the app's own import page. */
export async function seedProfile(page: Page) {
  await skipOnboarding(page);
  await page.goto('/import');
  await page.getByLabel('Type code').fill('INTJ');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await page.getByRole('button', { name: 'Save profile' }).click();
  await page.waitForURL('**/profile');
}

export const LOCAL_SETTINGS = {
  provider: 'customOpenAI',
  model: 'mock',
  apiKey: '',
  baseURL: 'http://localhost:4977/v1',
  credentialMode: 'user',
};

/** Answers as a local model server would, so no request leaves the machine. */
export async function mockLocalServer(page: Page, reply: string, status = 200) {
  await page.route('http://localhost:4977/**', (route) =>
    route.fulfill({
      status,
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'text/event-stream' },
      body: `data: ${JSON.stringify({ choices: [{ delta: { content: reply } }] })}\n\ndata: [DONE]\n\n`,
    })
  );
}
