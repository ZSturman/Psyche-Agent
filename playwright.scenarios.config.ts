import { defineConfig, devices } from '@playwright/test';

/**
 * Acts as invented people using the running app with a real local model.
 * Start the app first: `npm run local -- start`. Then: `npm run scenarios`.
 */
export default defineConfig({
  testDir: './tests/scenarios',
  workers: 1, // One conversation at a time, so other apps can still use the model.
  timeout: 600_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  outputDir: 'build/scenarios/playwright',
  use: {
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
    screenshot: 'only-on-failure',
    ...devices['Desktop Chrome'],
    baseURL: process.env.SCENARIO_URL || 'http://localhost:4300',
    launchOptions: process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {},
  },
});
