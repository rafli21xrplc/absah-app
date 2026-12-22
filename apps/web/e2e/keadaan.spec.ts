import { expect, test, type Page } from '@playwright/test';
import { WEB_URL } from './env';
import { createSchool, onboardAdmin } from './helpers';

/** Evidence for the PR: with M2_SHOT_DIR set, the page as it is now, in both themes. Nothing is written otherwise. */
async function shot(page: Page, name: string) {
  const dir = process.env.M2_SHOT_DIR;
  if (!dir) return;
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    // Colours ease between themes: let them settle so the picture shows the end state.
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${dir}/${name}-${scheme}.png` });
  }
}

// UI-KEADAAN-01 (UIX-02 E2): the three flat list pages say "tidak punya akses" for a 403 (no "Coba lagi", no "Periksa sambungan",
// a way out that every staff member can open) and put "Tanpa sinyal" above the page head when the API gives no answer.
// The 403 and the lost connection are made by answering the one list request; the school and the admin are real.

const FORBIDDEN = { code: 'FORBIDDEN', message: 'Anda tidak punya akses ke data ini.', requestId: 'e2e' };

const PAGES = [
  { path: '/izin', list: /\/api\/v1\/leave-requests\?status=all/, title: 'Izin siswa', noAccess: 'Peran Anda tidak membuka daftar izin siswa.' },
  { path: '/hari-ini?lingkup=semua', list: /\/api\/v1\/attendance\/today/, title: 'Presensi kelas', noAccess: 'Peran Anda tidak membuka daftar sesi.' },
  { path: '/rekap', list: /\/api\/v1\/reports\/attendance\/classes\?/, title: 'Rekap kehadiran', noAccess: 'Peran Anda tidak membuka rekap kehadiran.' },
] as const;

test.describe.serial('Keadaan tanpa akses dan tanpa sinyal', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ baseURL: WEB_URL, locale: 'id-ID', ...test.info().project.use });
    page = await context.newPage();
    const { inviteUrl, email } = createSchool('SMP Keadaan E2E', 'smp');
    await onboardAdmin(page, inviteUrl, email);
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  for (const p of PAGES) {
    test(`${p.path}: 403 = tanpa akses; tanpa sinyal = banner di atas kepala halaman`, async () => {
      // 403: the way out is the home page, and nothing offers to try again.
      await page.route(p.list, (route) => route.fulfill({ status: 403, json: FORBIDDEN }));
      await page.goto(p.path);
      await expect(page.getByRole('heading', { level: 1, name: p.title })).toBeVisible();
      await expect(page.getByText(p.noAccess)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Ke beranda' })).toHaveAttribute('href', '/');
      await expect(page.getByRole('button', { name: 'Coba lagi' })).toHaveCount(0);
      await shot(page, `${p.path.slice(1).split('?')[0]}-403-laptop`);
      await expect(page.getByText(/Periksa sambungan/)).toHaveCount(0);
      await page.unroute(p.list);

      // No answer at all: a banner above the head, with a way to try again, and no "something broke" box.
      await page.route(p.list, (route) => route.abort('internetdisconnected'));
      await page.goto(p.path);
      const banner = page.getByRole('status').filter({ hasText: 'Tanpa sinyal' });
      await expect(banner).toBeVisible();
      await shot(page, `${p.path.slice(1).split('?')[0]}-offline-laptop`);
      const head = page.getByRole('heading', { level: 1, name: p.title });
      await expect(head).toBeVisible();
      const [b, h] = [await banner.boundingBox(), await head.boundingBox()];
      expect(b && h && b.y + b.height <= h.y + 1, 'banner sits above the page head').toBe(true);
      await expect(page.getByText(p.noAccess)).toHaveCount(0);

      // The signal is back: "Coba lagi" loads the list and the banner goes.
      await page.unroute(p.list);
      await page.getByRole('button', { name: 'Coba lagi' }).click();
      await expect(banner).toHaveCount(0);
      await expect(head).toBeVisible();
    });
  }

  test('/izin: data yang sudah termuat tetap ada saat perangkat kehilangan sinyal', async () => {
    await page.goto('/izin');
    await expect(page.getByRole('heading', { level: 1, name: 'Izin siswa' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Tanpa sinyal' })).toHaveCount(0);
    await page.context().setOffline(true);
    try {
      const banner = page.getByRole('status').filter({ hasText: 'Tanpa sinyal' });
      await expect(banner).toBeVisible();
      await expect(banner).toContainText('Angka yang tampil bisa saja sudah lama');
      await expect(page.getByRole('list', { name: 'Ringkasan izin' })).toBeVisible();
    } finally {
      await page.context().setOffline(false);
    }
    await expect(page.getByRole('status').filter({ hasText: 'Tanpa sinyal' })).toHaveCount(0);
  });
});
