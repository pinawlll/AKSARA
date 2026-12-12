import { defineConfig, devices } from '@playwright/test';
import { config as loadDotenv } from 'dotenv';
import { fileURLToPath } from 'node:url';

// `.env` ada di root dan tidak pernah di-commit. Nilai DB test dipakai untuk
// menjalankan API E2E tanpa menyentuh database development.
loadDotenv({ path: fileURLToPath(new URL('./.env', import.meta.url)), quiet: true });

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} tidak tersedia; lengkapi .env sebelum menjalankan E2E.`);
  }
  return value;
}

const API_PORT = 3100;
const WEB_PORT = 5174;

/**
 * API E2E berjalan dengan NODE_ENV=test dan DATABASE_URL diarahkan ke database
 * test, sehingga data development tidak pernah tersentuh.
 */
const apiEnv: Record<string, string> = {
  NODE_ENV: 'test',
  PORT: String(API_PORT),
  DATABASE_URL: requireEnv('TEST_DATABASE_URL'),
  DATABASE_URL_MIGRATION: requireEnv('TEST_DATABASE_URL_MIGRATION'),
  TEST_DATABASE_URL: requireEnv('TEST_DATABASE_URL'),
  TEST_DATABASE_URL_MIGRATION: requireEnv('TEST_DATABASE_URL_MIGRATION'),
};

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  globalSetup: './e2e/global-setup.ts',
  webServer: [
    {
      command: 'npm run dev --workspace server',
      url: `http://127.0.0.1:${API_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: apiEnv,
    },
    {
      command: `npm run dev --workspace client -- --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { VITE_API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}` },
    },
  ],
});
