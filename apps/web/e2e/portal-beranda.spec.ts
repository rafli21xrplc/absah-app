import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContext, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { DAPODIK_FIXTURES } from './env';
import { createSchool, onboardAdmin, otpLogin, randomDigits } from './helpers';

// PRT-01: today's status on the first screen of /portal, and a way out of every state (docs/fitur/PRT-01, K1-K9).
// K10 (another school's data) is golden-ortu.spec. The states that need a failing or slow API are made with page.route.

const ATTENDANCE = '**/api/v1/portal/attendance**';
const PHONE = { width: 390, height: 844 };

let session: Awaited<ReturnType<BrowserContext['storageState']>>;
/** School ids by name, to fail one school only. */
const schoolIds: Record<string, string> = {};

async function schoolWithChild(browser: Browser, name: string, student: string, guardian: string, phone: string): Promise<void> {
  const { schoolId, inviteUrl, email } = createSchool(name, 'sd');
  schoolIds[name] = schoolId;
  const context = await browser.newContext();
  const page = await context.newPage();
  await onboardAdmin(page, inviteUrl, email);
  await page.goto('/import');
  await page.getByLabel('Berkas Daftar Peserta Didik (.xlsx)').setInputFiles(path.join(DAPODIK_FIXTURES, 'daftar-pd-awal.xlsx'));
  await page.getByRole('button', { name: 'Unggah dan periksa' }).click();
  await page.getByRole('button', { name: 'Terapkan 10 perubahan' }).click({ timeout: 60_000 });
  await expect(page.getByText(/Data siswa sudah masuk ke tahun ajaran/)).toBeVisible();
  await page.goto('/siswa');
  await page.getByRole('link', { name: `Kontak WhatsApp ${student}` }).click();
  await page.getByRole('textbox', { name: new RegExp(`^Ibu: ${guardian}`) }).fill(phone);
  await page.getByRole('checkbox', { name: new RegExp(`Boleh masuk aplikasi: ${guardian}`) }).check();
  await page.getByRole('button', { name: 'Simpan kontak' }).click();
  await expect(page.getByText('Kontak tersimpan.')).toBeVisible();
  await context.close();
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  const phone = `0812${randomDigits(8)}`;
  await schoolWithChild(browser, 'SD Beranda Satu E2E', 'ADITYA PRATAMA', 'SITI AMINAH', phone);
  await schoolWithChild(browser, 'SD Beranda Dua E2E', 'BUNGA LESTARI', 'RINA MARLINA', phone);
  const context = await browser.newContext();
  const page = await context.newPage();
  await otpLogin(page, phone, '/portal');
  session = await context.storageState();
  await context.close();
});

/** The parent's phone. Service workers are blocked so page.route sees every API call. */
async function parentPhone(browser: Browser, viewport = PHONE, colorScheme: 'light' | 'dark' = 'light'): Promise<Page> {
  const context = await browser.newContext({ storageState: session, viewport, colorScheme, serviceWorkers: 'block' });
  return context.newPage();
}

const today = (page: Page, child: string) => page.getByRole('region', { name: `Kehadiran ${child}` });
const skeletons = (page: Page) => page.getByRole('status').filter({ hasText: 'Sedang memuat' });
const retry = (page: Page) => page.getByRole('button', { name: 'Coba lagi' });
const childButton = (page: Page, child: string) => page.getByRole('navigation', { name: 'Pilih anak' }).getByRole('button', { name: new RegExp(child) });
const fail = (route: Route) => route.fulfill({ status: 500, json: { error: { code: 'INTERNAL', message: 'x' } } });

test('K1-K3: status hari ini di layar pertama, label pemilih, riwayat 7 hari', async ({ browser }) => {
  const page = await parentPhone(browser);
  const history: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.pathname.endsWith('/portal/attendance') && url.searchParams.has('studentId')) history.push(url.searchParams.get('days') ?? '');
  });
  await page.goto('/portal');
  const block = today(page, 'BUNGA LESTARI').or(today(page, 'ADITYA PRATAMA'));
  await expect(block).toContainText('Hari ini');
  await expect(block).toContainText('Belum tercatat');
  const box = await block.boundingBox();
  if (!box) throw new Error('no status block');
  test.info().annotations.push({ type: 'K1', description: `y=${Math.round(box.y)}, bawah=${Math.round(box.y + box.height)}` });
  expect(box.y + box.height).toBeLessThanOrEqual(600);

  const label = page.getByText('Pilih anak', { exact: true });
  await expect(label).toBeVisible();
  const at = await label.boundingBox();
  expect(at?.x).toBeGreaterThanOrEqual(16);
  expect(at?.y).toBeGreaterThanOrEqual(16);
  for (const button of await page.getByRole('navigation', { name: 'Pilih anak' }).getByRole('button').all()) {
    expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }

  expect(history[0]).toBe('7');
  await expect(page.getByRole('button', { name: '7 hari' })).toHaveAttribute('aria-pressed', 'true');
  for (const days of [30, 90, 180]) {
    await page.getByRole('button', { name: `${days} hari` }).click();
    await expect(page.getByLabel(`${days} hari terakhir`)).toBeVisible();
    expect(history.at(-1)).toBe(String(days));
  }
  await page.context().close();
});

test('K4: ganti anak saat jaringan lambat tidak menampilkan status anak sebelumnya', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.goto('/portal');
  await childButton(page, 'ADITYA').click();
  await expect(today(page, 'ADITYA PRATAMA')).toBeVisible();

  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let asked = false;
  await page.route(ATTENDANCE, async (route) => {
    if (new URL(route.request().url()).searchParams.has('studentId')) {
      asked = true;
      await held;
    }
    await route.continue();
  });
  await childButton(page, 'BUNGA').click();
  await expect.poll(() => asked).toBe(true);
  await expect(childButton(page, 'BUNGA')).toHaveAttribute('aria-pressed', 'true');
  await expect(today(page, 'ADITYA PRATAMA')).toHaveCount(0);
  await expect(skeletons(page)).toHaveCount(1);
  release();
  await expect(today(page, 'BUNGA LESTARI')).toBeVisible();
  await page.context().close();
});

test('K5: semua permintaan gagal memberi "Coba lagi", tanpa kerangka memuat', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.route(ATTENDANCE, fail);
  await page.goto('/portal');
  await expect(retry(page)).toBeVisible();
  await expect(skeletons(page)).toHaveCount(0);
  await expect(page.getByText('Belum ada anak')).toHaveCount(0);
  await page.unroute(ATTENDANCE);
  await retry(page).click();
  await expect(page.getByRole('region', { name: /^Kehadiran / })).toContainText('Hari ini');
  await expect(retry(page)).toHaveCount(0);
  await page.context().close();
});

test('K5: riwayat gagal dan tanpa sinyal, data yang sudah tampil tetap ada', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.goto('/portal');
  const block = page.getByRole('region', { name: /^Kehadiran / });
  await expect(block).toBeVisible();

  // The picker can have its own "Coba lagi" here: the child list is asked again after the school switch, maybe only now.
  await page.route(ATTENDANCE, (route) => route.abort('internetdisconnected'));
  await page.getByRole('button', { name: '30 hari' }).click();
  await expect(page.getByText('Tanpa sinyal.')).toBeVisible();
  await expect(block).toBeVisible();
  await expect(skeletons(page)).toHaveCount(0);
  await page.unroute(ATTENDANCE);
  await historyCard(page).getByRole('button', { name: 'Coba lagi' }).click();
  await expect(page.getByLabel('30 hari terakhir')).toBeVisible();
  await expect(page.getByText('Tanpa sinyal.')).toHaveCount(0);

  await page.route(ATTENDANCE, fail);
  await page.getByRole('button', { name: '90 hari' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Kehadiran belum bisa dimuat' })).toBeVisible();
  await expect(skeletons(page)).toHaveCount(0);
  await page.unroute(ATTENDANCE);
  await historyCard(page).getByRole('button', { name: 'Coba lagi' }).click();
  await expect(page.getByLabel('90 hari terakhir')).toBeVisible();
  await page.context().close();
});

test('K6: satu sekolah gagal, anak yang berhasil tampil dan "Coba lagi" memuat ulang daftar anak', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.route(ATTENDANCE, (route) => (route.request().headers()['x-school-id'] === schoolIds['SD Beranda Dua E2E'] ? fail(route) : route.continue()));
  await page.goto('/portal');
  await expect(today(page, 'ADITYA PRATAMA')).toBeVisible();
  await expect(page.getByText('tidak semua anak tampil')).toBeVisible();
  await expect(skeletons(page)).toHaveCount(0);
  await page.unroute(ATTENDANCE);
  await retry(page).click();
  await expect(childButton(page, 'BUNGA')).toBeVisible();
  await expect(page.getByText('tidak semua anak tampil')).toHaveCount(0);
  await page.context().close();
});

test('K7: orang tua tanpa anak terhubung mendapat penjelasan', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.route(ATTENDANCE, (route) => route.fulfill({ json: { items: [] } }));
  await page.goto('/portal');
  await expect(page.getByText('Belum ada anak yang terhubung ke nomor ini. Hubungi sekolah.')).toBeVisible();
  await expect(skeletons(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Keluar' })).toBeVisible();
  await page.context().close();
});

test('K8: hanya hari yang direkap yang tampil', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.goto('/portal');
  await expect(page.getByText('Belum ada rekap 7 hari terakhir.')).toBeVisible();
  await expect(page.getByText('Hanya hari yang sudah direkap yang tampil.')).toBeVisible();

  // Two recorded days with a gap between them: the missing date must not appear.
  await page.route(ATTENDANCE, async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { items: { days: { date: string; status: string }[] }[] };
    for (const item of body.items) item.days = [{ date: '2026-01-07', status: 'H' }, { date: '2026-01-05', status: 'A' }];
    await route.fulfill({ response, json: body });
  });
  await page.getByRole('button', { name: '30 hari' }).click();
  const rows = page.getByRole('list', { name: 'Riwayat', exact: true }).getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: '6 Jan' })).toHaveCount(0);
  await page.context().close();
});

const historyCard = (page: Page) => page.getByRole('heading', { name: 'Riwayat', exact: true }).locator('..');
/** Scrolls until the range buttons are near the top edge, so anything above the history card is off screen. */
const scrollToRange = (page: Page) =>
  page.getByRole('group', { name: 'Rentang riwayat' }).evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 40));
/** Only the history of the selected child fails; the list of children still answers. */
const failHistory = (route: Route) => (new URL(route.request().url()).searchParams.has('studentId') ? fail(route) : route.continue());

for (const [name, viewport, break_] of [
  ['500', PHONE, fail],
  ['tanpa sinyal', PHONE, (route: Route) => route.abort('internetdisconnected')],
  ['500, 320x640', { width: 320, height: 640 }, fail],
] as const) {
  test(`BUG-1: galat ganti rentang tampil di kartu Riwayat (${name})`, async ({ browser }) => {
    const page = await parentPhone(browser, viewport);
    await page.goto('/portal');
    await expect(page.getByLabel('7 hari terakhir')).toBeVisible();
    await page.waitForLoadState('networkidle'); // the school switch asks for the children again
    await page.route(ATTENDANCE, break_);
    await scrollToRange(page);
    await page.getByRole('button', { name: '30 hari' }).click();
    const again = historyCard(page).getByRole('button', { name: 'Coba lagi' });
    await expect(again).toBeInViewport({ ratio: 1 });
    await expect(retry(page)).toHaveCount(1);
    await expect(historyCard(page).getByText('Yang tampil masih 7 hari terakhir.')).toBeVisible();
    await expect(skeletons(page)).toHaveCount(0);
    await page.unroute(ATTENDANCE);
    const asked = page.waitForRequest((r) => r.url().includes('/portal/attendance?days=30'));
    await again.click();
    await asked;
    await expect(page.getByLabel('30 hari terakhir')).toBeVisible();
    await expect(page.getByText(/Yang tampil masih/)).toHaveCount(0);
    await page.context().close();
  });
}

test('BUG-1: riwayat pertama gagal tanpa kerangka, galat ganti rentang di kartu Riwayat', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.route(ATTENDANCE, failHistory);
  await page.goto('/portal');
  await expect(retry(page)).toBeVisible();
  await expect(skeletons(page)).toHaveCount(0);
  await scrollToRange(page);
  await page.getByRole('button', { name: '30 hari' }).click();
  await expect(historyCard(page).getByRole('button', { name: 'Coba lagi' })).toBeInViewport({ ratio: 1 });
  await expect(retry(page)).toHaveCount(1);
  await expect(skeletons(page)).toHaveCount(0);
  await page.context().close();
});

test('BUG-2: ganti rentang yang lambat memberi tanda memuat di kartu Riwayat', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.goto('/portal');
  await expect(page.getByLabel('7 hari terakhir')).toBeVisible();
  await page.waitForLoadState('networkidle'); // the school switch asks for the children again
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(ATTENDANCE, async (route) => {
    await held;
    await route.continue();
  });
  await page.getByRole('button', { name: '30 hari' }).click();
  await expect(historyCard(page).getByRole('status').filter({ hasText: 'Sedang memuat' })).toBeVisible();
  await expect(page.getByLabel('7 hari terakhir')).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Kehadiran / })).toBeVisible();
  release();
  await expect(page.getByLabel('30 hari terakhir')).toBeVisible();
  await expect(skeletons(page)).toHaveCount(0);
  await page.context().close();
});

const moduleLink = (page: Page, name: RegExp) => page.getByRole('navigation', { name: 'Menu portal' }).getByRole('link', { name });

test('BUG-3: gagal total tetap menampilkan tautan modul', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.goto('/portal');
  await expect(page.getByLabel('7 hari terakhir')).toBeVisible(); // the school is remembered from here on
  await page.waitForLoadState('networkidle'); // the school switch asks for the children again
  await page.route(ATTENDANCE, fail);
  await page.reload();
  await expect(retry(page)).toBeVisible();
  await expect(moduleLink(page, /Panduan/)).toBeVisible();
  await expect(moduleLink(page, /Pesan WhatsApp/)).toBeVisible();
  await page.context().close();
});

test('BUG-3: gagal total sebelum ada sekolah terpilih tetap memberi jalan ke tautan modul', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.addInitScript(() => localStorage.removeItem('absah.schoolId'));
  await page.route(ATTENDANCE, fail);
  await page.goto('/portal');
  await expect(retry(page)).toBeVisible();
  await page.getByRole('button', { name: 'SD Beranda Satu E2E' }).click();
  await expect(moduleLink(page, /Panduan/)).toBeVisible();
  await expect(skeletons(page)).toHaveCount(0);
  await page.context().close();
});

test('BUG-4: daftar izin yang gagal dimuat mengatakannya, "Coba lagi" menampilkan daftarnya', async ({ browser }) => {
  const page = await parentPhone(browser);
  const uuid = '00000000-0000-4000-8000-000000000001';
  let enrollmentId = '';
  page.on('response', async (r) => {
    if (!r.url().includes('/portal/attendance?days=7')) return;
    enrollmentId = ((await r.json()) as { items: { enrollmentId: string }[] }).items[0]?.enrollmentId ?? '';
  });
  await page.route('**/api/v1/leave-requests**', fail);
  await page.goto('/portal');
  await expect(page.getByText('Izin belum bisa dimuat')).toBeVisible();
  await expect.poll(() => enrollmentId).not.toBe('');
  await page.unroute('**/api/v1/leave-requests**');
  await page.route('**/api/v1/leave-requests**', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: uuid, student: { enrollmentId, name: 'X', className: 'VII A' }, kind: 'sakit', startsOn: '2026-01-05', endsOn: '2026-01-05', reason: 'Demam',
            hasAttachment: false, status: 'pending', requestedBy: null, decidedBy: null, decidedAt: null, decisionNote: null, cancelledAt: null, createdAt: '2026-01-05T00:00:00Z',
          },
        ],
      },
    }),
  );
  await retry(page).click();
  await expect(page.getByRole('list', { name: 'Riwayat izin' }).getByRole('listitem')).toHaveCount(1);
  await expect(page.getByText('Izin belum bisa dimuat')).toHaveCount(0);
  await page.context().close();
});

test('BUG-1: tombol rentang di tepi bawah layar, galatnya digulir ke layar', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.goto('/portal');
  await expect(page.getByLabel('7 hari terakhir')).toBeVisible();
  await page.waitForLoadState('networkidle'); // the school switch asks for the children again
  const box = await page.getByRole('group', { name: 'Rentang riwayat' }).boundingBox();
  if (!box) throw new Error('no range buttons');
  await page.setViewportSize({ width: 390, height: Math.ceil(box.y + box.height) + 4 });
  await page.route(ATTENDANCE, fail);
  await page.getByRole('button', { name: '30 hari' }).click();
  await expect(retry(page)).toBeInViewport({ ratio: 1 });
  await page.context().close();
});

for (const [name, break_] of [
  ['500', fail],
  ['tanpa sinyal', (route: Route) => route.abort('internetdisconnected')],
] as const) {
  test(`BUG-5: mengetuk lagi rentang terpilih sesudah gagal memuat ulang (${name})`, async ({ browser }) => {
    const page = await parentPhone(browser);
    await page.goto('/portal');
    await expect(page.getByLabel('7 hari terakhir')).toBeVisible();
    await page.waitForLoadState('networkidle'); // the school switch asks for the children again
    await page.route(ATTENDANCE, break_);
    await page.getByRole('button', { name: '30 hari' }).click();
    await expect(retry(page)).toBeVisible();
    await page.unroute(ATTENDANCE);
    await page.getByRole('button', { name: '30 hari' }).click();
    await expect(page.getByLabel('30 hari terakhir')).toBeVisible();
    await expect(skeletons(page)).toHaveCount(0);
    await page.context().close();
  });
}

test('BUG-5: muat pertama gagal, mengetuk "7 hari" yang terpilih memuat ulang', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.route(ATTENDANCE, failHistory);
  await page.goto('/portal');
  await expect(retry(page)).toBeVisible();
  await page.unroute(ATTENDANCE);
  await page.getByRole('button', { name: '7 hari' }).click();
  await expect(page.getByRole('region', { name: /^Kehadiran / })).toContainText('Hari ini');
  await expect(skeletons(page)).toHaveCount(0);
  await page.context().close();
});

test('rentang terpilih diketuk tanpa galat: tidak ada permintaan dan tidak ada kerangka', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.goto('/portal');
  await expect(page.getByLabel('7 hari terakhir')).toBeVisible();
  await page.waitForLoadState('networkidle');
  let asked = 0;
  page.on('request', (r) => void (r.url().includes('/portal/attendance') && asked++));
  await page.getByRole('button', { name: '7 hari' }).click();
  await page.waitForTimeout(1000);
  expect(asked).toBe(0);
  await expect(skeletons(page)).toHaveCount(0);
  await expect(page.getByLabel('7 hari terakhir')).toBeVisible();
  await page.context().close();
});

test('BUG-6: kembali ke anak pertama sesudah mengganti rentang memberi kerangka di tempat status', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.goto('/portal');
  await childButton(page, 'ADITYA').click();
  await expect(today(page, 'ADITYA PRATAMA')).toBeVisible();
  await page.getByRole('button', { name: '30 hari' }).click();
  await expect(page.getByLabel('30 hari terakhir')).toBeVisible();
  await childButton(page, 'BUNGA').click();
  await expect(today(page, 'BUNGA LESTARI')).toBeVisible();
  await page.route(ATTENDANCE, () => new Promise<void>(() => {}));
  await childButton(page, 'ADITYA').click();
  await expect(skeletons(page)).toHaveCount(1);
  await expect(historyCard(page).getByRole('status').filter({ hasText: 'Sedang memuat' })).toHaveCount(0);
  await page.context().close();
});

// Changing school asks /me/context again; when that fails the workspace keeps the old school. The history must not wait for it.
test('ganti anak tanpa sinyal berakhir di "Coba lagi", bukan kerangka', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.goto('/portal');
  await childButton(page, 'ADITYA').click();
  await expect(today(page, 'ADITYA PRATAMA')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.route('**/api/v1/**', (route) => route.abort('internetdisconnected'));
  await childButton(page, 'BUNGA').click();
  await expect(page.getByText('Tanpa sinyal.')).toBeVisible();
  await expect(skeletons(page)).toHaveCount(0);
  await page.unroute('**/api/v1/**');
  await page.getByText('Tanpa sinyal.').locator('xpath=ancestor::*[@role="status"][1]').getByRole('button', { name: 'Coba lagi' }).click();
  await expect(today(page, 'BUNGA LESTARI')).toContainText('Hari ini');
  await page.context().close();
});

test('kunjungan pertama, sekolah aktif gagal dimuat: status tetap tampil, bukan kerangka', async ({ browser }) => {
  const page = await parentPhone(browser);
  await page.addInitScript(() => localStorage.removeItem('absah.schoolId'));
  await page.route('**/api/v1/me/context', (route) => (route.request().headers()['x-school-id'] ? route.abort('internetdisconnected') : route.continue()));
  await page.goto('/portal');
  await expect(page.getByRole('region', { name: /^Kehadiran / })).toContainText('Hari ini');
  await expect(skeletons(page)).toHaveCount(0);
  await page.context().close();
});

for (const scheme of ['light', 'dark'] as const) {
  test(`K9: axe, lebar, konsol, keyboard (${scheme})`, async ({ browser }) => {
    for (const width of [320, 390, 1280]) {
      const page = await parentPhone(browser, { width, height: 844 }, scheme);
      const errors: string[] = [];
      page.on('console', (m) => void (m.type() === 'error' && errors.push(m.text())));
      page.on('pageerror', (e) => void errors.push(e.message));
      await page.goto('/portal');
      await expect(page.getByRole('region', { name: /^Kehadiran / })).toBeVisible();
      await page.waitForLoadState('networkidle');
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

      const other = childButton(page, (await childButton(page, 'ADITYA').getAttribute('aria-pressed')) === 'true' ? 'BUNGA' : 'ADITYA');
      await other.focus();
      await page.keyboard.press('Enter');
      await expect(other).toHaveAttribute('aria-pressed', 'true');
      await page.getByRole('button', { name: '30 hari' }).focus();
      await page.keyboard.press('Space');
      await expect(page.getByLabel('30 hari terakhir')).toBeVisible();
      expect(errors).toEqual([]);
      await page.context().close();
    }
  });
}
