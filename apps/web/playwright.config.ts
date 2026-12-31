import { defineConfig, devices } from '@playwright/test';
import { API_ENV, API_PORT, API_SERVER_DIR, KIOSK_DIR, KIOSK_PORT, KIOSK_URL, WEB_PORT, WEB_URL } from './e2e/env';

export default defineConfig({
  testDir: './e2e',
  // Pengukur dan verifikasi UIX-01/02: butuh data demo dan UKUR_PASSWORD, dijalankan lewat playwright.ukur.config.ts,
  // playwright.verif.config.ts, dan e2e/uix02-ukur.sh (playwright.uix02.config.ts).
  testIgnore: /(kepadatan|uix01-verifikasi|uix01-regresi|uix02-ukur)\.spec\.ts/,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    locale: 'id-ID',
    // A fake camera for the kiosk's photo of an unlisted penjemput (contexts grant 'camera' themselves).
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  },
  projects: [
    // presensi-hp.spec.ts opens its own 412 px Pixel 7 context, so it does not depend on the project: it runs once, under `hp`.
    // kios-tampilan.spec.ts sets its own screen sizes, so it runs once too, under `laptop`.
    // A project's testIgnore replaces the global one above, so the measuring specs are listed again here.
    { name: 'laptop', use: { ...devices['Desktop Chrome'] }, testIgnore: /(kepadatan|uix01-verifikasi|uix01-regresi|uix02-ukur|presensi-hp)\.spec\.ts/ },
    // A phone, at 500 px: the narrowest width where admin pages open. Under 500 px NarrowScreenGuard (V10, staff-shell.tsx) covers
    // them with "Buka di layar yang lebih lebar", and almost every spec here is driven by the admin of a school it creates.
    // Pixel 7 itself is 412 px; the teacher's phone flow at that width is in presensi-hp.spec.ts (a guru, not an admin).
    { name: 'hp', use: { ...devices['Pixel 7'], viewport: { width: 500, height: 915 } }, testIgnore: /(kepadatan|uix01-verifikasi|uix01-regresi|uix02-ukur|kios-tampilan)\.spec\.ts/ },
  ],
  webServer: [
    {
      // HTTP and worker (outbox consumers parse imports).
      command: 'pnpm exec concurrently -k -n http,worker "tsx src/entrypoints/http.ts" "tsx src/entrypoints/worker.ts"',
      cwd: API_SERVER_DIR,
      env: API_ENV,
      url: `http://localhost:${API_PORT}/api/v1/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: `pnpm exec next dev --port ${WEB_PORT}`,
      env: { API_URL: `http://localhost:${API_PORT}`, NEXT_TELEMETRY_DISABLED: '1' },
      url: WEB_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // The kiosk as it ships: a static export (service worker included) talking to the API cross-origin.
      command: `pnpm -C ${KIOSK_DIR} build && node e2e/static-server.ts ${KIOSK_DIR}/out ${KIOSK_PORT}`,
      env: { NEXT_PUBLIC_API_URL: `http://localhost:${API_PORT}`, NEXT_TELEMETRY_DISABLED: '1' },
      url: KIOSK_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
