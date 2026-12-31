import { expect, test, devices } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { DAPODIK_FIXTURES } from './env';
import { acceptInvite, choose, createSchool, expectOneYellow, fillSession, generateSessions, onboardAdmin } from './helpers';

// The teacher's phone at its real width. Admin pages are covered under 500 px (NarrowScreenGuard, V10), so the `hp` project runs at
// 500 px and every admin-driven spec there never sees a 412 px screen. This is where it is seen: a wali kelas (not an admin)
// on a Pixel 7 (412 px) opens Hari ini, fills the daily session of her class and sends it.
test('HP 412 px: wali kelas mengisi presensi dari Hari ini tanpa geser mendatar dan tanpa penutup layar sempit', async ({ page, browser }) => {
  const { schoolId, inviteUrl, email } = createSchool('SD Negeri Presensi HP E2E', 'sd');
  await onboardAdmin(page, inviteUrl, email);
  await page.goto('/import');
  await page.getByLabel('Berkas Daftar Peserta Didik (.xlsx)').setInputFiles(path.join(DAPODIK_FIXTURES, 'daftar-pd-awal.xlsx'));
  await page.getByRole('button', { name: 'Unggah dan periksa' }).click();
  await page.getByRole('button', { name: 'Terapkan 10 perubahan' }).click({ timeout: 60_000 });
  await expect(page.getByText(/Data siswa sudah masuk ke tahun ajaran/)).toBeVisible();

  const waliEmail = `e2e-wali-${randomUUID()}@test.local`;
  const invited = await page.request.post('/api/v1/school/invitations', {
    headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() },
    data: { name: 'Bu Wali HP', email: waliEmail, role: 'wali_kelas' },
  });
  expect(invited.ok()).toBe(true);

  // A new context: a Pixel 7 at its own 412 px, whatever the project's phone width is. She accepts the invitation first: the
  // admin can only name a wali kelas who has joined (the Jadwal list holds accepted staff).
  const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'id-ID' });
  const wali = await context.newPage();
  await acceptInvite(wali, ((await invited.json()) as { inviteUrl: string }).inviteUrl, waliEmail);
  expect(wali.viewportSize()?.width).toBe(412);

  await page.goto('/jadwal');
  await choose(page.getByLabel('Wali kelas VII A'), { label: 'Bu Wali HP' });
  await expect(page.getByText('Wali kelas VII A: Bu Wali HP.')).toBeVisible();
  generateSessions(schoolId);

  // V4-F2 B3: the narrowest phone still says the whole status on the home card.
  await wali.setViewportSize({ width: 320, height: 700 });
  await wali.goto('/');
  const chip = wali.getByText('Belum diisi', { exact: true });
  await expect(chip).toBeVisible();
  expect(await chip.evaluate((el) => el.scrollWidth <= el.clientWidth), 'chip "Belum diisi" tidak terpotong').toBe(true);
  await wali.setViewportSize({ width: 412, height: 839 });

  await wali.goto('/hari-ini');
  const card = wali.getByRole('link', { name: /VII A/ });
  await expect(card).toHaveText('Isi presensi');
  await expectOneYellow(wali, '/hari-ini');
  // A teacher is not sent away: no "Buka di layar yang lebih lebar" cover (that is for admins).
  await expect(wali.getByRole('alertdialog')).toHaveCount(0);
  const noSideScroll = () => wali.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(await noSideScroll()).toBe(true);

  const started = Date.now();
  await card.click();
  await expect(wali.getByRole('heading', { name: 'VII A' })).toBeVisible();
  expect(await noSideScroll()).toBe(true);
  await fillSession(wali, [{ name: 'ADITYA PRATAMA', status: 'Alpa' }]);
  await expect(wali.getByText(/Hadir 3 · Telat 0 · Izin 0 · Sakit 0 · Alpa 1\./)).toBeVisible();
  expect(await noSideScroll()).toBe(true);
  // The pilot's target is a session in 30 seconds; this is a record of the run, not a gate (a dev server on a shared runner).
  test.info().annotations.push({ type: 'isi-sesi-detik', description: String(Math.round((Date.now() - started) / 1000)) });

  await wali.getByRole('link', { name: 'Kembali ke Hari ini' }).click();
  await expect(wali.getByRole('link', { name: /VII A/ })).toContainText('Terkirim');
  await context.close();
});
