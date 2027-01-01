import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { DAPODIK_FIXTURES } from './env';
import { acceptInvite, choose, createSchool, generateSessions, markStudents, onboardAdmin, sendReview } from './helpers';

// ADR 0006: a secret is answered once; and a refused offline presensi never claims it was not recorded.
const SHOTS = process.env.SEKALI_SHOT_DIR;
const ONCE = 'Permintaan ini sudah diproses, tetapi rahasianya hanya tampil sekali.';

/** Screenshots at the given widths, and axe in both themes. */
async function check(page: Page, name: string, widths: number[]) {
  const size = page.viewportSize()!;
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.waitForTimeout(500); // the colours of a button change with a transition
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => `${v.id} ${v.nodes[0]?.target.join(' ')}`), `${name} ${scheme}`).toEqual([]);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} ${width}`).toBeLessThanOrEqual(0);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${width}-${scheme}.png`, fullPage: true });
    }
  }
  await page.emulateMedia({ colorScheme: null, reducedMotion: null });
  await page.setViewportSize(size);
}

/** The server does the work, the answer never arrives: the first POST only. */
async function loseFirstReply(page: Page, url: string) {
  let lost = false;
  await page.route(url, async (route) => {
    if (route.request().method() !== 'POST' || lost) return route.fallback();
    lost = true;
    await route.fetch();
    await route.abort('connectionreset');
  });
}

const enable = async (page: Page, schoolId: string, values: Record<string, boolean>) => {
  const res = await page.request.put('/api/v1/school/capabilities', { headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() }, data: { values } });
  expect(res.ok()).toBe(true);
};

test('kunci API, webhook, undangan, kode sambung: rahasia yang sudah tampil diganti dengan yang baru', async ({ page }) => {
  test.slow();
  const { schoolId, inviteUrl, email } = createSchool('SMA Sekali Tampil E2E', 'sma');
  await onboardAdmin(page, inviteUrl, email);
  await enable(page, schoolId, { 'platform.openApi': true, 'gate.enabled': true });

  await page.goto('/integrasi');
  await loseFirstReply(page, '**/api/v1/integrations/api-keys');
  await page.getByLabel('Nama kunci').fill('Dasbor Dinas');
  await page.getByRole('button', { name: 'Buat kunci' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Tidak terkirim' })).toBeVisible();
  await page.getByRole('button', { name: 'Buat kunci' }).click();
  await expect(page.getByText(ONCE)).toBeVisible();
  // The list was read again, so the orphan key can be seen and revoked.
  await expect(page.getByRole('button', { name: 'Cabut kunci Dasbor Dinas' })).toHaveCount(1);
  await check(page, 'kunci', [500, 1440]);
  await page.getByRole('button', { name: 'Buat yang baru' }).click();
  await expect(page.getByText('Kunci "Dasbor Dinas" dibuat')).toBeVisible();
  await expect(page.getByText(ONCE)).toHaveCount(0);

  await page.reload();
  await loseFirstReply(page, '**/api/v1/integrations/webhooks');
  await page.getByLabel('Alamat penerima').fill('https://hooks.e2e.example/absah');
  await page.getByRole('button', { name: 'Tambah webhook' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Tidak terkirim' })).toBeVisible();
  await page.getByRole('button', { name: 'Tambah webhook' }).click();
  await expect(page.getByText(ONCE)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hapus https://hooks.e2e.example' })).toHaveCount(1);
  await check(page, 'webhook', [500, 1440]);
  await page.getByRole('button', { name: 'Buat yang baru' }).click();
  await expect(page.getByText('Rahasia penandatangan')).toBeVisible();

  await page.goto('/staf');
  await loseFirstReply(page, '**/api/v1/school/invitations');
  await page.getByRole('button', { name: 'Undang staf' }).click();
  const drawer = page.getByRole('dialog', { name: 'Undang staf' });
  await drawer.getByLabel('Nama').fill('Bu Guru Sekali');
  await drawer.getByRole('textbox', { name: 'Email' }).fill(`e2e-sekali-${randomUUID()}@test.local`);
  await drawer.getByRole('button', { name: 'Buat undangan' }).click();
  await expect(drawer.getByText(/tersimpan\. Coba lagi\./)).toBeVisible();
  await drawer.getByRole('button', { name: 'Buat undangan' }).click();
  await expect(drawer.getByText(ONCE)).toBeVisible();
  await check(page, 'undangan', [500, 1440]);
  await drawer.getByRole('button', { name: 'Buat yang baru' }).click();
  await expect(drawer.getByLabel('Tautan undangan')).toHaveValue(/^https?:\/\//);
  await drawer.getByRole('button', { name: 'Selesai' }).click();
  await expect(page.getByRole('row', { name: /Bu Guru Sekali/ })).toContainText('Undangan terkirim');

  // Each tap on the pairing button is already a new key, so only the answer itself can be shown here.
  await page.goto('/gerbang/kios');
  await page.route('**/api/v1/gate/kiosks/pairings', (route) =>
    route.fulfill({ status: 409, json: { code: 'CONFLICT', message: 'x', requestId: randomUUID(), details: { reason: 'shown_once' } } }),
  );
  await page.getByRole('button', { name: 'Buat kode sambung' }).click();
  await expect(page.getByText(ONCE)).toBeVisible();
  await check(page, 'kios', [500, 1440]);
  await page.unroute('**/api/v1/gate/kiosks/pairings');
  await page.getByRole('button', { name: 'Buat yang baru' }).click();
  await expect(page.getByAltText('QR kode sambung alat scan')).toBeVisible();
  await expect(page.getByText(ONCE)).toHaveCount(0);
});

test('presensi luring yang ditolak sesudah wali kelas berganti: tidak mengaku belum tercatat, antrean tetap ada', async ({ page, browser }) => {
  test.slow();
  const { schoolId, inviteUrl, email } = createSchool('SD Ganti Guru E2E', 'sd');
  await onboardAdmin(page, inviteUrl, email);
  await page.goto('/import');
  await page.getByLabel('Berkas Daftar Peserta Didik (.xlsx)').setInputFiles(path.join(DAPODIK_FIXTURES, 'daftar-pd-awal.xlsx'));
  await page.getByRole('button', { name: 'Unggah dan periksa' }).click();
  await page.getByRole('button', { name: 'Terapkan 10 perubahan' }).click({ timeout: 60_000 });
  await expect(page.getByText(/Data siswa sudah masuk ke tahun ajaran/)).toBeVisible();

  const guruEmail = `e2e-guru-${randomUUID()}@test.local`;
  const invited = await page.request.post('/api/v1/school/invitations', {
    headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() },
    data: { name: 'Bu Guru Lama', email: guruEmail, role: 'guru' },
  });
  const guru = await (await browser.newContext()).newPage();
  await acceptInvite(guru, ((await invited.json()) as { inviteUrl: string }).inviteUrl, guruEmail);

  // The sessions are made while the admin is wali, so the guru's only right is being wali afterwards.
  await page.goto('/jadwal');
  await choose(page.getByLabel('Wali kelas VII A'), { label: 'Admin E2E' });
  await expect(page.getByText('Wali kelas VII A: Admin E2E.')).toBeVisible();
  generateSessions(schoolId);
  await choose(page.getByLabel('Wali kelas VII A'), { label: 'Bu Guru Lama' });
  await expect(page.getByText('Wali kelas VII A: Bu Guru Lama.')).toBeVisible();

  await guru.goto('/hari-ini');
  await guru.getByRole('link', { name: /VII A/ }).click();
  await expect(guru.getByRole('heading', { name: 'VII A' })).toBeVisible();
  await guru.route('**/api/v1/sessions/*/sync', (route) => route.abort('internetdisconnected'));
  await guru.route('**/api/v1/sessions/*/submit', (route) => route.abort('internetdisconnected'));
  await markStudents(guru, [{ name: 'ADITYA PRATAMA', status: 'Alpa' }]);
  await sendReview(guru);
  await expect(guru.getByRole('heading', { name: 'Presensi VII A tersimpan di HP' })).toBeVisible();

  await choose(page.getByLabel('Wali kelas VII A'), { label: 'Admin E2E' });
  await expect(page.getByText('Wali kelas VII A: Admin E2E.')).toBeVisible();

  await guru.unroute('**/api/v1/sessions/*/sync');
  await guru.getByRole('button', { name: 'Kirim sekarang' }).click();
  const notice = guru.getByRole('complementary', { name: 'Menunggu dikirim' });
  await expect(notice).toContainText('tidak bisa dikirim dari akun ini, misalnya karena guru sesi ini sudah berubah. Periksa ke wali kelas apakah sudah tercatat.');
  await expect(notice).not.toContainText('belum terkirim');
  await expect(guru.getByRole('heading', { name: 'Presensi VII A tersimpan di HP' })).toBeVisible();
  await expect(guru.getByRole('heading', { name: 'Presensi VII A terkirim' })).toHaveCount(0);
  await expect(notice.getByRole('button', { name: 'Coba lagi' })).toBeVisible();
  await check(guru, 'luring', [390, 1440]);
});
