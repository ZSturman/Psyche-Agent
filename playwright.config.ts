import { defineConfig, devices } from '@playwright/test';

/** Points at a browser that is already installed, instead of downloading Playwright's own. */
const installed = (name: string) => (process.env[name] ? { launchOptions: { executablePath: process.env[name] } } : {});

const PORT = process.env.PLAYWRIGHT_PORT ? Number(process.env.PLAYWRIGHT_PORT) : 3100;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...installed('CHROME_BIN') } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'], ...installed('CHROME_BIN') } },
    // Not run by CI, which installs Chromium only: npm run test:browsers
    { name: 'firefox', use: { ...devices['Desktop Firefox'], ...installed('FIREFOX_BIN') } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], ...installed('WEBKIT_BIN') } },
    { name: 'iphone', use: { ...devices['iPhone 15'], ...installed('WEBKIT_BIN') } },
    { name: 'ipad', use: { ...devices['iPad (gen 7)'], ...installed('WEBKIT_BIN') } },
  ],
  webServer: [{
    // Only this computer can open it. By default Next.js listens on the whole network.
    command: `PORT=${PORT} npm run start -- -H localhost`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      // Force chat into a known offline state for E2E so route handlers can mock it.
      CHAT_DISABLED: '0',
      ALLOWED_ORIGINS: `http://localhost:${PORT}`,
    },
  }, {
    command: 'node tests/e2e/fake-model-server.mjs',
    url: 'http://127.0.0.1:4978/v1/models',
    reuseExistingServer: !process.env.CI,
  }],
});
