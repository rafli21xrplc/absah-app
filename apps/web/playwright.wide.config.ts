import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * QA UIX-01: sama dengan suite e2e biasa, tetapi laptop 1440x900 (bawaan Desktop Chrome 1280x720 jatuh di rentang 1280-1359 px
 * tempat /izin memakai kartu). Dipakai untuk memisahkan "gagal di 1280" dari "gagal di mana-mana".
 */
export default defineConfig({
  ...base,
  testIgnore: /(kepadatan|uix01-verifikasi|uix02-ukur)\.spec\.ts/,
  projects: [{ name: 'laptop-1440', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
});
