import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { WEB_URL } from './env';

/**
 * UIX-01 T9 (qa): memeriksa kriteria penerimaan Given-When-Then dan butir B1-B9 yang TIDAK dicakup pengukur kepadatan.
 * Dipakai bersama playwright.verif.config.ts; butuh data demo SMK Contoh (basis data lokal sekali pakai) dan UKUR_PASSWORD.
 * Angka mentah ditulis ke UKUR_OUT (bawaan test-results/verifikasi.json); tidak ada kata sandi yang ditulis ke berkas.
 */

const BASE = process.env.UKUR_URL ?? WEB_URL;
const OUT = process.env.UKUR_OUT ?? path.resolve(import.meta.dirname, '..', 'test-results', 'verifikasi.json');
const SHOTS = process.env.UKUR_SHOTS;
const DOMAIN = process.env.UKUR_DOMAIN ?? 'smk-contoh.test';
const LAPTOP = { w: 1440, h: 900 };
const HP = { w: 390, h: 844 };
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
function simpan(kunci: string, nilai: Json) {
  let semua: Record<string, Json> = {};
  try {
    semua = JSON.parse(fs.readFileSync(OUT, 'utf8')) as Record<string, Json>;
  } catch {
    // belum ada
  }
  semua[kunci] = nilai;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, `${JSON.stringify(semua, null, 1)}\n`);
}

type State = Awaited<ReturnType<BrowserContext['storageState']>>;
const sesi = new Map<string, State>();
async function masuk(browser: Browser, akun: string): Promise<State> {
  const email = `${akun}@${DOMAIN}`;
  const ada = sesi.get(email);
  if (ada) return ada;
  const password = process.env.UKUR_PASSWORD;
  if (!password) throw new Error('UKUR_PASSWORD belum diisi.');
  const context = await browser.newContext({ baseURL: BASE, locale: 'id-ID' });
  const page = await context.newPage();
  await page.goto('/masuk');
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Kata sandi').fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/masuk'), { timeout: 90_000 });
  const state = await context.storageState();
  await context.close();
  sesi.set(email, state);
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
    deviceScaleFactor: phone ? 2 : 1,
    colorScheme: scheme,
  });
  const page = await context.newPage();
  const galat: string[] = [];
  page.on('console', (m) => m.type() === 'error' && galat.push(m.text().slice(0, 200)));
  page.on('pageerror', (e) => galat.push(e.message.slice(0, 200)));
  // UKUR_JAM (ISO): jam API yang digeser (FAKE_NOW). Header Date jawaban /attendance/today ikut jam itu; tanpa ini header berjam nyata.
  const jam = process.env.UKUR_JAM;
  if (jam) {
    await page.route('**/api/v1/attendance/today*', async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, headers: { ...res.headers(), date: new Date(jam).toUTCString() } });
    });
  }
  return { context, page, galat };
}

async function siap(page: Page) {
  await page.locator('main').first().waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForFunction(() => document.querySelectorAll('.animate-pulse, [aria-busy="true"]').length === 0, undefined, { timeout: 60_000 });
  await page.waitForTimeout(700);
}

/** Buka dua kali: yang pertama memanaskan kompilasi `next dev`. */
async function pergi(page: Page, url: string) {
  await page.goto(url);
  await siap(page);
  await page.goto('about:blank');
  await page.goto(url);
  await siap(page);
}

const foto = async (page: Page, nama: string) => {
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, `${nama}.png`) });
  }
};

const teks = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

// ---------- Beranda ----------

for (const [akun, layar, nama] of [
  ['guru014', HP, 'guru-hp'],
  ['guru014', LAPTOP, 'guru-laptop'],
  ['guru019', HP, 'guru-wali-hp'],
  ['kepsek', LAPTOP, 'kepsek-laptop'],
  ['kepsek', HP, 'kepsek-hp'],
  ['wakasek', LAPTOP, 'wakasek-laptop'],
] as const) {
  test(`beranda ${nama}: perlu tindakan, maksimal 6 pintasan, tanpa daftar 40 tautan`, async ({ browser }) => {
    const { context, page, galat } = await buka(browser, akun, layar);
    await pergi(page, '/');
    const h1 = teks(await page.locator('h1').first().textContent());
    const perluTindakan = page.getByRole('heading', { name: 'Perlu tindakan' });
    const judulJumlah = await perluTindakan.count();
    const kotak = judulJumlah ? await perluTindakan.first().boundingBox() : null;
    const baris = await page.locator('main ul[aria-label="Perlu tindakan"] > li').evaluateAll((els) => els.map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()));
    const pintasan = await page.locator('main nav[aria-label="Menu"] a').count();
    const semuaTautan = await page.locator('main a[href]').count();
    const tautanTerlihatTanpaGulir = await page.locator('main a[href]').evaluateAll((els, vh) => els.filter((a) => a.getBoundingClientRect().bottom <= vh && a.getBoundingClientRect().top >= 0 && a.getBoundingClientRect().width > 1).length, layar.h);
    const rowAksiTerlihat = await page.locator('main ul[aria-label="Perlu tindakan"] > li a').evaluateAll(
      (els, vh) => els.map((a) => ({ t: (a.textContent ?? '').trim(), bawah: Math.round(a.getBoundingClientRect().bottom), terlihat: a.getBoundingClientRect().bottom <= vh })),
      layar.h,
    );
    const mbgKartu = await page.getByText('MBG hari ini').count();
    const bannerBaru = await page.getByRole('button', { name: 'Mengerti' }).count();
    const tinggiHalaman = await page.evaluate(() => document.querySelector('main')?.getBoundingClientRect().height ?? 0);
    await foto(page, `beranda-${nama}`);
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    simpan(`beranda|${nama}`, {
      h1,
      judulPerluTindakan: judulJumlah,
      judulAtas: kotak ? Math.round(kotak.y) : null,
      baris,
      rowAksiTerlihat,
      pintasan,
      semuaTautan,
      tautanTerlihatTanpaGulir,
      mbgKartu,
      pengumumanBaruAda: bannerBaru > 0,
      tinggiHalaman: Math.round(tinggiHalaman),
      axe: violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length}`),
      galat,
    });
    expect.soft(h1, 'heading Halo').toMatch(/^Halo, /);
    expect.soft(judulJumlah, 'tepat satu blok Perlu tindakan').toBe(1);
    expect.soft(pintasan, 'pintasan <= 6').toBeLessThanOrEqual(6);
    expect.soft(mbgKartu, 'kartu MBG hari ini dihapus').toBe(0);
    expect.soft(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').length, 'axe').toBe(0);
    expect.soft(galat, 'galat konsol').toEqual([]);
    await context.close();
  });
}

test('beranda guru: tanpa sesi hari ini punya jalan keluar, bukan buntu', async ({ browser }) => {
  const { context, page } = await buka(browser, 'guru014', HP);
  await page.route('**/api/v1/attendance/today*', async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as { sessions: unknown[] };
    await route.fulfill({ response: res, json: { ...body, sessions: [] } });
  });
  await pergi(page, '/');
  const isi = teks(await page.locator('main').innerText());
  const tautan = await page.locator('main ul[aria-label="Perlu tindakan"] a, main a:has-text("Buka Presensi kelas")').count();
  simpan('beranda|guru-tanpa-sesi', { ada: /Tidak ada sesi mengajar hari ini/.test(isi), jalanKeluar: tautan });
  expect.soft(isi).toMatch(/Tidak ada sesi mengajar hari ini/);
  expect.soft(tautan).toBeGreaterThan(0);
  await foto(page, 'beranda-guru-tanpa-sesi-hp');
  await context.close();
});

test('beranda: satu sumber gagal tidak menyembunyikan yang lain; semua gagal = galat dengan Muat ulang', async ({ browser }) => {
  const sebagian = await buka(browser, 'kepsek', LAPTOP);
  await sebagian.page.route('**/api/v1/leave-requests*', (route) => route.fulfill({ status: 500, json: { error: 'x' } }));
  await pergi(sebagian.page, '/');
  const isiSebagian = teks(await sebagian.page.locator('main').innerText());
  await foto(sebagian.page, 'beranda-sebagian-gagal');
  await sebagian.context.close();

  const semua = await buka(browser, 'guru014', LAPTOP);
  await semua.page.route('**/api/v1/attendance/today*', (route) => route.fulfill({ status: 500, json: { error: 'x' } }));
  await pergi(semua.page, '/');
  const isiSemua = teks(await semua.page.locator('main').innerText());
  const muatUlang = await semua.page.getByRole('button', { name: /Coba lagi|Muat ulang/ }).count();
  await foto(semua.page, 'beranda-semua-gagal');
  await semua.context.close();

  const memuat = await buka(browser, 'guru014', LAPTOP);
  await memuat.page.route('**/api/v1/attendance/today*', async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.continue();
  });
  await memuat.page.goto('/');
  await memuat.page.locator('main').first().waitFor();
  await memuat.page.waitForTimeout(1200);
  const kerangka = await memuat.page.locator('.animate-pulse').count();
  const polos = await memuat.page.locator('main').getByText(/^Memuat/).count();
  await memuat.context.close();

  simpan('beranda|keadaan', { sebagianGagal: isiSebagian.slice(0, 400), semuaGagal: isiSemua.slice(0, 400), tombolCobaLagi: muatUlang, kerangkaSaatMemuat: kerangka, memuatPolos: polos });
  expect.soft(isiSebagian, 'sumber lain tetap tampil').toMatch(/sesi/i);
  expect.soft(isiSebagian, 'sumber gagal disebut').toMatch(/Sebagian belum bisa dimuat/);
  expect.soft(muatUlang, 'tombol coba lagi saat semua gagal').toBeGreaterThan(0);
  expect.soft(kerangka, 'kerangka saat memuat').toBeGreaterThan(0);
  expect.soft(polos, 'tidak ada Memuat polos').toBe(0);
});

// ---------- Izin ----------

test('izin: D2/D6/D4, K5 (maks 2 tombol di kolom Tindakan) dan Tolak bisa dipakai dengan papan ketik', async ({ browser }) => {
  const { context, page, galat } = await buka(browser, 'kepsek', LAPTOP);
  await pergi(page, '/izin');
  await page.getByRole('button', { name: /^Semua\b/ }).click();
  await siap(page);
  const tbl = page.locator('main table').first();
  const baris = tbl.locator('tbody tr');
  const jumlahBaris = await baris.count();
  const info = await baris.evaluateAll((trs) =>
    trs.map((tr) => ({
      teks: (tr.textContent ?? '').replace(/\s+/g, ' ').trim(),
      tombol: [...tr.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 1).map((b) => `${(b.textContent ?? '').trim() || '(ikon)'}|${b.getAttribute('aria-label') ?? ''}|h${Math.round(b.getBoundingClientRect().height)}`),
      // K5 (keputusan pemilik): yang dibatasi 2 adalah kolom Tindakan (sel terakhir); klip lampiran ada di kolom Alasan.
      tombolTindakan: [...(tr.querySelector('td:last-child')?.querySelectorAll('button') ?? [])].filter((b) => b.getBoundingClientRect().width > 1).length,
      tinggi: Math.round(tr.getBoundingClientRect().height),
    })),
  );
  const hitungan = teks(await page.locator('main').innerText()).match(/\d+ dari \d+ izin/g) ?? [];
  const kepala = await tbl.locator('thead th').allTextContents();
  const punyaDiajukan = info.filter((r) => /Diajukan/.test(r.teks)).length;
  await foto(page, 'izin-semua-laptop');
  // Izin yang ditolak ada di halaman berikutnya dari tab Semua: pindah ke segmen Ditolak.
  await page.getByRole('button', { name: /^Ditolak/ }).first().click().catch(() => undefined);
  await page.getByRole('radio', { name: /^Ditolak/ }).first().click({ timeout: 1500 }).catch(() => undefined);
  await siap(page);
  const ditolak = (
    await page.locator('main table tbody tr').evaluateAll((trs) => trs.map((tr) => ({ teks: (tr.textContent ?? '').replace(/\s+/g, ' ').trim() })))
  ).filter((r) => /Ditolak/.test(r.teks));
  await foto(page, 'izin-ditolak-laptop');
  const ditolakCatatan = ditolak.filter((r) => /Catatan:/.test(r.teks)).length;
  const maksTombol = Math.max(0, ...info.map((r) => r.tombolTindakan));

  // Papan ketik: Tolak terlihat langsung, Enter membuka dialog konfirmasi, Escape menutupnya dan fokus kembali ke tombol.
  await page.getByRole('button', { name: /^Menunggu/ }).first().click();
  await siap(page);
  const lainnya = await page.getByRole('button', { name: /^Lainnya untuk / }).count();
  const tolak = page.locator('main table').getByRole('button', { name: /^Tolak / }).first();
  await tolak.focus();
  await page.keyboard.press('Enter');
  const tanya = page.getByRole('alertdialog');
  await expect(tanya).toBeVisible({ timeout: 5000 });
  const judulDialog = teks(await tanya.getByRole('heading').first().textContent());
  const fokusDalamDialog = await page.evaluate(() => Boolean(document.activeElement?.closest('[role="alertdialog"]')));
  await page.keyboard.press('Escape');
  await expect(tanya).toHaveCount(0);
  await page.waitForTimeout(300);
  const kembali = await tolak.evaluate((el) => el === document.activeElement);
  const papanKetik: Json = { judulDialog, fokusDalamDialog, fokusKembaliKeTolak: kembali, tombolLainnya: lainnya };
  expect.soft(fokusDalamDialog, 'fokus masuk ke dialog').toBe(true);
  expect.soft(kembali, 'fokus kembali ke tombol Tolak').toBe(true);
  expect.soft(lainnya, 'tidak ada menu Lainnya pada baris menunggu').toBe(0);
  simpan('izin|semua-laptop', {
    jumlahBaris,
    kepala,
    hitungan,
    barisDenganDiajukan: punyaDiajukan,
    ditolak: ditolak.length,
    ditolakDenganCatatan: ditolakCatatan,
    contohDitolak: ditolak.slice(0, 2).map((r) => r.teks.slice(0, 260)),
    contohMenunggu: info.filter((r) => /Menunggu/.test(r.teks)).slice(0, 2).map((r) => r.teks.slice(0, 260)),
    maksTombolPerBaris: maksTombol,
    tombolContoh: info.slice(0, 6).map((r) => r.tombol),
    papanKetik,
    galat,
  });
  expect.soft(punyaDiajukan, 'D2: baris menyebut diajukan kapan').toBeGreaterThan(0);
  expect.soft(ditolakCatatan, 'D6: izin ditolak menampilkan catatan').toBeGreaterThan(0);
  expect.soft(maksTombol, 'K5: maksimal 2 tombol terlihat').toBeLessThanOrEqual(2);
  expect.soft(hitungan.length, 'D4: hitungan n dari m').toBeGreaterThan(0);
  await context.close();
});

test('izin: izin menunggu ber-lampiran: klip di kolom Alasan, kolom Tindakan hanya Setujui dan Tolak', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  await pergi(page, '/izin');
  const baris = page.locator('main table tbody tr').filter({ has: page.getByRole('button', { name: /^Lihat lampiran / }) });
  const berlampiran = await baris.count();
  expect(berlampiran, 'harus ada izin menunggu ber-lampiran di data uji').toBeGreaterThan(0);
  const temuan: Json[] = [];
  for (let i = 0; i < berlampiran; i++) {
    const tr = baris.nth(i);
    // Kolom: Siswa (th), Jenis, Alasan, Status, Tindakan.
    const klip = tr.locator('td').nth(1).getByRole('button', { name: /^Lihat lampiran / });
    await expect(klip).toHaveCount(1);
    const tindakan = tr.locator('td').last().getByRole('button');
    const nama = await tindakan.evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? ''));
    const kotakKlip = await klip.boundingBox();
    temuan.push({ nama, klipLebar: Math.round(kotakKlip?.width ?? 0), klipTinggi: Math.round(kotakKlip?.height ?? 0), tinggiBaris: Math.round((await tr.boundingBox())?.height ?? 0) });
    expect.soft(nama.length, 'kolom Tindakan maks 2 tombol').toBeLessThanOrEqual(2);
    expect.soft(nama.join('|')).toMatch(/^Setujui .+\|Tolak .+/);
    expect.soft(kotakKlip?.height ?? 0, 'klip minimal 36 px').toBeGreaterThanOrEqual(36);
    expect.soft(kotakKlip?.width ?? 0, 'klip minimal 36 px').toBeGreaterThanOrEqual(36);
  }
  await foto(page, 'izin-menunggu-berlampiran');
  await context.close();

  // Di bawah 1280 px: kartu, dengan tombol "Lihat lampiran" bertulisan.
  const sempit = await buka(browser, 'kepsek', { w: 1024, h: 768 });
  await pergi(sempit.page, '/izin');
  const diKartu = sempit.page.locator('main li').getByRole('button', { name: /^Lihat lampiran / });
  const kartuBerlampiran = await diKartu.count();
  expect.soft(kartuBerlampiran, 'kartu < 1280 punya tombol lampiran').toBe(berlampiran);
  if (kartuBerlampiran > 0) await expect.soft(diKartu.first()).toContainText('Lihat lampiran');
  await sempit.context.close();
  simpan('izin|berlampiran', { berlampiran, kartuBerlampiran, temuan });
});

test('izin: toolbar dan tampilan di 1280, 1360, 1440; tabel vs kartu', async ({ browser }) => {
  const hasil: Record<string, Json> = {};
  for (const w of [1024, 1280, 1359, 1360, 1440]) {
    const { context, page } = await buka(browser, 'kepsek', { w, h: 900 });
    await pergi(page, '/izin');
    await page.getByRole('button', { name: /^Semua\b/ }).click();
    await siap(page);
    const tabel = await page.locator('main table').first().isVisible().catch(() => false);
    const lebih = await page.evaluate(() => (document.scrollingElement?.scrollWidth ?? 0) - (document.scrollingElement?.clientWidth ?? 0));
    const terpotong = tabel
      ? await page.evaluate(() => {
          const t = document.querySelector('main table');
          const w = t?.parentElement;
          return w ? w.scrollWidth - w.clientWidth : 0;
        })
      : null;
    const baris = await page.evaluate(() => {
      const t = document.querySelector('main table tbody tr');
      return t ? Math.round(t.getBoundingClientRect().height) : null;
    });
    hasil[String(w)] = { bentuk: tabel ? 'tabel' : 'kartu', geserHalaman: lebih, gulirDalamTabel: terpotong, tinggiBaris: baris };
    await foto(page, `izin-${w}`);
    await context.close();
  }
  simpan('izin|lebar', hasil);
  for (const w of ['1280', '1360', '1440']) expect.soft((hasil[w] as { geserHalaman: number }).geserHalaman).toBeLessThanOrEqual(0);
});

test('izin B2: daftar gagal dimuat tidak berbohong "0" atau "tidak ada siswa izin"', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  await page.route('**/api/v1/leave-requests*', (route) => (route.request().method() === 'GET' ? route.fulfill({ status: 500, json: { error: 'x' } }) : route.continue()));
  await page.goto('/izin');
  await page.locator('main').first().waitFor();
  await page.waitForTimeout(4000);
  const isi = teks(await page.locator('main').innerText());
  const cobaLagi = await page.getByRole('button', { name: /Coba lagi/ }).count();
  await foto(page, 'izin-galat');
  simpan('izin|galat', { isi: isi.slice(0, 500), cobaLagi, bilangTidakAdaSiswaIzin: /Tidak ada siswa yang izin hari ini/.test(isi) });
  expect.soft(cobaLagi).toBeGreaterThan(0);
  expect.soft(isi).not.toMatch(/Tidak ada siswa yang izin hari ini/);
  await context.close();
});

test('izin: Tolak terlihat langsung dan meminta konfirmasi dengan catatan opsional (K2); Tidak jadi tidak mengirim apa pun', async ({ browser }) => {
  // Tidak menekan "Ya, tolak": data uji dipakai tes lain.
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  let kiriman = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('/leave-requests')) kiriman += 1;
  });
  await pergi(page, '/izin');
  const tombol = page.locator('main table').getByRole('button', { name: /^Tolak / });
  const tolakTerlihat = await tombol.count();
  const lainnya = await page.getByRole('button', { name: /^Lainnya untuk / }).count();
  await tombol.first().click();
  const tanya = page.getByRole('alertdialog');
  await expect(tanya).toBeVisible();
  const isian = tanya.getByRole('textbox');
  const batasHuruf = await isian.getAttribute('maxlength');
  const wajib = await isian.evaluate((el) => (el as HTMLTextAreaElement).required);
  const bisaTanpaCatatan = await tanya.getByRole('button', { name: 'Ya, tolak' }).isEnabled();
  await foto(page, 'izin-tolak-dialog');
  await tanya.getByRole('button', { name: 'Tidak jadi' }).click();
  await expect(tanya).toHaveCount(0);
  simpan('izin|tolak', { tombolTolakTerlihatLangsung: tolakTerlihat, tombolLainnya: lainnya, batasHuruf, catatanWajib: wajib, bisaTanpaCatatan, kirimanSetelahBatal: kiriman });
  expect.soft(tolakTerlihat).toBeGreaterThan(0);
  expect.soft(lainnya).toBe(0);
  expect.soft(batasHuruf).toBe('300');
  expect.soft(wajib).toBe(false);
  expect.soft(bisaTanpaCatatan).toBe(true);
  expect.soft(kiriman).toBe(0);
  await context.close();
});

// ---------- Rekap, sesi, hari ini ----------

test('rekap B3: galat punya Coba lagi, dan Coba lagi memulihkan', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  let gagal = true;
  await page.route('**/api/v1/reports/attendance/classes*', (route) => (gagal ? route.fulfill({ status: 500, json: { error: 'x' } }) : route.continue()));
  await page.goto('/rekap');
  await page.locator('main').first().waitFor();
  await page.waitForTimeout(4000);
  const tombol = page.getByRole('button', { name: /Coba lagi/ });
  const ada = await tombol.count();
  await foto(page, 'rekap-galat');
  let pulih = false;
  if (ada > 0) {
    gagal = false;
    await tombol.first().click();
    await siap(page);
    pulih = (await page.locator('main table tbody tr').count()) > 0;
  }
  simpan('rekap|galat', { tombolCobaLagi: ada, pulihSetelahCobaLagi: pulih });
  expect.soft(ada).toBeGreaterThan(0);
  expect.soft(pulih).toBe(true);
  await context.close();
});

test('rekap: n dari m, urutan awal, wali kelas panjang dipotong dengan title (B6), HP tanpa kolom di luar layar', async ({ browser }) => {
  const laptop = await buka(browser, 'kepsek', LAPTOP);
  await pergi(laptop.page, '/rekap');
  const teksHalaman = teks(await laptop.page.locator('main').innerText());
  const hitungan = teksHalaman.match(/\b\d+\s+dari\s+\d+\b[^\s]*\s?\S*/g)?.slice(0, 4) ?? [];
  const kepala = await laptop.page.locator('main table thead th').allTextContents();
  const urut = await laptop.page.locator('main table tbody tr').evaluateAll((trs) => trs.slice(0, 5).map((tr) => (tr.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 90)));
  const sel = await laptop.page.locator('main table tbody tr td:nth-child(2) *').evaluateAll((els) => els.filter((e) => e.children.length === 0 && (e.textContent ?? '').trim()).slice(0, 3).map((e) => ({ t: (e.textContent ?? '').trim(), title: e.closest('[title]')?.getAttribute('title') ?? null })));
  await laptop.context.close();

  const hp = await buka(browser, 'kepsek', HP);
  await pergi(hp.page, '/rekap');
  const hpUkur = await hp.page.evaluate(() => {
    const t = document.querySelector('main table');
    const w = t?.parentElement;
    return { tabel: Boolean(t), gulirDalam: w ? w.scrollWidth - w.clientWidth : 0, geserHalaman: (document.scrollingElement?.scrollWidth ?? 0) - (document.scrollingElement?.clientWidth ?? 0) };
  });
  await foto(hp.page, 'rekap-hp');
  await hp.context.close();
  simpan('rekap|isi', { hitungan, kepala, urutAwal: urut, selContoh: sel, hp: hpUkur });
  expect.soft(hitungan.length).toBeGreaterThan(0);
});

test('sesi B4/B9: axe tanpa label-content-name-mismatch; kelas tanpa siswa dijelaskan', async ({ browser }) => {
  const { context, page } = await buka(browser, 'guru013', HP);
  await page.goto('/hari-ini');
  await siap(page);
  const href = await page.locator('a[href^="/sesi/"]:not(:has-text("Terkirim"))').first().getAttribute('href');
  expect(href).toBeTruthy();
  await pergi(page, href!);
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const mismatch = violations.find((v) => v.id === 'label-content-name-mismatch');
  const serius = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`);
  await foto(page, 'sesi-hp');
  // nama aksesibel tetap memuat kata pertama yang terlihat (aturan "label in name")
  const contoh = await page.getByRole('button', { name: /Ketuk untuk mengubah\.$/ }).first().evaluate((el) => ({ nama: el.getAttribute('aria-label'), terlihat: (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) }));

  // B9: kelas tanpa siswa
  await page.route('**/api/v1/sessions/*', async (route) => {
    if (route.request().method() !== 'GET' || /\/(sync|submit|corrections)/.test(route.request().url())) return route.continue();
    const res = await route.fetch();
    const body = (await res.json()) as Record<string, unknown>;
    for (const key of Object.keys(body)) if (Array.isArray(body[key])) body[key] = [];
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(href!);
  await page.locator('main').first().waitFor();
  await page.waitForTimeout(3000);
  const kosong = teks(await page.locator('main').innerText());
  await foto(page, 'sesi-tanpa-siswa-hp');
  simpan('sesi|b4-b9', { axeSerius: serius, mismatch: Boolean(mismatch), contohTombol: contoh, tanpaSiswa: kosong.slice(0, 300) });
  expect.soft(Boolean(mismatch), 'B4').toBe(false);
  expect.soft(serius).toEqual([]);
  expect.soft(kosong, 'B9: ada penjelasan').toMatch(/belum (ada|punya) siswa|tidak ada siswa|kelas ini kosong/i);
  await context.close();
});

test('hari-ini B8: kepsek di HP, 101 sesi: ada filter/paginasi, tidak 11.000 px', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', HP);
  await pergi(page, '/hari-ini');
  await page.getByText('Semua sesi', { exact: true }).first().click();
  await siap(page);
  const ukur = await page.evaluate(() => {
    const main = document.querySelector('main');
    return {
      tinggi: Math.round(main?.getBoundingClientRect().height ?? 0),
      tautanSesi: document.querySelectorAll('main a[href^="/sesi/"]').length,
      tabFilter: [...document.querySelectorAll('main [role="tab"], main button[aria-pressed]')].map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()).slice(0, 8),
      paginasi: /Menampilkan|Muat lebih|Halaman/.test(main?.innerText ?? ''),
      geser: (document.scrollingElement?.scrollWidth ?? 0) - (document.scrollingElement?.clientWidth ?? 0),
    };
  });
  await foto(page, 'hari-ini-semua-hp');
  simpan('hari-ini|b8', ukur);
  expect.soft(ukur.tautanSesi, 'tidak menumpuk 101 kartu tanpa batas').toBeLessThan(60);
  await context.close();
});

test('hari-ini: guru melihat keadaan offline tanpa membuang data (jalan nyata)', async ({ browser }) => {
  const { context, page } = await buka(browser, 'guru014', HP);
  await pergi(page, '/hari-ini');
  await context.setOffline(true);
  await page.reload().catch(() => undefined);
  await page.waitForTimeout(3000);
  const isi = teks(await page.locator('body').innerText().catch(() => ''));
  simpan('hari-ini|offline', { isi: isi.slice(0, 300) });
  await context.setOffline(false);
  await context.close();
});

// ---------- Tanpa izin ----------

test('tanpa izin: guru membuka /izin /rekap /dasbor /staf; beranda guru tidak menawarkan halaman yang ditolak', async ({ browser }) => {
  const { context, page } = await buka(browser, 'guru014', LAPTOP);
  const hasil: Record<string, Json> = {};
  for (const alamat of ['/izin', '/rekap', '/dasbor', '/staf', '/notifikasi', '/tagihan']) {
    await page.goto(alamat);
    await page.waitForTimeout(2500);
    hasil[alamat] = { url: new URL(page.url()).pathname, teks: teks(await page.locator('main').first().innerText().catch(() => '')).slice(0, 140) };
  }
  simpan('tanpa-izin|guru014', hasil);
  await context.close();
});

// ---------- Sapuan halaman v3 lain ----------

test('sapuan regresi: halaman v3 lain (kepsek) laptop dan HP, terang dan gelap', async ({ browser }) => {
  test.setTimeout(900_000);
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  await pergi(page, '/');
  const semua = await page.locator('nav a[href^="/"]').evaluateAll((els) => [...new Set(els.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''))]);
  await context.close();
  const lima = new Set(['/', '/hari-ini', '/izin', '/rekap']);
  const daftar = semua.filter((h) => h && !lima.has(h.split('?')[0]!) && !h.startsWith('/keluar')).slice(0, 12);
  simpan('sapuan|daftar', daftar);
  const hasil: Record<string, Json> = {};
  for (const [layar, scheme] of [
    [LAPTOP, 'light'],
    [HP, 'light'],
    [LAPTOP, 'dark'],
  ] as const) {
    const c = await buka(browser, 'kepsek', layar, scheme);
    for (const alamat of daftar) {
      try {
        await c.page.goto(alamat);
        await siap(c.page);
        const before = c.galat.length;
        const lebih = await c.page.evaluate(() => (document.scrollingElement?.scrollWidth ?? 0) - (document.scrollingElement?.clientWidth ?? 0));
        const memuatPolos = await c.page.locator('main').getByText(/^Memuat/).count();
        const { violations } = await new AxeBuilder({ page: c.page }).withTags(TAGS).analyze();
        const kartuBersarang = await c.page.evaluate(() => [...document.querySelectorAll('main .card-surface')].filter((k) => k.parentElement?.closest('.card-surface')).length);
        hasil[`${alamat}|${layar.w}${scheme === 'dark' ? 'g' : ''}`] = {
          judul: teks(await c.page.locator('h1').first().textContent().catch(() => '')),
          geser: lebih,
          memuatPolos,
          kartuBersarang,
          axeSerius: violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`),
          galatKonsol: c.galat.slice(before > 0 ? 0 : 0).slice(0, 3),
        };
        c.galat.length = 0;
        if (alamat === daftar[0] || alamat === daftar[3]) await foto(c.page, `sapuan-${alamat.replace(/\W+/g, '_')}-${layar.w}${scheme}`);
      } catch (e) {
        hasil[`${alamat}|${layar.w}${scheme}`] = { galat: String(e).slice(0, 200) };
      }
    }
    await c.context.close();
  }
  simpan('sapuan|hasil', hasil);
});

test('sapuan guru: halaman yang bisa dibuka guru di HP', async ({ browser }) => {
  test.setTimeout(600_000);
  const c = await buka(browser, 'guru014', HP);
  await pergi(c.page, '/');
  const bar = await c.page.locator('nav a[href^="/"]').evaluateAll((els) => [...new Set(els.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''))]);
  const hasil: Record<string, Json> = { bar };
  for (const alamat of [...new Set([...bar, '/jadwal', '/pengaturan', '/izin/baru', '/kegiatan'])].filter((h) => h && h !== '/')) {
    try {
      await c.page.goto(alamat);
      await siap(c.page);
      const lebih = await c.page.evaluate(() => (document.scrollingElement?.scrollWidth ?? 0) - (document.scrollingElement?.clientWidth ?? 0));
      const { violations } = await new AxeBuilder({ page: c.page }).withTags(TAGS).analyze();
      hasil[alamat] = { url: new URL(c.page.url()).pathname, judul: teks(await c.page.locator('h1').first().textContent().catch(() => '')), geser: lebih, axeSerius: violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`) };
    } catch (e) {
      hasil[alamat] = { galat: String(e).slice(0, 200) };
    }
  }
  simpan('sapuan|guru-hp', hasil);
  await c.context.close();
});

// ---------- Temuan tambahan dari pengukur ----------

test('hari-ini Semua sesi (kepsek): kolom di luar tepi tabel di 1280/1440/1880?', async ({ browser }) => {
  const hasil: Record<string, Json> = {};
  for (const w of [1280, 1440, 1880]) {
    const { context, page } = await buka(browser, 'kepsek', { w, h: 900 });
    await pergi(page, '/hari-ini');
    await page.getByText('Semua sesi', { exact: true }).first().click();
    await siap(page);
    hasil[String(w)] = await page.evaluate(() => {
      const t = document.querySelector('main table');
      const wadah = t?.parentElement;
      const wr = wadah?.getBoundingClientRect();
      const th = [...(t?.querySelectorAll('thead th') ?? [])].map((c) => ({ t: (c.textContent ?? '').trim(), kanan: Math.round(c.getBoundingClientRect().right) }));
      return { wadahKanan: wr ? Math.round(wr.right) : null, scrollWidth: wadah?.scrollWidth ?? 0, clientWidth: wadah?.clientWidth ?? 0, kolom: th };
    });
    await foto(page, `hari-ini-semua-${w}`);
    await context.close();
  }
  simpan('hari-ini|semua-kolom', hasil);
});

test('W4: paragraf yang melebihi 70 karakter di 1880 px', async ({ browser }) => {
  const hasil: Record<string, Json> = {};
  for (const [akun, url] of [
    ['guru014', '/hari-ini'],
    ['guru013', 'sesi'],
    ['kepsek', '/rekap'],
    ['guru014', '/'],
  ] as const) {
    const { context, page } = await buka(browser, akun, { w: 1880, h: 1000 });
    let alamat: string = url;
    if (url === 'sesi') {
      await page.goto('/hari-ini');
      await siap(page);
      alamat = (await page.locator('a[href^="/sesi/"]:not(:has-text("Terkirim"))').first().getAttribute('href')) ?? '/hari-ini';
    }
    await pergi(page, alamat);
    hasil[`${akun}|${url}`] = await page.evaluate(() => {
      const kanvas = document.createElement('canvas').getContext('2d')!;
      const out: { teks: string; karakter: number; lebar: number }[] = [];
      for (const p of document.querySelectorAll<HTMLElement>('main p, main dd, main li')) {
        const t = (p.textContent ?? '').replace(/\s+/g, ' ').trim();
        const b = p.getBoundingClientRect();
        if (b.width < 2 || t.length < 70 || p.querySelector('p, li')) continue;
        const cs = getComputedStyle(p);
        kanvas.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const nol = kanvas.measureText('0').width || 8;
        const k = Math.min(Math.floor(b.width / nol), t.length);
        if (k > 70) out.push({ teks: t.slice(0, 70), karakter: k, lebar: Math.round(b.width) });
      }
      return out;
    }) as unknown as Json;
    await context.close();
  }
  simpan('w4|pelanggar', hasil);
});

// ---------- Sapuan luas (regresi) ----------

const SAPUAN = (process.env.SAPUAN_LIST ?? '/siswa,/rombel,/mapel,/jadwal,/staf,/koreksi,/jam-siswa,/notifikasi,/tagihan,/jurnal,/poin,/tindak-lanjut,/peringatan-dini,/tamu,/penjemputan,/kegiatan,/gerbang,/gerbang/papan,/dasbor,/pkl,/pkl/dudi,/ujian,/penghubung,/panduan,/rilis,/laporan-guru,/pengganti,/uks,/kebiasaan,/tagihan-siswa').split(',');

test('sapuan luas: 30 halaman v3 untuk kepsek (geser, galat konsol, axe, kartu bersarang), 1440, 1280 dan 390 px, terang dan gelap', async ({ browser }) => {
  test.setTimeout(1_500_000);
  const hasil: Record<string, Json> = {};
  for (const [layar, scheme, tag] of [
    [LAPTOP, 'light', '1440'],
    [HP, 'light', '390'],
    [LAPTOP, 'dark', '1440g'],
    [{ w: 1280, h: 800 }, 'light', '1280'],
    [{ w: 1280, h: 800 }, 'dark', '1280g'],
    [HP, 'dark', '390g'],
  ] as const) {
    const c = await buka(browser, 'kepsek', layar, scheme);
    for (const alamat of SAPUAN) {
      c.galat.length = 0;
      try {
        await c.page.goto(alamat);
        await siap(c.page);
        const ukur = await c.page.evaluate(() => {
          const px = (v: string) => Number.parseFloat(v) || 0;
          const main = document.querySelector('main');
          const kartu = [...(main?.querySelectorAll<HTMLElement>('.card-surface') ?? [])];
          const cangkang = new Set(kartu.map((k) => `r${px(getComputedStyle(k).borderTopLeftRadius)}/p${px(getComputedStyle(k).paddingTop)}`));
          const tr = main?.querySelector('tbody tr');
          const t = main?.querySelector('table');
          const wadah = t?.parentElement;
          return {
            judul: (document.querySelector('h1')?.textContent ?? '').trim(),
            geser: (document.scrollingElement?.scrollWidth ?? 0) - (document.scrollingElement?.clientWidth ?? 0),
            memuatPolos: [...(main?.querySelectorAll('*') ?? [])].filter((e) => e.children.length === 0 && /^Memuat/.test((e.textContent ?? '').trim())).length,
            kartuBersarang: kartu.filter((k) => k.parentElement?.closest('.card-surface')).length,
            cangkang: [...cangkang].sort(),
            barisTabel: tr ? Math.round(tr.getBoundingClientRect().height) : null,
            gulirDalamTabel: wadah ? wadah.scrollWidth - wadah.clientWidth : null,
            rowGap: main ? getComputedStyle(main).rowGap : null,
          };
        });
        const { violations } = await new AxeBuilder({ page: c.page }).withTags(TAGS).analyze();
        hasil[`${alamat}|${tag}`] = { ...ukur, axeSerius: violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`), galatKonsol: c.galat.slice(0, 2) } as unknown as Json;
      } catch (e) {
        hasil[`${alamat}|${tag}`] = { galat: String(e).slice(0, 160) };
      }
    }
    await c.context.close();
  }
  simpan('sapuan-luas', hasil);
});

// ---------- Alur nyata dari beranda ----------

for (const [akun, layar, nama] of [
  ['guru016', HP, 'hp'],
  ['guru011', LAPTOP, 'laptop'],
] as const) {
  test(`kemudahan: isi sesi langsung dari tombol Isi presensi di beranda (${nama}), 3 pengecualian`, async ({ browser }) => {
    const { context, page } = await buka(browser, akun, layar);
    const sentuh = layar.w < 500;
    let ketukan = 0;
    const rincian: string[] = [];
    const ketuk = async (loc: ReturnType<Page['locator']>, ket: string) => {
      ketukan += 1;
      rincian.push(ket);
      if (sentuh) await loc.tap();
      else await loc.click();
    };
    await pergi(page, '/');
    const tutup = page.getByRole('button', { name: 'Mengerti' });
    const pengumuman = (await tutup.count()) > 0;
    const t0 = Date.now();
    const isi = page.getByRole('link', { name: /^Isi presensi / }).first();
    // Tanpa tombol ini tidak ada yang terukur: gagal, jangan lulus kosong (isi UKUR_JAM bila jam API digeser).
    await expect(isi, 'ada sesi berjalan dengan tombol Isi presensi di beranda').toBeVisible();
    const nama0 = (await isi.getAttribute('aria-label')) ?? '';
    await ketuk(isi, 'beranda: Isi presensi');
    await page.waitForURL('**/sesi/**');
    const baris = page.getByRole('button', { name: /: (Belum diisi|Hadir|Telat|Izin|Sakit|Alpa)\. Ketuk untuk mengubah\.$/ });
    await baris.first().waitFor({ timeout: 60_000 });
    const siswa = await baris.count();
    const tIsi = Date.now();
    const sebelumIsi = ketukan;
    await ketuk(page.getByRole('button', { name: /^(Semua hadir|Sisanya hadir)/ }), 'Semua hadir');
    let gulir = 0;
    for (const [i, status] of [[3, 'Telat'], [Math.min(10, siswa - 1), 'Sakit'], [Math.min(20, siswa - 1), 'Alpa']] as [number, string][]) {
      const tombol = baris.nth(i);
      const label = (await tombol.getAttribute('aria-label')) ?? '';
      const kotak = await tombol.boundingBox();
      if (!kotak || kotak.y + kotak.height > layar.h || kotak.y < 0) gulir += 1;
      await ketuk(tombol, `baris ${i + 1}`);
      const lembar = page.getByRole('dialog', { name: `Pilih kehadiran untuk ${label.split(': ')[0]}` });
      await ketuk(lembar.getByRole('button', { name: new RegExp(`^${status}:`) }), `alasan ${status}`);
      await lembar.waitFor({ state: 'hidden' });
    }
    await ketuk(page.getByRole('button', { name: /^(Periksa dan kirim|Simpan presensi di HP)$/ }), 'Periksa dan kirim');
    const dialog = page.getByRole('dialog', { name: 'Periksa sebelum kirim' });
    await dialog.waitFor();
    await ketuk(dialog.getByRole('button', { name: /^(Kirim presensi|Simpan di HP)$/ }), 'Kirim presensi');
    await page.getByRole('heading', { name: /^Presensi .+ terkirim$/ }).waitFor({ timeout: 60_000 });
    const t1 = Date.now();
    simpan(`kemudahan|beranda-${nama}`, { tombol: nama0, siswa, pengumumanAda: pengumuman, ketukanDariBeranda: ketukan, ketukanIsiSesi: ketukan - sebelumIsi, rincian, detikMesin: Math.round((t1 - t0) / 100) / 10, detikIsiSesiMesin: Math.round((t1 - tIsi) / 100) / 10, gulir, perkiraanDetikManusia: Math.round(ketukan * 1.2 + 6 + gulir) });
    expect.soft(ketukan - sebelumIsi, 'ketukan isi sesi <= 9').toBeLessThanOrEqual(9);
    await context.close();
  });
}

test('konsistensi jam: sesi yang sama di beranda dan di Hari ini disebut sama', async ({ browser }) => {
  const { context, page } = await buka(browser, 'guru014', HP);
  await pergi(page, '/');
  const baris = teks(await page.locator('main ul[aria-label="Perlu tindakan"] > li').first().textContent().catch(() => ''));
  await pergi(page, '/hari-ini');
  const kartu = (await page.locator('a[href^="/sesi/"]').allTextContents()).map(teks);
  simpan('konsistensi|jam', { beranda: baris, hariIni: kartu });
  await context.close();
});

// ---------- Putaran 1: tambahan ----------

test('R1 jam perangkat: beranda dan Hari ini memakai jam yang sama bila jam HP salah 3 jam', async ({ browser }) => {
  const { context, page } = await buka(browser, 'guru014', HP);
  // Jam API digeser ke 08.40 WIB; jam peramban (nyata) 20.xx. Pasang jam peramban = jam API - 3 jam (HP yang jamnya mundur).
  await context.clock.setFixedTime(new Date('2026-12-10T05:40:00+07:00'));
  await pergi(page, '/');
  const beranda = teks(await page.locator('main ul[aria-label="Perlu tindakan"] > li').first().textContent().catch(() => ''));
  await foto(page, 'r1-jam-salah-beranda');
  await pergi(page, '/hari-ini');
  const judul = await page.locator('main h2, main h3').allTextContents();
  const kartu = (await page.locator('a[href^="/sesi/"]').allTextContents()).map(teks);
  await foto(page, 'r1-jam-salah-hari-ini');
  simpan('r1|jam-perangkat', { beranda, judul: judul.map(teks), kartu });
  await context.close();
});

test('R1 beranda guru dengan sesi terlewat (missed): tidak boleh bilang semua beres', async ({ browser }) => {
  const { context, page } = await buka(browser, 'guru014', LAPTOP);
  await pergi(page, '/');
  const baris = await page.locator('main ul[aria-label="Perlu tindakan"] > li').allTextContents();
  const kosong = await page.getByText('Tidak ada yang perlu dilakukan sekarang').count();
  await foto(page, 'r1-beranda-terlewat');
  await pergi(page, '/hari-ini');
  const kartu = (await page.locator('a[href^="/sesi/"], main li').allTextContents()).map(teks).slice(0, 12);
  simpan('r1|terlewat', { berandaBaris: baris.map(teks), kosong, hariIni: kartu });
  await context.close();
});

test('R1 hari-ini offline: salinan terakhir tetap tampil dengan keterangan tanpa sinyal', async ({ browser }) => {
  const { context, page } = await buka(browser, 'guru014', HP);
  await pergi(page, '/hari-ini');
  const sebelum = (await page.locator('a[href^="/sesi/"]').allTextContents()).map(teks);
  await page.route('**/api/v1/**', (r) => r.abort('internetdisconnected'));
  await page.goto('/hari-ini');
  await page.waitForTimeout(3500);
  const sesudah = (await page.locator('a[href^="/sesi/"]').allTextContents()).map(teks);
  const teksHalaman = teks(await page.locator('main').innerText().catch(() => ''));
  await foto(page, 'r1-hari-ini-offline');
  simpan('r1|hari-ini-offline', { kartuSebelum: sebelum.length, kartuSesudah: sesudah.length, tanpaSinyal: /Tanpa sinyal|tidak ada sinyal/i.test(teksHalaman), cuplikan: teksHalaman.slice(0, 260) });
  await context.close();
});

test('R1 CLS beranda: 5 muat ulang di 1024, 1440, kepsek dan guru', async ({ browser }) => {
  const hasil: Record<string, Json> = {};
  for (const [akun, layar] of [['guru014', { w: 1024, h: 768 }], ['guru014', LAPTOP], ['kepsek', { w: 1024, h: 768 }], ['kepsek', LAPTOP]] as const) {
    const state = await masuk(browser, akun);
    const nilai: number[] = [];
    for (let i = 0; i < 5; i++) {
      const context = await browser.newContext({ baseURL: BASE, locale: 'id-ID', storageState: state, viewport: { width: layar.w, height: layar.h } });
      await context.addInitScript(() => {
        const w = window as unknown as { __cls: number };
        w.__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__cls += e.value;
        }).observe({ type: 'layout-shift', buffered: true });
      });
      const page = await context.newPage();
      await page.goto('/');
      await siap(page);
      await page.waitForTimeout(1500);
      nilai.push(Math.round((await page.evaluate(() => (window as unknown as { __cls: number }).__cls)) * 1000) / 1000);
      await context.close();
    }
    hasil[`${akun}|${layar.w}`] = nilai;
  }
  simpan('r1|cls-beranda', hasil);
});

test('R1 rekap tanpa rombel: keadaan kosong menjelaskan dan menawarkan jalan keluar', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  await page.route('**/api/v1/reports/**', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const res = await route.fetch();
    const body = (await res.json()) as Record<string, unknown>;
    for (const key of Object.keys(body)) if (Array.isArray(body[key])) body[key] = [];
    await route.fulfill({ response: res, json: body });
  });
  await page.goto('/rekap');
  await siap(page);
  await foto(page, 'r1-rekap-kosong');
  const isi = teks(await page.locator('main').innerText());
  simpan('r1|rekap-kosong', { adaPenjelasan: /belum ada rombel|belum ada kelas|tidak ada rombel/i.test(isi), isi: isi.slice(0, 500) });
  await context.close();
});

test('R1 tangkapan: halaman gelombang 1, laptop dan HP, terang dan gelap', async ({ browser }) => {
  for (const scheme of ['light', 'dark'] as const) {
    for (const [akun, layar, nama] of [
      ['kepsek', LAPTOP, 'laptop'],
      ['kepsek', { w: 1280, h: 800 }, 'l1280'],
      ['kepsek', HP, 'hp'],
    ] as const) {
      const { context, page } = await buka(browser, akun, layar, scheme);
      for (const [url, slug] of [['/', 'beranda'], ['/hari-ini?lingkup=semua', 'hari-ini-semua'], ['/izin', 'izin'], ['/rekap', 'rekap']] as const) {
        await pergi(page, url);
        await foto(page, `r1-${slug}-${nama}-${scheme}`);
      }
      await context.close();
    }
  }
  const { context, page } = await buka(browser, 'guru014', HP);
  await pergi(page, '/hari-ini');
  await foto(page, 'r1-hari-ini-guru-hp-light');
  await context.close();
});

test('R1 jam perangkat 2: kelompok Hari ini dan baris beranda untuk jam HP benar, mundur 3 jam, dan maju 3 jam', async ({ browser }) => {
  const hasil: Record<string, Json> = {};
  for (const [nama, waktu] of [['benar-0840', null], ['mundur-0540', '2026-12-10T05:40:00+07:00'], ['maju-1140', '2026-12-10T11:40:00+07:00']] as const) {
    const { context, page } = await buka(browser, 'guru014', HP);
    // jam API digeser ke 08.40 WIB; "benar" memakai jam peramban yang sama (selisih dihitung dari waktu mulai uji)
    const selisih = Date.parse('2026-12-10T08:40:00+07:00') - Date.now();
    await context.clock.setFixedTime(new Date(waktu ?? Date.now() + selisih));
    await pergi(page, '/');
    const beranda = teks(await page.locator('main ul[aria-label="Perlu tindakan"] > li').first().textContent().catch(() => ''));
    await pergi(page, '/hari-ini');
    const kelompok = await page.evaluate(() => {
      const out: { judul: string; kartu: string[] }[] = [];
      const els = [...document.querySelectorAll('main h2, main h3, main a[href^="/sesi/"]')];
      for (const e of els) {
        const t = (e.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (e.tagName === 'A') out[out.length - 1]?.kartu.push(t.slice(0, 60));
        else out.push({ judul: t, kartu: [] });
      }
      return out.filter((g) => g.kartu.length > 0);
    });
    hasil[nama] = { beranda, kelompok };
    await context.close();
  }
  simpan('r1|jam-perangkat-2', hasil);
});

test('R1 kepsek pukul 08.40: hitungan "belum diisi" di beranda sama dengan "Perlu diisi" di Hari ini', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  const pagi = new Date('2026-12-10T08:40:00+07:00');
  await context.clock.setFixedTime(pagi);
  // Jam server yang dibaca halaman adalah header Date jawaban; samakan dengan jam API yang digeser.
  await page.route('**/api/v1/attendance/today*', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, headers: { ...res.headers(), date: pagi.toUTCString() } });
  });
  await pergi(page, '/');
  const beranda = teks(await page.locator('main ul[aria-label="Perlu tindakan"] > li').first().textContent().catch(() => ''));
  await pergi(page, '/hari-ini?lingkup=semua');
  const ubin = await page.locator('main .card-surface').evaluateAll((els) => els.slice(0, 5).map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 90)));
  const tab = await page.getByRole('radio').allTextContents().catch(() => []);
  const tombolTab = await page.locator('main button').allTextContents();
  simpan('r1|kepsek-pagi', { beranda, ubin, tab: tab.map(teks), tombolTab: tombolTab.map(teks).filter((t) => /Perlu|Belum mulai|Selesai|Semua/.test(t)) });
  await foto(page, 'r1-kepsek-pagi-hari-ini');
  await context.close();
});

test('R1 izin 1440: sel yang terpotong (…) punya title berisi teks utuh', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  await pergi(page, '/izin');
  const hasil = await page.evaluate(() => {
    const out: { teks: string; ada: boolean; title: string | null }[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('main table tbody td *')) {
      if (el.children.length > 0 && el.tagName !== 'SPAN') continue;
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') {
        const t = el.closest('[title]')?.getAttribute('title') ?? null;
        out.push({ teks: (el.textContent ?? '').trim().slice(0, 50), ada: !!t, title: t?.slice(0, 80) ?? null });
      }
    }
    return out;
  });
  simpan('r1|izin-terpotong', { terpotong: hasil.length, tanpaTitle: hasil.filter((h) => !h.ada).length, contoh: hasil.slice(0, 8) });
  await context.close();
});

test('R1 Hari ini Semua sesi (kepsek, 1880): sesi terlewat dan terkunci tidak menawarkan tindakan yang ditolak', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', { w: 1880, h: 1000 });
  await pergi(page, '/hari-ini?lingkup=semua');
  const semua = page.getByRole('radio', { name: /^Semua\s*\d+/ }).first();
  if ((await semua.count()) > 0) await semua.click().catch(() => undefined);
  else await page.getByRole('button', { name: /^Semua\s*\d+/ }).first().click().catch(() => undefined);
  await page.locator('input[type=search]:visible').first().fill('X RPL 1');
  await siap(page);
  const baris = await page.locator('main table tbody tr').evaluateAll((trs) =>
    trs.map((tr) => ({ teks: (tr.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 150), tindakan: [...tr.querySelectorAll('a,button')].map((e) => (e.textContent ?? '').trim() || e.getAttribute('aria-label') || '(ikon)') })),
  );
  const terlewat = baris.filter((r) => /Terlewat/i.test(r.teks));
  const terkunci = baris.filter((r) => /Terkunci/i.test(r.teks));
  await foto(page, 'r1-hari-ini-semua-1880');
  simpan('r1|terlewat-tabel', { baris: baris.length, terlewat: terlewat.slice(0, 3), terkunci: terkunci.slice(0, 3), contoh: baris.slice(0, 3) });
  await context.close();
});

test('R1 CLS dengan jawaban API lambat (1,5 dtk): beranda, Hari ini, Izin, Rekap di 1440 dan 390', async ({ browser }) => {
  const hasil: Record<string, Json> = {};
  for (const [url, nama] of [['/', 'beranda'], ['/hari-ini?lingkup=semua', 'hari-ini-semua'], ['/izin', 'izin'], ['/rekap', 'rekap']] as const) {
    for (const layar of [LAPTOP, HP]) {
      const state = await masuk(browser, 'kepsek');
      const context = await browser.newContext({ baseURL: BASE, locale: 'id-ID', storageState: state, viewport: { width: layar.w, height: layar.h }, hasTouch: layar.w < 500, isMobile: layar.w < 500 });
      await context.addInitScript(() => {
        const w = window as unknown as { __cls: number };
        w.__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__cls += e.value;
        }).observe({ type: 'layout-shift', buffered: true });
      });
      const page = await context.newPage();
      await page.goto(url); // pemanasan kompilasi
      await siap(page);
      await page.goto('about:blank');
      await page.route('**/api/v1/**', async (route) => {
        await new Promise((r) => setTimeout(r, 1500));
        await route.continue();
      });
      await page.goto(url);
      await siap(page);
      await page.waitForTimeout(1500);
      hasil[`${nama}|${layar.w}`] = Math.round((await page.evaluate(() => (window as unknown as { __cls: number }).__cls)) * 1000) / 1000;
      await context.close();
    }
  }
  simpan('r1|cls-lambat', hasil);
});
