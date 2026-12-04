import { defineConfig, devices } from '@playwright/test';

// Locally you can point at an installed Chrome: PW_CHROME_PATH=/usr/bin/google-chrome npm run test:e2e
const executablePath = process.env.PW_CHROME_PATH || undefined;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    launchOptions: { executablePath },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'phone-small', use: { ...devices['iPhone SE'], browserName: 'chromium' } },
  ],
  webServer: {
    // Tests run against the production build (the same files that go to Yandex).
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
});
