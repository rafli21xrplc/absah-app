import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { WEB_URL } from './env';

/**
 * UIX-01 putaran 2 (qa): regresi V1-V7 dan R2-1 dengan LANGKAH ASLI putaran 1 dan pernyataan keras (lulus atau gagal; bukan pengukur).
 * Dipakai lewat playwright.verif.config.ts. Butuh basis data demo SMK Contoh sekali pakai, server yang sudah berjalan (UKUR_URL),
 * kata sandi akun demo (UKUR_PASSWORD) dan UKUR_DB (nama basis data lokal, untuk memeriksa audit_logs lewat psql).
 * Jam API digeser ke 2026-12-10 08.40 WIB (FAKE_NOW); header HTTP Date tetap jam nyata, jadi jawaban /attendance/today ditimpa.
 * Tes yang menulis (Tolak izin, kunci sesi) hanya memakai basis data sekali pakai itu. Tidak ada kata sandi yang ditulis ke berkas.
 */

const BASE = process.env.UKUR_URL ?? WEB_URL;
const DOMAIN = process.env.UKUR_DOMAIN ?? 'smk-contoh.test';
const PAGI = new Date('2026-12-10T08:40:00+07:00');
const LAPTOP = { w: 1440, h: 900 };
const HP = { w: 390, h: 844 };

type State = Awaited<ReturnType<BrowserContext['storageState']>>;
const sesi = new Map<string, State>();
async function masuk(browser: Browser, akun: string): Promise<State> {
  const ada = sesi.get(akun);
  if (ada) return ada;
  const password = process.env.UKUR_PASSWORD;
  if (!password) throw new Error('UKUR_PASSWORD belum diisi.');
  const context = await browser.newContext({ baseURL: BASE, locale: 'id-ID' });
  const page = await context.newPage();
  await page.goto('/masuk');
  await page.getByRole('textbox', { name: 'Email' }).fill(`${akun}@${DOMAIN}`);
  await page.getByLabel('Kata sandi').fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/masuk'), { timeout: 90_000 });
  const state = await context.storageState();
  await context.close();
  sesi.set(akun, state);
  return state;
}

async function buka(browser: Browser, akun: string, layar: { w: number; h: number }, scheme: 'light' | 'dark' = 'light') {
  const phone = layar.w < 500;
  const context = await browser.newContext({
    baseURL: BASE,
    locale: 'id-ID',
    storageState: await masuk(browser, akun),
    viewport: { width: layar.w, height: layar.h },
    hasTouch: phone,
    isMobile: phone,
    colorScheme: scheme,
  });
  const page = await context.newPage();
  const galat: string[] = [];
  page.on('console', (m) => m.type() === 'error' && galat.push(m.text().slice(0, 200)));
  page.on('pageerror', (e) => galat.push(e.message.slice(0, 200)));
  return { context, page, galat };
}

/** Header Date jawaban /attendance/today = 08.40 WIB, seperti jam API yang digeser. */
async function kunciJamServer(page: Page, jam: Date = PAGI) {
  await page.route('**/api/v1/attendance/today*', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, headers: { ...res.headers(), date: jam.toUTCString() } });
  });
}

async function siap(page: Page) {
  await page.locator('main').first().waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForFunction(() => document.querySelectorAll('.animate-pulse, [aria-busy="true"]').length === 0, undefined, { timeout: 60_000 });
  await page.waitForTimeout(700);
}
async function pergi(page: Page, url: string) {
  await page.goto(url);
  await siap(page);
}
const teks = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const barisPerluTindakan = (page: Page) => page.locator('main ul[aria-label="Perlu tindakan"] > li');

function sql(query: string): string {
  const db = process.env.UKUR_DB;
  if (!db) throw new Error('UKUR_DB belum diisi.');
  return execFileSync('psql', ['-h', 'localhost', db, '-Atc', query], { encoding: 'utf8' }).trim();
}

test.describe.configure({ mode: 'serial' });

for (const w of [1280, 1440, 1880]) {
  test(`V1 /hari-ini Semua sesi (kepsek, ${w}): semua kolom terlihat tanpa menggulir tabel ke samping, status tidak tersembunyi`, async ({ browser }) => {
    const { context, page } = await buka(browser, 'kepsek', { w, h: 900 });
    await kunciJamServer(page);
    await pergi(page, '/hari-ini?lingkup=semua');
    const r = await page.evaluate(() => {
      const t = document.querySelector('main table');
      const wadah = t?.closest('[class*="overflow"]') ?? t?.parentElement;
      const wr = wadah?.getBoundingClientRect();
      const kolom = [...(t?.querySelectorAll('thead th') ?? [])].map((c) => ({ t: (c.textContent ?? '').trim(), kanan: c.getBoundingClientRect().right, teksTerpotong: c.scrollWidth > c.clientWidth + 1 }));
      const sel = [...(t?.querySelectorAll('tbody tr:first-child td, tbody tr:first-child th') ?? [])].map((c) => c.getBoundingClientRect().right);
      return { kanan: wr?.right ?? 0, gulir: (wadah?.scrollWidth ?? 0) - (wadah?.clientWidth ?? 0), kolom, sel, halaman: document.documentElement.scrollWidth - innerWidth };
    });
    expect(r.kolom.map((k) => k.t)).toEqual(expect.arrayContaining(['Hadir', 'Tidak hadir', 'Status', 'Tindakan']));
    expect(r.gulir, 'tidak ada gulir di dalam tabel').toBeLessThanOrEqual(1);
    for (const k of r.kolom) expect(k.kanan, `kolom ${k.t} di dalam wadah`).toBeLessThanOrEqual(r.kanan + 1);
    for (const kanan of r.sel) expect(kanan).toBeLessThanOrEqual(r.kanan + 1);
    expect(r.halaman, 'tanpa geser halaman').toBeLessThanOrEqual(0);
    await expect(page.locator('main table tbody tr').first().getByRole('link', { name: /^(Isi|Lihat)/ }).or(page.locator('main table tbody tr').first().getByRole('button'))).toBeVisible();
    await context.close();
  });
}

test('V1 K6: teks 200 huruf di Semua sesi tidak menyembunyikan Status (kepsek, 1440)', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  await kunciJamServer(page);
  await pergi(page, '/hari-ini?lingkup=semua');
  const panjang = 'Rombel dan mata pelajaran dengan nama sangat panjang '.repeat(4).slice(0, 200);
  const terlihat = await page.evaluate((isi) => {
    const sel = document.querySelector('main table tbody tr td');
    if (sel) sel.textContent = isi;
    const baris = document.querySelector('main table tbody tr');
    const status = baris?.querySelectorAll('td')[5] ?? baris?.querySelector('td:nth-last-child(2)');
    const wadah = document.querySelector('main table')?.parentElement;
    const r = status?.getBoundingClientRect();
    const w = wadah?.getBoundingClientRect();
    return Boolean(r && w && r.width > 1 && r.right <= w.right + 1 && r.left >= w.left);
  }, panjang);
  expect(terlihat, 'Status tetap di dalam tabel').toBe(true);
  await context.close();
});

test('V2 beranda guru014 (4 sesi terkirim, 2 terlewat): menyebut "2 sesi terlewat", tidak menyatakan beres (390 dan 1440)', async ({ browser }) => {
  for (const layar of [HP, LAPTOP]) {
    const { context, page } = await buka(browser, 'guru014', layar);
    await kunciJamServer(page);
    await pergi(page, '/');
    const baris = (await barisPerluTindakan(page).allTextContents()).map(teks).join(' | ');
    expect(baris).toMatch(/2 sesi terlewat/);
    await expect(page.getByText('Tidak ada yang perlu dilakukan sekarang')).toHaveCount(0);
    await expect(page.getByText(/Semua sesi Anda hari ini sudah diisi/)).toHaveCount(0);
    // Jalan keluar: "Lihat sesi" membuka sesi yang terlewat; tidak boleh ada tombol Isi untuk sesi yang sudah ditutup.
    const lihat = page.getByRole('link', { name: /Lihat sesi/ }).first();
    await expect(lihat).toBeVisible();
    await context.close();
  }
});

test('V2 R2-3: bila hanya /attendance/today yang gagal (500), beranda guru TIDAK menyatakan beres', async ({ browser }) => {
  const { context, page } = await buka(browser, 'guru014', LAPTOP);
  await page.route('**/api/v1/attendance/today*', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'INTERNAL', message: 'x' }) }));
  await pergi(page, '/');
  await expect(page.getByText('Tidak ada yang perlu dilakukan sekarang')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Muat ulang|Coba lagi/ }).first()).toBeVisible();
  await context.close();
});

for (const akun of ['kepsek', 'wakasek']) {
  test(`V4 pukul 08.40: hitungan beranda ${akun} sama dengan tab "Perlu diisi" di Hari ini`, async ({ browser }) => {
    const { context, page } = await buka(browser, akun, LAPTOP);
    await context.clock.setFixedTime(PAGI);
    await kunciJamServer(page);
    await pergi(page, '/');
    const baris = teks(await barisPerluTindakan(page).first().textContent());
    const dariBeranda = Number(/^(\d+) sesi di sekolah perlu diisi/.exec(baris)?.[1]);
    expect(Number.isFinite(dariBeranda), `baris beranda: ${baris}`).toBe(true);
    await pergi(page, '/hari-ini?lingkup=semua');
    const tab = teks(await page.locator('main button').filter({ hasText: /^Perlu diisi\s*\d+$/ }).first().textContent());
    expect(Number(/(\d+)$/.exec(tab)?.[1])).toBe(dariBeranda);
    await context.close();
  });
}

test('V5 jam perangkat 05.40, 08.40, 11.40 (jam server 08.40): beranda dan Hari ini memberi jawaban identik', async ({ browser }) => {
  const hasil: Record<string, { beranda: string; kartu: string[] }> = {};
  for (const [nama, jam] of [['0540', '2026-12-10T05:40:00+07:00'], ['0840', '2026-12-10T08:40:00+07:00'], ['1140', '2026-12-10T11:40:00+07:00']] as const) {
    const { context, page } = await buka(browser, 'guru013', HP);
    await context.clock.setFixedTime(new Date(jam));
    await kunciJamServer(page);
    await pergi(page, '/');
    const beranda = (await barisPerluTindakan(page).allTextContents()).map(teks).join(' | ');
    await pergi(page, '/hari-ini');
    const kartu = (await page.locator('a[href^="/sesi/"]').allTextContents()).map(teks);
    hasil[nama] = { beranda, kartu };
    await context.close();
  }
  expect(hasil['0540']).toEqual(hasil['0840']);
  expect(hasil['1140']).toEqual(hasil['0840']);
});

test('V6/R2-1 /izin: Tolak terlihat langsung, catatan opsional (maks 300), Tidak jadi tidak mengirim, catatan satu siswa tidak terbawa ke siswa lain', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  const kiriman: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET' && r.url().includes('/leave-requests')) kiriman.push(`${r.method()} ${r.url().split('/api/v1')[1]}`);
  });
  await pergi(page, '/izin');
  const tolak = page.locator('main table').getByRole('button', { name: /^Tolak / });
  expect(await tolak.count(), 'Tolak terlihat langsung tanpa menu').toBeGreaterThanOrEqual(2);
  await expect(page.getByRole('button', { name: /^Lainnya untuk / })).toHaveCount(0);

  // Tolak siswa A, tulis catatan, Tidak jadi: tidak ada kiriman; buka siswa B: kotak kosong.
  await tolak.nth(0).click();
  const tanya = page.getByRole('alertdialog');
  await expect(tanya).toBeVisible();
  const kotak = tanya.getByRole('textbox');
  await expect(kotak).toHaveAttribute('maxlength', '300');
  expect(await kotak.evaluate((el) => (el as HTMLTextAreaElement).required)).toBe(false);
  await expect(tanya.getByRole('button', { name: 'Ya, tolak' })).toBeEnabled();
  await kotak.fill('Catatan untuk siswa A saja');
  await tanya.getByRole('button', { name: 'Tidak jadi' }).click();
  await expect(tanya).toHaveCount(0);
  expect(kiriman, 'Tidak jadi tidak mengirim apa pun').toEqual([]);
  await tolak.nth(1).click();
  await expect(page.getByRole('alertdialog').getByRole('textbox')).toHaveValue('');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Tidak jadi' }).click();

  // Jalur yang sebenarnya terjadi di R2-1: KONFIRMASI A dengan catatan, lalu buka B: kotak harus kosong dan B tersimpan tanpa catatan A.
  const namaA = (await tolak.nth(0).getAttribute('aria-label'))!.replace(/^Tolak /, '');
  const namaB = (await tolak.nth(1).getAttribute('aria-label'))!.replace(/^Tolak /, '');
  await tolak.nth(0).click();
  await page.getByRole('alertdialog').getByRole('textbox').fill('Catatan untuk siswa A saja');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Ya, tolak' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  const tolakB = page.locator('main table').getByRole('button', { name: `Tolak ${namaB}` });
  await tolakB.click();
  await expect(page.getByRole('alertdialog').getByRole('textbox'), 'R2-1: catatan A tidak terbawa ke B').toHaveValue('');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Ya, tolak' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  const q = (n: string) => n.replace(/'/g, "''");
  const dari = `from leave_requests l join enrollments e on e.id=l.enrollment_id join students s on s.id=e.student_id`;
  await expect.poll(() => sql(`select count(*) ${dari} where s.name='${q(namaA)}' and l.status='rejected' and l.decision_note='Catatan untuk siswa A saja'`)).toBe('1');
  expect(sql(`select count(*) ${dari} where s.name='${q(namaB)}' and l.status='rejected' and coalesce(l.decision_note,'')=''`), 'R2-1: izin B tersimpan tanpa catatan A').toBe('1');
  // Kembalikan dua izin itu ke menunggu (basis data sekali pakai) supaya tes ini bisa diulang. Jam API digeser, jadi 'sekarang' diambil dari keputusan terakhir.
  sql(`update leave_requests l set status='pending', decided_by=null, decided_at=null, decision_note=null from enrollments e join students s on s.id=e.student_id where e.id=l.enrollment_id and s.name in ('${q(namaA)}','${q(namaB)}') and l.status='rejected' and l.decided_at > (select max(x.decided_at) from leave_requests x where x.school_id=l.school_id) - interval '1 minute'`);
  expect(kiriman.filter((k) => k.startsWith('POST') || k.startsWith('PUT') || k.startsWith('PATCH')).length).toBe(2);
  await context.close();
});

test('V6 /izin: Batalkan izin meminta konfirmasi dan Tidak jadi tidak membatalkan; di 390 px dialog bisa dipakai', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  let kiriman = 0;
  page.on('request', (r) => {
    if (r.method() !== 'GET' && r.url().includes('/leave-requests')) kiriman += 1;
  });
  await pergi(page, '/izin');
  await page.getByRole('button', { name: /^Disetujui/ }).first().click();
  await siap(page);
  const batal = page.getByRole('button', { name: /^Batalkan izin / }).first();
  await expect(batal).toBeVisible();
  await batal.click();
  const tanya = page.getByRole('alertdialog');
  await expect(tanya.getByRole('button', { name: 'Ya, batalkan izin' })).toBeVisible();
  await tanya.getByRole('button', { name: 'Tidak jadi' }).click();
  expect(kiriman).toBe(0);
  await context.close();

  const hp = await buka(browser, 'kepsek', HP);
  await pergi(hp.page, '/izin');
  const t = hp.page.getByRole('button', { name: /^Tolak / }).first();
  await t.tap();
  const d = hp.page.getByRole('alertdialog');
  await expect(d).toBeVisible();
  const axe = await new AxeBuilder({ page: hp.page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  const geser = await hp.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(geser).toBeLessThanOrEqual(0);
  await d.getByRole('button', { name: 'Tidak jadi' }).tap();
  await hp.context.close();
});

test('V7 /izin: tabel di 1280x800 dan 1280x720, kartu di 1279 dan 1024; kolom Tindakan maks 2 tombol; klip di kolom Alasan', async ({ browser }) => {
  for (const [w, h, bentuk] of [[1280, 800, 'tabel'], [1280, 720, 'tabel'], [1440, 900, 'tabel'], [1279, 800, 'kartu'], [1024, 768, 'kartu']] as const) {
    const { context, page } = await buka(browser, 'kepsek', { w, h });
    await pergi(page, '/izin');
    const tabel = await page.locator('main table').first().isVisible().catch(() => false);
    expect(tabel ? 'tabel' : 'kartu', `${w}x${h}`).toBe(bentuk);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `geser halaman ${w}`).toBeLessThanOrEqual(0);
    if (tabel) {
      const info = await page.locator('main table tbody tr').evaluateAll((trs) =>
        trs.map((tr) => ({
          tindakan: [...(tr.querySelector('td:last-child')?.querySelectorAll('button') ?? [])].filter((b) => b.getBoundingClientRect().width > 1).length,
          klipDiAlasan: tr.querySelectorAll('td')[1]?.querySelectorAll('button[aria-label^="Lihat lampiran"]').length ?? 0,
          klipDiTindakan: tr.querySelector('td:last-child')?.querySelectorAll('button[aria-label^="Lihat lampiran"]').length ?? 0,
          tinggi: tr.getBoundingClientRect().height,
        })),
      );
      expect(info.length).toBeGreaterThan(0);
      for (const i of info) {
        expect(i.tindakan).toBeLessThanOrEqual(2);
        expect(i.klipDiTindakan).toBe(0);
      }
      expect(info.some((i) => i.klipDiAlasan === 1), 'ada izin ber-lampiran dengan klip di kolom Alasan').toBe(true);
    }
    await context.close();
  }
});

// UIX-02 L6/L7: tab status jadi lapisan sendiri (garis bawah) dan bilah alat satu baris mulai 1280 px.
test('Bilah alat /izin (UIX-02): tab satu baris <=40 px di atas bilah alat satu baris <=56 px, di 1280 dan 1440', async ({ browser }) => {
  for (const w of [1280, 1440]) {
    const { context, page } = await buka(browser, 'kepsek', { w, h: 900 });
    await pergi(page, '/izin');
    const r = await page.evaluate(() => {
      const main = document.querySelector('main') as HTMLElement;
      const batas = main.querySelector('table')!.getBoundingClientRect().top;
      const kotak = (el: Element) => el.getBoundingClientRect();
      const tampak = (el: Element) => kotak(el).width >= 12 && kotak(el).height > 0 && !el.closest('table') && !el.closest('[role="dialog"]') && kotak(el).bottom <= batas + 1;
      const tab = [...main.querySelectorAll('[role="group"]:has(> button[aria-pressed])')].filter(tampak);
      const isian = [...main.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, [role="combobox"], button[aria-haspopup]')].filter(tampak);
      const atas = isian.map((c) => kotak(c).top + kotak(c).height / 2).sort((x, y) => x - y);
      const baris = atas.reduce<number[]>((acc, t) => (acc.length === 0 || t - acc[acc.length - 1]! > 12 ? [...acc, t] : acc), []).length;
      // Bilah = leluhur terdekat yang memuat semua isian dan tidak memuat tab.
      let bilah = isian[0]!.parentElement!;
      while (bilah.parentElement && !isian.every((i) => bilah.contains(i))) bilah = bilah.parentElement;
      while (bilah.parentElement && !bilah.parentElement.contains(tab[0]!) && bilah.parentElement !== main) bilah = bilah.parentElement;
      return {
        tab: tab.length,
        tinggiTab: Math.max(0, ...[...(tab[0]?.querySelectorAll('button') ?? [])].map((b) => kotak(b).height)),
        isian: isian.length,
        baris,
        tinggiBilah: kotak(bilah).height,
        tabDiAtas: tab[0] ? kotak(tab[0]).bottom <= Math.min(...isian.map((c) => kotak(c).top)) + 1 : false,
      };
    });
    test.info().annotations.push({ type: 'bilah', description: `${w}: ${JSON.stringify(r)}` });
    expect(r.tab, `${w}: tab status ${JSON.stringify(r)}`).toBe(1);
    expect(Math.round(r.tinggiTab), `${w}: tab <= 40 px ${JSON.stringify(r)}`).toBeLessThanOrEqual(40);
    expect(r.isian, `${w}: cari, Jenis, Waktu ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(3);
    expect(r.baris, `${w}: bilah satu baris ${JSON.stringify(r)}`).toBe(1);
    expect(Math.round(r.tinggiBilah), `${w}: bilah <= 56 px (+1 px garis) ${JSON.stringify(r)}`).toBeLessThanOrEqual(57);
    expect(r.tabDiAtas, `${w}: tab di atas bilah ${JSON.stringify(r)}`).toBe(true);
    await context.close();
  }
});

// UIX-02 B3 (putaran 1): dengan isian Jurusan bilah alat /rekap pecah dua baris (101 px) di 1440. Data demo tidak berjurusan,
// jadi stream ditambahkan ke jawaban API di peramban; kalimat cakupan berkas harus tetap terbaca pembaca layar.
test('Bilah alat /rekap dengan Jurusan (UIX-02 L7): satu baris <=56 px di 1366 dan 1440, cakupan berkas tetap disebut', async ({ browser }) => {
  for (const w of [1366, 1440]) {
    const { context, page } = await buka(browser, 'kepsek', { w, h: 900 });
    await page.route('**/api/v1/reports/attendance/classes*', async (route) => {
      const response = await route.fetch();
      const json = (await response.json()) as { items: Record<string, unknown>[] };
      json.items = json.items.map((c, i) => ({ ...c, stream: i % 2 ? 'ipa' : 'ips' }));
      await route.fulfill({ response, json });
    });
    await pergi(page, '/rekap');
    const main = page.locator('main');
    const jurusan = main.getByRole('combobox', { name: 'Jurusan' });
    await expect(jurusan).toBeVisible();
    await expect(main.getByText('Berkas untuk semua rombel.')).toHaveCount(1);
    const tinggi = await jurusan.evaluate((el) => {
      let bilah: Element | null = el;
      while (bilah && !bilah.querySelector('input[type="search"]')) bilah = bilah.parentElement;
      return bilah ? bilah.getBoundingClientRect().height : -1;
    });
    expect(Math.round(tinggi), `${w}: tinggi bilah`).toBeGreaterThan(0);
    expect(Math.round(tinggi), `${w}: bilah <= 56 px (+1 px garis)`).toBeLessThanOrEqual(57);
    await context.close();
  }
});

test('TPPK: membuka beranda anggota (kepsek) tidak menambah audit tppk.reports_listed dan tidak memanggil /tppk/reports', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  const panggilan: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/tppk/')) panggilan.push(`${r.method()} ${r.url().split('/api/v1')[1]}`);
  });
  const sebelum = sql(`select count(*) from audit_logs where action='tppk.reports_listed'`);
  for (let i = 0; i < 4; i++) await pergi(page, '/');
  await page.waitForTimeout(1500);
  const sesudah = sql(`select count(*) from audit_logs where action='tppk.reports_listed'`);
  expect(sesudah).toBe(sebelum);
  expect(panggilan.filter((p) => p.includes('/tppk/reports'))).toEqual([]);
  await context.close();
});

test('Sesi terkunci (guru013): tanpa tombol kirim/ubah, ada "Ajukan koreksi"; API menolak kiriman (SESSION_LOCKED); HP dan laptop', async ({ browser }) => {
  const id = sql(
    `select s.id from attendance_sessions s join "user" u on u.id=s.teacher_id where u.email='guru013@${DOMAIN}' and s.school_date='2026-12-10' and s.status='locked' order by s.created_at limit 1`,
  );
  expect(id, 'ada sesi terkunci pada data uji (SQL: status=locked)').toMatch(/^[0-9a-f-]{36}$/);
  for (const layar of [HP, LAPTOP]) {
    const { context, page, galat } = await buka(browser, 'guru013', layar);
    await kunciJamServer(page);
    await pergi(page, `/sesi/${id}`);
    await expect(page.getByRole('button', { name: /Periksa dan kirim|Simpan presensi di HP|Semua hadir/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Ajukan koreksi/ }).or(page.getByRole('link', { name: /Ajukan koreksi/ })).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(galat).toEqual([]);
    // API juga menolak, bukan hanya tombolnya yang disembunyikan; jumlah tanda tidak berubah.
    const sekolah = sql(`select school_id from attendance_sessions where id='${id}'`);
    const tanda = () => sql(`select count(*) from attendance_marks where session_id='${id}'`);
    const sebelum = tanda();
    const kirim = await context.request.post(`${BASE}/api/v1/sessions/${id}/submit`, {
      headers: { 'X-School-Id': sekolah, 'Idempotency-Key': crypto.randomUUID(), Origin: BASE },
      data: { exceptions: [] },
    });
    expect(kirim.status()).toBe(409);
    expect(await kirim.text()).toContain('SESSION_LOCKED');
    expect(tanda()).toBe(sebelum);
    await context.close();
  }
});

test('V2 jalan keluar: dari "2 sesi terlewat" guru bisa membuka sesinya dan mengajukan koreksi', async ({ browser }) => {
  const { context, page } = await buka(browser, 'guru014', HP);
  await kunciJamServer(page);
  await pergi(page, '/');
  await page.getByRole('link', { name: /Lihat sesi/ }).first().tap();
  await siap(page);
  if (!new URL(page.url()).pathname.startsWith('/sesi/')) {
    // Lebih dari satu sesi terlewat: tautan menuju daftar Hari ini; buka yang bertanda "Tidak diisi".
    await page.getByRole('link', { name: /Tidak diisi|Terlewat/ }).first().tap();
    await siap(page);
  }
  expect(new URL(page.url()).pathname).toMatch(/^\/sesi\//);
  await expect(page.getByRole('button', { name: /Ajukan koreksi/ }).or(page.getByRole('link', { name: /Ajukan koreksi/ })).first()).toBeVisible();
  await context.close();
});
