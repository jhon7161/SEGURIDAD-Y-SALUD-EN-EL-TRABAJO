import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:5173';
const apiURL = (process.env.E2E_API_URL ?? 'http://localhost:3000').replace(
  /\/+$/,
  '',
);
const isLocalTarget =
  !process.env.PLAYWRIGHT_BASE_URL ||
  /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(baseURL);
const skipWebServer = process.env.PLAYWRIGHT_SKIP_WEBSERVER === '1';

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 12_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL,
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1440, height: 1000 },
  },
  // En local reutiliza los servidores ya levantados. En CI arranca el build de
  // producción del frontend y el API compilado. Para apuntar a staging usa
  // PLAYWRIGHT_BASE_URL y PLAYWRIGHT_SKIP_WEBSERVER=1.
  webServer:
    isLocalTarget && !skipWebServer
      ? [
          {
            command: 'npm run preview -- --port 5173 --strictPort',
            url: baseURL,
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
          },
          {
            command: 'npm start',
            cwd: '../backend',
            url: `${apiURL}/health`,
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
            // La suite E2E supera el límite de 100 req/min del API local.
            env: { RATE_LIMIT_MAX: process.env.RATE_LIMIT_MAX ?? '1000' },
          },
        ]
      : undefined,
  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
    {
      name: 'chromium',
      dependencies: ['setup'],
      testIgnore: /auth\.setup\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
        storageState: 'e2e/.auth/state.json',
      },
    },
  ],
});
