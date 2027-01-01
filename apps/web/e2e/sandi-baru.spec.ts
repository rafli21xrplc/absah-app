import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { API_ENV, API_SERVER_DIR, DAPODIK_FIXTURES } from './env';
import { acceptInvite, choose, createSchool, generateSessions, markStudents, onboardAdmin, sendReview } from './helpers';

// AKUN-01: a staff member sets a new password from the operator's one-time link.
const SHOTS = process.env.SANDI_SHOT_DIR;
const NEW_PASSWORD = 'sandi-baru-e2e-456';
const DEAD = 'Tautan sudah dipakai atau kedaluwarsa. Minta tautan baru lewat admin sekolah.';
const MAYBE_SAVED = 'Kalau Anda baru saja menyimpan, coba masuk dengan kata sandi baru.';

/** Screenshots at phone and laptop width, and axe in both themes. */
async function check(page: Page, name: string) {
  const size = page.viewportSize()!;
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.waitForTimeout(500); // let colour transitions finish before axe reads them
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => `${v.id} ${v.nodes[0]?.target.join(' ')}`), `${name} ${scheme}`).toEqual([]);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} ${width}`).toBeLessThanOrEqual(0);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${width}-${scheme}.png`, fullPage: true });
    }
  }
  await page.emulateMedia({ colorScheme: null, reducedMotion: null });
  await page.setViewportSize(size);
}

/** The operator's command (absah-api `account:reset-password`); the link is printed to their terminal. */
function operatorLink(schoolId: string, email: string): string {
  const out = execFileSync(
    'pnpm',
    ['-s', 'account:reset-password', '--school', schoolId, '--email', email, '--requester', 'Admin E2E, admin', '--reason', 'Uji e2e', '--apply'],
    { cwd: API_SERVER_DIR, env: { ...process.env, ...API_ENV }, encoding: 'utf8' },
  );
  const link = /\S+\/sandi-baru#\S+/.exec(out)?.[0];
  if (!link) throw new Error('no link printed');
  return link;
}

const save = (page: Page) => page.getByRole('button', { name: 'Simpan kata sandi' });
const field = (page: Page) => page.getByRole('textbox', { name: 'Kata sandi baru' }).or(page.locator('input[name="new-password"]'));

async function signIn(page: Page, email: string, password: string) {
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
}

test('staf membuat kata sandi baru dari tautan; presensi di HP tetap ada dan terkirim sesudah masuk lagi', async ({ page, browser }) => {
  test.slow();
  const { schoolId, inviteUrl, email } = createSchool('SD Sandi Baru E2E', 'sd');
  await onboardAdmin(page, inviteUrl, email);
  await page.goto('/import');
  await page.getByLabel('Berkas Daftar Peserta Didik (.xlsx)').setInputFiles(path.join(DAPODIK_FIXTURES, 'daftar-pd-awal.xlsx'));
  await page.getByRole('button', { name: 'Unggah dan periksa' }).click();
  await page.getByRole('button', { name: 'Terapkan 10 perubahan' }).click({ timeout: 60_000 });
  await expect(page.getByText(/Data siswa sudah masuk ke tahun ajaran/)).toBeVisible();

  const guruEmail = `e2e-guru-${randomUUID()}@test.local`;
  const invited = await page.request.post('/api/v1/school/invitations', {
    headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() },
    data: { name: 'Bu Guru Lupa', email: guruEmail, role: 'guru' },
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guru = await context.newPage();
  const addresses: string[] = [];
  guru.on('request', (r) => addresses.push(r.url()));
  await acceptInvite(guru, ((await invited.json()) as { inviteUrl: string }).inviteUrl, guruEmail);
  await page.goto('/jadwal');
  await choose(page.getByLabel('Wali kelas VII A'), { label: 'Bu Guru Lupa' });
  await expect(page.getByText('Wali kelas VII A: Bu Guru Lupa.')).toBeVisible();
  generateSessions(schoolId);

  // A presensi waits on the phone when the password is reset.
  await guru.goto('/hari-ini');
  await guru.getByRole('link', { name: /VII A/ }).click();
  await expect(guru.getByRole('heading', { name: 'VII A' })).toBeVisible();
  await guru.route('**/api/v1/sessions/*/sync', (route) => route.abort('internetdisconnected'));
  await guru.route('**/api/v1/sessions/*/submit', (route) => route.abort('internetdisconnected'));
  await markStudents(guru, [{ name: 'ADITYA PRATAMA', status: 'Alpa' }]);
  await sendReview(guru);
  await expect(guru.getByRole('heading', { name: 'Presensi VII A tersimpan di HP' })).toBeVisible();

  const link = operatorLink(schoolId, guruEmail);
  const token = link.split('#')[1]!;
  await guru.goto(link);
  await expect(guru.getByRole('heading', { name: 'Buat kata sandi baru' })).toBeVisible();
  await expect.poll(() => guru.url()).not.toContain('#');
  await check(guru, 'formulir');

  await field(guru).fill('pendek');
  await save(guru).click();
  await expect(guru.getByText('Minimal 10 karakter.').last()).toBeVisible();
  await check(guru, 'terlalu-pendek');

  // Offline: said plainly, and the same link still works afterwards.
  await field(guru).fill(NEW_PASSWORD);
  await guru.route('**/api/auth/reset-password', (route) => route.abort('internetdisconnected'));
  await save(guru).click();
  await expect(guru.getByText('Tidak ada sinyal. Sambungkan internet, lalu coba lagi.')).toBeVisible();
  await check(guru, 'offline');
  await guru.unroute('**/api/auth/reset-password');
  await guru.route('**/api/auth/reset-password', (route) => route.fulfill({ status: 500, json: {} }));
  await save(guru).click();
  await expect(guru.getByText('Belum berhasil disimpan. Coba lagi sebentar lagi.')).toBeVisible();
  await guru.unroute('**/api/auth/reset-password');

  // One tap after typing.
  await save(guru).click();
  await expect(guru.getByRole('heading', { name: 'Kata sandi sudah diganti.' })).toBeVisible();
  await check(guru, 'berhasil');

  // The token was only ever in the fragment of the link and the body of the save.
  expect(addresses.filter((a) => a.split('#')[0]!.includes(token))).toEqual([]);
  const stored = await guru.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, history.state]));
  expect(stored).not.toContain(token);

  await guru.getByRole('link', { name: 'Masuk', exact: true }).click();
  await signIn(guru, guruEmail, NEW_PASSWORD);
  // Still on the phone after signing in again. "Kirim sekarang" skips the wait that grew while there was no signal.
  const sendNow = guru.getByRole('button', { name: 'Kirim sekarang' });
  await expect(sendNow).toBeVisible();
  await guru.unroute('**/api/v1/sessions/*/sync');
  await sendNow.click();
  await expect(guru.getByText(/VII A: presensi terkirim\./)).toBeVisible();

  // The same link again: dead, with the hint for a lost success answer.
  await guru.goto(link);
  await field(guru).fill(NEW_PASSWORD);
  await save(guru).click();
  await expect(guru.getByText(DEAD)).toBeVisible();
  await expect(guru.getByText(MAYBE_SAVED)).toBeVisible();
  await check(guru, 'tautan-mati');
  await guru.reload();
  await expect(guru.getByText(DEAD)).toBeVisible();

  // A new link opened in the same tab only changes the fragment, so the page is not loaded again.
  const form = guru.getByRole('heading', { name: 'Buat kata sandi baru' });
  const openInSameTab = async (next: string) => {
    await guru.goto(next);
    await expect(form).toBeVisible();
    await expect.poll(() => guru.url()).not.toContain('#');
    await expect(field(guru)).toHaveValue('');
  };
  const saved = guru.getByRole('heading', { name: 'Kata sandi sudah diganti.' });
  await openInSameTab(operatorLink(schoolId, guruEmail));
  await field(guru).fill(NEW_PASSWORD);
  await save(guru).click();
  await expect(saved).toBeVisible();

  // From the success screen too.
  await openInSameTab(operatorLink(schoolId, guruEmail));

  // The answer for the link before does not close the form of the link that replaced it.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await guru.route('**/api/auth/reset-password', async (route) => {
    await held;
    await route.continue();
  });
  await field(guru).fill(NEW_PASSWORD);
  await save(guru).click();
  await openInSameTab(operatorLink(schoolId, guruEmail));
  const answered = guru.waitForResponse('**/api/auth/reset-password');
  release();
  await answered;
  await guru.unroute('**/api/auth/reset-password');
  await field(guru).fill(NEW_PASSWORD);
  await save(guru).click();
  await expect(saved).toBeVisible();
  await context.close();
});

test('masuk: panduan lupa kata sandi ke admin sekolah, tanpa tautan /lupa', async ({ page }) => {
  await page.goto('/masuk');
  await expect(page.getByText('Lupa kata sandi? Hubungi admin sekolah.')).toBeVisible();
  await expect(page.locator('a[href="/lupa"]')).toHaveCount(0);
  await check(page, 'masuk');
});
