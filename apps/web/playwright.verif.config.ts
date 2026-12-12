import { defineConfig, devices } from '@playwright/test';
import { API_ENV, API_PORT, API_SERVER_DIR, WEB_PORT, WEB_URL } from './e2e/env';

/**
 * Verifikasi UIX-01 (T9, qa): e2e/uix01-verifikasi.spec.ts. Sama seperti playwright.ukur.config.ts: butuh data demo SMK Contoh
 * (basis data lokal sekali pakai) dan kata sandi akun demo (UKUR_PASSWORD). UKUR_URL terisi = pakai server yang sudah berjalan.
 */
const sendiri = !process.env.UKUR_URL;

export default defineConfig({
  testDir: './e2e',
  testMatch: /uix01-(verifikasi|regresi)\.spec\.ts/,
  outputDir: 'test-results/verif-run',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { baseURL: process.env.UKUR_URL ?? WEB_URL, trace: 'off', locale: 'id-ID' },
  projects: [{ name: 'verif', use: { ...devices['Desktop Chrome'] } }],
  webServer: sendiri
    ? [
        {
          command: 'pnpm exec concurrently -k -n http,worker "tsx src/entrypoints/http.ts" "tsx src/entrypoints/worker.ts"',
          cwd: API_SERVER_DIR,
          env: API_ENV,
          url: `http://localhost:${API_PORT}/api/v1/health`,
          reuseExistingServer: true,
          timeout: 60_000,
        },
        {
          command: `pnpm exec next dev --port ${WEB_PORT}`,
          env: { API_URL: `http://localhost:${API_PORT}`, NEXT_TELEMETRY_DISABLED: '1' },
          url: WEB_URL,
          reuseExistingServer: true,
          timeout: 120_000,
        },
      ]
    : [],
});
