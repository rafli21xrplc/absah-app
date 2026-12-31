import { expect, test } from '@playwright/test';
import path from 'node:path';
import { DAPODIK_FIXTURES } from './env';
import { createSchool, onboardAdmin } from './helpers';

test('Unduh data sekolah: admin meminta, pekerja menyelesaikan, berkas ZIP bisa diunduh (PLT-11)', async ({ page, context }) => {
  const { inviteUrl, email } = createSchool('SD Negeri Ekspor E2E', 'sd');
  await onboardAdmin(page, inviteUrl, email);
  await page.goto('/import');
  await page.getByLabel('Berkas Daftar Peserta Didik (.xlsx)').setInputFiles(path.join(DAPODIK_FIXTURES, 'daftar-pd-awal.xlsx'));
  await page.getByRole('button', { name: 'Unggah dan periksa' }).click();
  await page.getByRole('button', { name: 'Terapkan 10 perubahan' }).click({ timeout: 60_000 });
  await expect(page.getByText(/Data siswa sudah masuk ke tahun ajaran/)).toBeVisible();

  // Open it directly: the home page sends an admin of a school still in setup to /setup.
  await page.goto('/ekspor-data');
  await expect(page.getByText('Belum ada unduhan.')).toBeVisible();
  await page.getByRole('button', { name: 'Siapkan berkas' }).click();
  await expect(page.getByText(/Permintaan diterima/)).toBeVisible();
  await expect(page.getByText('Sedang dibuat').first()).toBeVisible();

  // The worker builds it; the page polls by itself.
  await expect(page.getByText('Siap diunduh')).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText(/\d+ tabel/)).toBeVisible();

  // A refused download (complaint data, requester no longer a recipient) is said beside its button, and the list stays.
  const refusal = 'Ekspor ini memuat data pengaduan. Hanya pembuatnya yang masih menjadi penerima yang bisa mengunduh.';
  await page.route('**/api/v1/workspace/exports/*/download', (route) =>
    route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: 'FORBIDDEN', message: refusal, requestId: 'e2e' }) }),
  );
  const row = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: /^Unduh data-sekolah-/ }) });
  await row.getByRole('button', { name: /^Unduh data-sekolah-/ }).click();
  await expect(row.getByRole('alert')).toHaveText(refusal);
  await expect(row).toContainText('Siap diunduh');
  await page.unroute('**/api/v1/workspace/exports/*/download');
  for (const tab of context.pages()) if (tab !== page) await tab.close().catch(() => undefined);

  // "Unduh" opens a tab (a download never navigates it) and the link is what the API answered.
  const answered = page.waitForResponse((r) => r.url().endsWith('/download') && r.request().method() === 'GET');
  await page.getByRole('button', { name: /^Unduh data-sekolah-/ }).click();
  const { url } = (await (await answered).json()) as { url: string };
  for (const tab of context.pages()) if (tab !== page) await tab.close().catch(() => undefined);

  const file = await page.request.get(url);
  expect(file.status()).toBe(200);
  const body = await file.body();
  expect(body.subarray(0, 2).toString('latin1')).toBe('PK'); // a ZIP
  expect(body.includes(Buffer.from('tabel/students.csv'))).toBe(true);
  expect(body.includes(Buffer.from('README.txt'))).toBe(true);

  // A fresh request is allowed once the first one is done.
  await expect(page.getByRole('button', { name: 'Siapkan berkas' })).toBeEnabled();

  // An export made before the security update is refused for good (409 outdated): said at the tapped button, on screen, and the
  // card stops offering it. The one action left is to prepare a new file.
  const outdated = 'Ekspor ini dibuat sebelum pembaruan keamanan dan tidak bisa diunduh lagi. Siapkan berkas baru.';
  await page.route('**/api/v1/workspace/exports/*/download', (route) =>
    route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ code: 'CONFLICT', message: outdated, requestId: 'e2e', details: { reason: 'outdated' } }) }),
  );
  await page.reload();
  const old = page.getByRole('listitem', { name: /^Unduhan / });
  await old.getByRole('button', { name: /^Unduh data-sekolah-/ }).click();
  await expect(old.getByRole('alert')).toHaveText(outdated);
  await expect(old.getByRole('alert')).toBeInViewport();
  await expect(old).not.toContainText('Siap diunduh');
  await expect(old).not.toContainText('Tersedia sampai');
  await expect(old).toContainText('Tidak bisa diunduh');
  await expect(old.getByRole('button', { name: /^Unduh / })).toHaveCount(0);
  for (const tab of context.pages()) if (tab !== page) await tab.close().catch(() => undefined);
  await old.getByRole('button', { name: 'Siapkan berkas baru' }).click();
  await expect(page.getByText(/Permintaan diterima/)).toBeInViewport();
  await expect(page.getByRole('listitem', { name: /^Unduhan / })).toHaveCount(2);
});
