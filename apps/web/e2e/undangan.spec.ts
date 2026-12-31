import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { acceptInvite, createSchool, createSchoolFor, onboardAdmin, PASSWORD, totp } from './helpers';

// SEC-02: an account that already has a password must sign in before an invitation is accepted. The token stays in memory.
const SHOTS = process.env.UNDANGAN_SHOT_DIR;

/** A person's own browser. Records every address it asks for, to show the token is in none of them. */
async function visitor(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const addresses: string[] = [];
  page.on('request', (r) => addresses.push(r.url()));
  return { context, page, addresses };
}

async function expectTokenKeptInMemory(page: Page, addresses: string[], inviteUrl: string) {
  const token = inviteUrl.split('#')[1] ?? '';
  expect(token.length).toBeGreaterThan(20);
  // The first navigation carries it in the fragment (never sent to a server); nothing after it may.
  expect(addresses.filter((a) => a.split('#')[0]!.includes(token))).toEqual([]);
  expect(page.url()).not.toContain(token);
  const stored = await page.evaluate(async () => {
    const caches_ = 'caches' in window ? await caches.keys() : [];
    return JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, history.state, caches_]);
  });
  expect(stored).not.toContain(token);
}

/** Screenshots at phone and laptop width, and axe in both themes. */
async function check(page: Page, name: string) {
  const size = page.viewportSize()!;
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => v.id), `${name} ${scheme}`).toEqual([]);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} ${width}`).toBeLessThanOrEqual(0);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${width}-${scheme}.png`, fullPage: true });
    }
  }
  await page.emulateMedia({ colorScheme: null, reducedMotion: null });
  await page.setViewportSize(size);
}

async function signInHere(page: Page, email: string) {
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Kata sandi').fill(PASSWORD);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
}

const acceptButton = (page: Page) => page.getByRole('button', { name: 'Terima undangan' });
const joined = (page: Page) => page.getByRole('heading', { name: 'Selamat bergabung' });

test('akun yang sudah punya kata sandi masuk dulu di halaman undangan', async ({ browser }) => {
  const first = createSchool('SD Undangan Satu E2E', 'sd');
  const own = await visitor(browser);
  await acceptInvite(own.page, first.inviteUrl, first.email);
  await own.context.close();

  const second = createSchoolFor('SD Undangan Dua E2E', first.email);
  const { context, page, addresses } = await visitor(browser);
  await page.goto(second.inviteUrl);
  await expect(page.getByText('Masuk dulu.')).toBeVisible();
  await expect(acceptButton(page)).toHaveCount(0);
  await expect(page.getByText('Tautan undangan tidak lengkap.')).toHaveCount(0);
  await check(page, 'masuk-dulu');
  await signInHere(page, first.email);
  await expect(page.getByText(`Anda masuk sebagai ${first.email}.`)).toBeVisible();
  await check(page, 'sudah-masuk');
  await expectTokenKeptInMemory(page, addresses, second.inviteUrl);
  await acceptButton(page).click();
  await expect(joined(page)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Buka Absah' })).toBeVisible();
  await context.close();
});

test('masuk sebagai orang lain: tawaran keluar, lalu akun yang diundang menerima (dengan kode dua langkah)', async ({ browser }) => {
  const first = createSchool('SD Undangan Tiga E2E', 'sd');
  const owner = await visitor(browser);
  const secret = await onboardAdmin(owner.page, first.inviteUrl, first.email);
  await owner.context.close();
  const other = createSchool('SD Undangan Lain E2E', 'sd');
  const invite = createSchoolFor('SD Undangan Empat E2E', first.email);

  const { context, page, addresses } = await visitor(browser);
  await acceptInvite(page, other.inviteUrl, other.email);
  await page.goto(invite.inviteUrl);
  await expect(page.getByText(`Anda masuk sebagai ${other.email}.`)).toBeVisible();
  await acceptButton(page).click();
  await expect(page.getByText('Undangan untuk akun lain.')).toBeVisible();
  await expect(acceptButton(page)).toHaveCount(0);
  await check(page, 'akun-lain');
  // As left by an account that once picked a school here (with one school nothing is written by itself).
  await page.evaluate(() => localStorage.setItem('absah.schoolId', 'sekolah-akun-lama'));
  await page.getByRole('button', { name: 'Keluar dan pakai akun lain' }).click();
  await expect(page.getByText('Masuk dulu.')).toBeVisible();
  // The next account on this phone must not start in the previous one's school.
  expect(await page.evaluate(() => localStorage.getItem('absah.schoolId'))).toBeNull();
  await signInHere(page, first.email);
  await expect(page.getByLabel('Kode dari aplikasi autentikator')).toBeVisible();
  await check(page, 'kode');
  await page.getByLabel('Kode dari aplikasi autentikator').fill(totp(secret));
  await expect(page.getByText(`Anda masuk sebagai ${first.email}.`)).toBeVisible();
  await expectTokenKeptInMemory(page, addresses, invite.inviteUrl);
  await acceptButton(page).click();
  await expect(joined(page)).toBeVisible();
  await context.close();
});

test('kata sandi sudah dibuat sesudah halaman terbuka: diarahkan masuk; muat ulang meminta tautan lagi', async ({ browser }) => {
  const first = createSchool('SD Undangan Lima E2E', 'sd');
  const second = createSchoolFor('SD Undangan Enam E2E', first.email);
  const stale = await visitor(browser);
  await stale.page.goto(second.inviteUrl);
  await expect(stale.page.getByLabel('Buat kata sandi')).toBeVisible();

  const owner = await visitor(browser);
  await acceptInvite(owner.page, first.inviteUrl, first.email);
  await owner.context.close();

  await stale.page.getByLabel('Buat kata sandi').fill('kata-sandi-lain-123');
  await acceptButton(stale.page).click();
  await expect(stale.page.getByText('Masuk dulu.')).toBeVisible();
  await stale.page.reload();
  await expect(stale.page.getByText('Tautan undangan tidak lengkap. Buka lagi tautan dari admin sekolah.')).toBeVisible();
  await check(stale.page, 'muat-ulang');
  await stale.context.close();
});
