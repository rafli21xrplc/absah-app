import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { WEB_URL } from './env';
import { acceptInvite, createSchool, onboardAdmin } from './helpers';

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
  let schoolId: string;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ baseURL: WEB_URL, locale: 'id-ID', ...test.info().project.use });
    page = await context.newPage();
    const school = createSchool('SMP Keadaan E2E', 'smp');
    schoolId = school.schoolId;
    await onboardAdmin(page, school.inviteUrl, school.email);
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

  test('/siswa tanpa sinyal: satu pesan yang benar, bukan daftar kosong, dan bisa dicoba lagi', async () => {
    const list = /\/api\/v1\/students\?/;
    await page.route(list, (route) => route.abort('internetdisconnected'));
    await page.goto('/siswa');
    await expect(page.getByRole('heading', { level: 1, name: 'Siswa' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Tanpa sinyal' })).toContainText('Daftar belum bisa dimuat');
    await expect(page.getByRole('main').getByText(/Tanpa sinyal/)).toHaveCount(1);
    await expect(page.getByRole('main')).not.toContainText('Tanpa sinyal. Tanpa sinyal.');
    await expect(page.getByText('Tidak ada siswa yang cocok')).toHaveCount(0);
    await shot(page, 'siswa-offline');

    await page.unroute(list);
    await page.getByRole('button', { name: 'Coba lagi' }).click();
    await expect(page.getByText('Tidak ada siswa yang cocok')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Tanpa sinyal' })).toHaveCount(0);
  });

  test('/siswa: "Coba lagi" juga memuat ulang daftar rombel yang gagal dimuat', async () => {
    const students = /\/api\/v1\/students\?/;
    const classes = /\/api\/v1\/classes$/;
    await page.route(students, (route) => route.abort('internetdisconnected'));
    await page.route(classes, (route) => route.abort('internetdisconnected'));
    await page.goto('/siswa');
    await expect(page.getByRole('button', { name: 'Coba lagi' })).toBeVisible();
    await expect(page.locator('option', { hasText: 'VII Z' })).toHaveCount(0);

    // The signal is back: the same GET /classes now answers, with one rombel.
    await page.unroute(students);
    await page.unroute(classes);
    const rombel = { id: '01a2cc17-1def-7e77-8992-2f48a0403d68', name: 'VII Z', grade: 7, stream: null, homeroomTeacher: null, activeStudents: 0, missingStudents: 0 };
    await page.route(classes, (route) => route.fulfill({ json: { academicYear: null, items: [rombel] } }));
    await page.getByRole('button', { name: 'Coba lagi' }).click();
    await expect(page.locator('option', { hasText: 'VII Z' })).toHaveCount(1);
    await expect(page.getByText('1 rombel')).toBeVisible();
    await page.unroute(classes);
  });

  // A wakasek, not the admin: admin pages are covered under 500 px, and this is also looked at on a 390 px phone.
  test('/siswa: hanya daftar rombel yang gagal: dikatakan, dan bisa dicoba lagi', async ({ browser }) => {
    const email = `e2e-${randomUUID()}@test.local`;
    const invited = await page.request.post('/api/v1/school/invitations', {
      headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() },
      data: { name: 'Pak Wakasek Rombel', email, role: 'wakasek' },
    });
    expect(invited.ok()).toBe(true);
    const context = await browser.newContext({ baseURL: WEB_URL, locale: 'id-ID' });
    const wakasek = await context.newPage();
    await acceptInvite(wakasek, ((await invited.json()) as { inviteUrl: string }).inviteUrl, email);

    const classes = /\/api\/v1\/classes$/;
    await wakasek.route(classes, (route) => route.abort('internetdisconnected'));
    await wakasek.goto('/siswa');
    const banner = wakasek.getByRole('status').filter({ hasText: 'Daftar rombel belum bisa dimuat' });
    await expect(banner).toBeVisible();
    await expect(wakasek.getByText('Tidak ada siswa yang cocok')).toBeVisible();
    for (const scheme of ['light', 'dark'] as const) {
      await wakasek.emulateMedia({ colorScheme: scheme });
      for (const width of [390, 1440]) {
        await wakasek.setViewportSize({ width, height: 844 });
        await wakasek.waitForTimeout(400);
        expect(await wakasek.evaluate(() => document.documentElement.scrollWidth), `geser pada ${width} (${scheme})`).toBeLessThanOrEqual(width);
        if (process.env.M2_SHOT_DIR) await wakasek.screenshot({ path: `${process.env.M2_SHOT_DIR}/siswa-rombel-${width}-${scheme}.png` });
      }
    }

    await wakasek.unroute(classes);
    const rombel = { id: '01a2cc17-1def-7e77-8992-2f48a0403d68', name: 'VII Z', grade: 7, stream: null, homeroomTeacher: null, activeStudents: 0, missingStudents: 0 };
    await wakasek.route(classes, (route) => route.fulfill({ json: { academicYear: null, items: [rombel] } }));
    await banner.getByRole('button', { name: 'Coba lagi' }).click();
    await expect(wakasek.locator('option', { hasText: 'VII Z' })).toHaveCount(1);
    await expect(banner).toHaveCount(0);
    await context.close();
  });

  test('/rombel, /mapel, /staf, /jadwal tanpa sinyal: "Tanpa sinyal" disebut sekali', async () => {
    const data = /\/api\/v1\/(?!me\/)/;
    await page.route(data, (route) => route.abort('internetdisconnected'));
    for (const path of ['/rombel', '/mapel', '/staf', '/jadwal']) {
      await page.goto(path);
      const banner = page.getByRole('status').filter({ hasText: 'Daftar ini belum bisa diperbarui' });
      await expect(banner, path).toBeVisible();
      await expect(banner, path).not.toContainText('Tanpa sinyal. Tanpa sinyal.');
      await expect(banner, path).toContainText('Tanpa sinyal.');
    }
    await page.unroute(data);
  });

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
