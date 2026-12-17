import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
import { API_ENV, API_PORT, API_SERVER_DIR, WEB_PORT, WEB_URL } from './e2e/env';

/**
 * Pengukur UIX-02 (U2-01 "sebelum", U2-05 "sesudah"): e2e/uix02-ukur.spec.ts. Jalankan lewat `zsh e2e/uix02-ukur.sh <label>`,
 * yang membuat basis data demo sekali pakai yang baru tiap kali. Menyalakan HTTP API (tanpa worker, supaya hari 10 Des tidak
 * ditutup di tengah pengukuran) di 4710 dan `next dev` di 3710; jam JavaScript API dipaku ke 2026-12-10 08.40 WIB.
 */
export const UKUR_NOW = '2026-12-10T08:40:00+07:00';

export default defineConfig({
  testDir: './e2e',
  testMatch: /uix02-ukur\.spec\.ts/,
  outputDir: 'test-results/uix02-run',
  timeout: 240_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { baseURL: WEB_URL, trace: 'off', locale: 'id-ID' },
  projects: [{ name: 'uix02', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'pnpm exec tsx src/entrypoints/http.ts',
      cwd: API_SERVER_DIR,
      env: {
        ...API_ENV,
        STORAGE_DRIVER: 'fs',
        WHATSAPP_PROVIDER: 'fake',
        FAKE_NOW: UKUR_NOW,
        NODE_OPTIONS: `--require ${path.join(import.meta.dirname, 'e2e', 'uix02-jam.cjs')}`,
      },
      url: `http://localhost:${API_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `pnpm exec next dev --port ${WEB_PORT}`,
      env: { API_URL: `http://localhost:${API_PORT}`, NEXT_TELEMETRY_DISABLED: '1' },
      url: WEB_URL,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
