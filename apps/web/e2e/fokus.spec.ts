import { expect, test, type Locator, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { acceptInvite, createSchool, onboardAdmin } from './helpers';

// UIX-02 L16: keyboard focus is visible on everything. The ring is an outline, so a shadow (primary button, chosen segment,
// card) cannot take it away. Reached with Tab, as a keyboard user does, and read from the computed style in both themes.

async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 150; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tidak terjangkau dengan Tab: ${String(target)}`);
}

/** The focus token as the browser computes it in the current theme. */
const focusColor = (page: Page) =>
  page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('span'));
    probe.style.color = 'var(--focus)';
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });

async function expectRing(page: Page, what: string, drawnOn: Locator) {
  const color = await focusColor(page);
  await expect
    .poll(() => drawnOn.evaluate((el) => `${getComputedStyle(el).outlineStyle} ${getComputedStyle(el).outlineWidth} ${getComputedStyle(el).outlineColor}`), { message: `cincin fokus: ${what}` })
    .toBe(`solid 2px ${color}`);
}

test('fokus keyboard terlihat pada tombol utama, kolom cari, dan pilihan aktif, terang dan gelap', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard dan cincin fokus diuji di laptop');
  // The panel of the sign-in tabs is a Tab stop of its own.
  await page.goto('/masuk');
  const panel = page.getByRole('tabpanel');
  await tabTo(page, panel);
  await expectRing(page, 'panel tab di halaman masuk', panel);

  const { inviteUrl, email } = createSchool('SMK Fokus E2E', 'smk');
  await onboardAdmin(page, inviteUrl, email);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });

    await page.goto('/izin');
    const primary = page.getByRole('link', { name: 'Catat izin baru' }).first();
    await tabTo(page, primary);
    await expectRing(page, `tombol utama (${colorScheme})`, primary);

    const search = page.getByRole('searchbox', { name: 'Cari nama siswa atau rombel' });
    await tabTo(page, search);
    await expectRing(page, `kolom cari (${colorScheme})`, search.locator('xpath=ancestor::label[1]'));

    await page.goto('/hari-ini?lingkup=semua');
    const segment = page.getByRole('button', { name: 'Semua sesi', exact: true });
    await expect(segment).toHaveAttribute('aria-pressed', 'true');
    await tabTo(page, segment);
    await expectRing(page, `pilihan aktif (${colorScheme})`, segment);

  }
});

// The home page of a new school's admin is the setup wizard, so the home cards are checked as a teacher.
test('fokus keyboard terlihat pada butir Beranda, merek, dan kartu Pintasan, terang dan gelap', async ({ page, browser, isMobile }) => {
  test.skip(isMobile, 'keyboard dan cincin fokus diuji di laptop');
  const { schoolId, inviteUrl, email } = createSchool('SMK Fokus Guru E2E', 'smk');
  await onboardAdmin(page, inviteUrl, email);
  const guru = `e2e-guru-${randomUUID()}@test.local`;
  const res = await page.request.post('/api/v1/school/invitations', {
    headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() },
    data: { name: 'Bu Guru', email: guru, role: 'guru' },
  });
  expect(res.ok()).toBe(true);
  const context = await browser.newContext();
  const home = await context.newPage();
  await acceptInvite(home, ((await res.json()) as { inviteUrl: string }).inviteUrl, guru);
  for (const colorScheme of ['light', 'dark'] as const) {
    await home.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await home.goto('/');
    const aside = home.locator('aside');
    const brand = aside.getByRole('link', { name: 'Absah Beranda' });
    await tabTo(home, brand);
    await expectRing(home, `merek (${colorScheme})`, brand);
    const item = aside.getByRole('link', { name: 'Beranda', exact: true });
    await tabTo(home, item);
    await expectRing(home, `butir Beranda (${colorScheme})`, item);
    const card = home.getByRole('navigation', { name: 'Menu', exact: true }).getByRole('link').first();
    await tabTo(home, card);
    await expectRing(home, `kartu Pintasan (${colorScheme})`, card);
  }
  await context.close();
});
