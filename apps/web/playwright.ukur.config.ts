import { defineConfig, devices } from '@playwright/test';
import { API_ENV, API_PORT, API_SERVER_DIR, WEB_PORT, WEB_URL } from './e2e/env';

/**
 * Pengukur kepadatan UIX-01 (e2e/kepadatan.spec.ts), terpisah dari suite e2e biasa karena ia butuh data demo SMK Contoh
 * (absah-api demo-seed.local.ts) dan kata sandi akun demo (UKUR_PASSWORD), bukan sekolah baru per tes.
 *
 *   UKUR_URL kosong : menyalakan API e2e (port 4710) dan web (3710) sendiri; basis data lewat E2E_DATABASE_URL.
 *   UKUR_URL terisi : memakai server yang sudah berjalan (mis. http://localhost:3200); tidak menyalakan apa pun.
 */
const sendiri = !process.env.UKUR_URL;

export default defineConfig({
  testDir: './e2e',
  testMatch: /kepadatan\.spec\.ts/,
  outputDir: 'test-results/ukur-run',
  timeout: 240_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { baseURL: process.env.UKUR_URL ?? WEB_URL, trace: 'off', locale: 'id-ID' },
  projects: [{ name: 'ukur', use: { ...devices['Desktop Chrome'] } }],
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
