import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { WEB_URL } from './env';
import { acceptInvite, createSchool, onboardAdmin, queueTwoSessions } from './helpers';

// L6: an account at two schools with none chosen yet gets "Pilih sekolah" where the page would be, then the page it asked for.
// Nothing is chosen for them. A kepsek in both schools (no TOTP for that role). With L6_SHOT_DIR set, the picker is saved.

/** The school's admin invites the address as kepsek and gets the invitation link back. */
async function inviteKepsek(admin: Page, schoolId: string, email: string): Promise<string> {
  const invited = await admin.request.post('/api/v1/school/invitations', {
    headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() },
    data: { name: 'Bu Kepsek Dua', email, role: 'kepsek' },
  });
  expect(invited.ok()).toBe(true);
  return ((await invited.json()) as { inviteUrl: string }).inviteUrl;
}

test('dua sekolah: "Pilih sekolah" lalu halaman yang dituju; satu sekolah dan sekolah yang diingat tidak ditanya', async ({ browser }) => {
  test.setTimeout(180_000);
  const email = `e2e-dua-${randomUUID()}@test.local`;
  const invites: string[] = [];
  const schools: string[] = [];
  for (const name of ['SMP Satu E2E', 'SMP Dua E2E']) {
    const context = await browser.newContext({ baseURL: WEB_URL, locale: 'id-ID' });
    const admin = await context.newPage();
    const school = createSchool(name, 'smp');
    await onboardAdmin(admin, school.inviteUrl, school.email);
    invites.push(await inviteKepsek(admin, school.schoolId, email));
    schools.push(school.schoolId);
    await context.close();
  }

  const context = await browser.newContext({ baseURL: WEB_URL, locale: 'id-ID' });
  const page = await context.newPage();
  const picker = page.getByRole('heading', { level: 1, name: 'Pilih sekolah' });
  const board = page.getByRole('heading', { level: 1, name: 'Hari ini' });
  const forbidden = page.getByText(/Papan ini untuk kepala sekolah/);

  // One school: straight to the page, as before.
  await acceptInvite(page, invites[0] ?? '', email);
  await page.goto('/dasbor');
  await expect(board).toBeVisible();
  await expect(forbidden).toHaveCount(0);
  await expect(picker).toHaveCount(0);

  // The second school: the account already has a password, so the link only asks to accept.
  await page.goto(invites[1] ?? '');
  await page.getByRole('button', { name: 'Terima undangan' }).click();
  await expect(page.getByRole('link', { name: 'Masuk sekarang' })).toBeVisible();
  await page.evaluate(() => localStorage.clear()); // a new browser: no school remembered

  await page.goto('/dasbor');
  await expect(picker).toBeVisible();
  await expect(forbidden).toHaveCount(0);
  await expect(page.getByRole('button', { name: /SMP Satu E2E/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /SMP Dua E2E/ })).toBeVisible();
  // The picker is not a dead end.
  await expect(page.getByRole('button', { name: 'Keluar', exact: true })).toBeVisible();
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `geser pada ${width} (${scheme})`).toBeLessThanOrEqual(width);
      if (process.env.L6_SHOT_DIR) await page.screenshot({ path: `${process.env.L6_SHOT_DIR}/pilih-${width}-${scheme}.png` });
    }
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => v.id), `axe (${scheme})`).toEqual([]);
  }

  // The yayasan board reads every school at once: it never asks.
  await page.goto('/dasbor/yayasan');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(picker).toHaveCount(0);

  // Neither do the release notes, which belong to no school.
  await page.goto('/rilis');
  await expect(page.getByRole('heading', { level: 1, name: 'Yang baru di Absah' })).toBeVisible();
  await expect(picker).toHaveCount(0);

  await page.goto('/dasbor');
  await page.getByRole('button', { name: /SMP Dua E2E/ }).click();
  await expect(board).toBeVisible();
  await expect(page).toHaveURL(/\/dasbor$/);

  // Remembered: not asked again.
  await page.reload();
  await expect(board).toBeVisible();
  await expect(picker).toHaveCount(0);

  // "Ganti sekolah" on the home page still asks, and home comes back after the choice.
  await page.goto('/');
  await page.getByRole('main').getByRole('button', { name: 'Ganti sekolah' }).click();
  await expect(picker).toBeVisible();
  await page.getByRole('button', { name: /SMP Satu E2E/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Halo, / })).toBeVisible();

  // Signing out from the picker warns about presensi still on the phone, with the same dialog as everywhere else.
  await page.route('**/api/v1/sessions/*/sync', (route) => route.abort('internetdisconnected'));
  await page.getByRole('main').getByRole('button', { name: 'Ganti sekolah' }).click();
  await expect(picker).toBeVisible();
  await queueTwoSessions(page, schools[0] ?? '');
  const warning = page.getByRole('alertdialog', { name: 'Ada presensi yang belum terkirim' });
  const signOut = page.getByRole('main').getByRole('button', { name: 'Keluar', exact: true });
  await signOut.click();
  await expect(warning).toContainText('2 presensi masih di HP ini');
  await warning.getByRole('button', { name: 'Tetap di sini' }).click();
  await expect(picker).toBeVisible();
  await signOut.click();
  await warning.getByRole('button', { name: /keluar/i }).click();
  await expect(page).toHaveURL(/\/masuk/);
  expect((await page.request.get('/api/v1/me/context')).status()).toBe(401);
  await context.close();
});
