import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:5188';
export default defineConfig({
  testDir: './sst-check',
  workers: 1,
  projects: [
    { name: 'escritorio', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'movil', use: { viewport: { width: 390, height: 844 } } },
  ],
  use: {
    baseURL: origin,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5188 --strictPort',
    url: origin + '/sst-check/',
    env: {
      VITE_API_URL: origin + '/api',
      VITE_SUPABASE_URL: 'https://demo.invalid',
      VITE_SUPABASE_ANON_KEY: 'test-only',
    },
  },
});
