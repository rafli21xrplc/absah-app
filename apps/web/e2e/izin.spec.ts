import { expect, test } from '@playwright/test';
import path from 'node:path';
import { DAPODIK_FIXTURES } from './env';
import { choose, createSchool, generateSessions, izinEntry, onboardAdmin } from './helpers';

test('Izin dari wali kelas mengisi sesi; dibatalkan, siswa kembali bisa dipilih', async ({ page }) => {
  const { schoolId, inviteUrl, email } = createSchool('SD Negeri Izin E2E', 'sd');
  await onboardAdmin(page, inviteUrl, email);

  await page.goto('/import');
  await page.getByLabel('Berkas Daftar Peserta Didik (.xlsx)').setInputFiles(path.join(DAPODIK_FIXTURES, 'daftar-pd-awal.xlsx'));
  await page.getByRole('button', { name: 'Unggah dan periksa' }).click();
  await page.getByRole('button', { name: 'Terapkan 10 perubahan' }).click({ timeout: 60_000 });
  await expect(page.getByText(/Data siswa sudah masuk ke tahun ajaran/)).toBeVisible();
  await page.goto('/jadwal');
  await choose(page.getByLabel('Wali kelas VII A'), { label: 'Admin E2E' });
  await expect(page.getByText('Wali kelas VII A: Admin E2E.')).toBeVisible();

  // The wali kelas enters izin after a parent's phone call: approved at once.
  await page.goto('/izin/baru');
  await choose(page.getByLabel('Siswa'), { label: 'ADITYA PRATAMA · VII A' });
  await page.getByLabel('Alasan').fill('Demam, ibu menelepon pagi ini');
  await page.getByRole('button', { name: 'Simpan izin' }).click();
  await expect(page.getByRole('status')).toContainText('ADITYA PRATAMA: Sakit');
  await expect(page.getByRole('status')).toContainText('Disetujui');

  // Sessions created after the approval are filled from it.
  generateSessions(schoolId);
  await page.goto('/hari-ini');
  await page.getByRole('link', { name: /VII A/ }).click();
  await expect(page.getByText('Sakit · Izin disetujui')).toBeVisible();
  await expect(page.getByRole('button', { name: /^ADITYA PRATAMA: / })).toHaveCount(0);
  const sessionUrl = page.url();

  await page.goto('/izin');
  // V4-F2 B4: the search box differs from the white list it stands on, on the phone too.
  const background = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await background('main .kolom-cari'), 'kotak cari terlihat').not.toBe(await background('main'));
  // With forced colours the chosen tab is outlined, not only bolder.
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(page.locator('main [aria-pressed="true"]').first()).toHaveCSS('outline-style', 'solid');
  await page.emulateMedia({ forcedColors: 'none' });

  await page.getByRole('button', { name: 'Semua' }).click();
  const card = izinEntry(page, 'ADITYA PRATAMA');
  await card.getByRole('button', { name: 'Batalkan izin' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Ya, batalkan izin' }).click();
  await expect(card).toContainText('Dibatalkan');

  // The worker processes leave.cancelled; the student is a normal choice again.
  await expect(async () => {
    await page.goto(sessionUrl);
    await expect(page.getByRole('button', { name: /^ADITYA PRATAMA: / })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
});
