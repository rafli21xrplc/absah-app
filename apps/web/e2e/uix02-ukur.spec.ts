import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { API_ENV, API_SERVER_DIR, WEB_URL } from './env';

/**
 * Pengukur UIX-02 (U2-01 "sebelum", dipakai lagi di U2-05 "sesudah"). Jalankan HANYA lewat `zsh e2e/uix02-ukur.sh <label>`.
 * Ia mengukur, bukan menilai: posisi baris data pertama, baris terlihat, bentuk KPI/tabel, daftar data dan aksi tiga halaman,
 * tangkapan layar, lalu jumlah klik tugas utama (bagian yang mengubah data, dijalankan paling akhir).
 * Keluaran: docs/ui/v15/<label>/ukur.json dan PNG di folder yang sama.
 */
const PASSWORD = process.env.UKUR_PASSWORD;
const LABEL = process.env.UKUR_LABEL ?? 'sebelum';
const DIR = path.resolve(import.meta.dirname, '../../../docs/ui/v15', LABEL);
const OUT = path.join(DIR, 'ukur.json');
const NOW = '2026-12-10T08:40:00+07:00';
const DOMAIN = 'smk-contoh.test';
const WALI = process.env.UKUR_WALI ?? 'guru038';
const GURU = process.env.UKUR_GURU ?? 'guru016';

const LAPTOP = { w: 1440, h: 900 };
const HP = { w: 390, h: 844 };
type Layar = typeof LAPTOP;
const nama = (l: Layar) => (l.w < 500 ? 'hp' : 'laptop');

// ---------- hasil ----------

function simpan(kunci: string, nilai: unknown) {
  let semua: Record<string, unknown> = {};
  try {
    semua = JSON.parse(fs.readFileSync(OUT, 'utf8')) as Record<string, unknown>;
  } catch {
    // belum ada
  }
  semua[kunci] = nilai;
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(OUT, `${JSON.stringify(semua, null, 1)}\n`);
}

// ---------- masuk dan konteks ----------

type State = Awaited<ReturnType<BrowserContext['storageState']>>;
const sesi = new Map<string, State>();

async function masuk(browser: Browser, akun: string): Promise<State> {
  const ada = sesi.get(akun);
  if (ada) return ada;
  if (!PASSWORD) throw new Error('UKUR_PASSWORD kosong: jalankan lewat e2e/uix02-ukur.sh');
  const context = await browser.newContext({ baseURL: WEB_URL, locale: 'id-ID' });
  const page = await context.newPage();
  await page.goto('/masuk');
  await page.getByRole('textbox', { name: 'Email' }).fill(`${akun}@${DOMAIN}`);
  await page.getByLabel('Kata sandi').fill(PASSWORD);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/masuk'), { timeout: 120_000 });
  const state = await context.storageState();
  await context.close();
  sesi.set(akun, state);
  return state;
}

async function buka(browser: Browser, akun: string, layar: Layar, scheme: 'light' | 'dark' = 'light') {
  const hp = layar.w < 500;
  const context = await browser.newContext({
    baseURL: WEB_URL,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    storageState: await masuk(browser, akun),
    viewport: { width: layar.w, height: layar.h },
    hasTouch: hp,
    isMobile: hp,
    colorScheme: scheme,
    reducedMotion: 'reduce',
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const galat: string[] = [];
  page.on('console', (m) => m.type() === 'error' && galat.push(m.text().slice(0, 160)));
  page.on('pageerror', (e) => galat.push(e.message.slice(0, 160)));
  await page.clock.setFixedTime(new Date(NOW));
  // Jam server dibaca dari header Date (waktu nyata): paku ke jam yang sama dengan jam JavaScript API.
  await page.route('**/api/v1/attendance/today*', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, headers: { ...res.headers(), date: new Date(NOW).toUTCString() } });
  });
  return { context, page, galat };
}

async function siap(page: Page) {
  await page.locator('main').first().waitFor({ state: 'visible', timeout: 120_000 });
  await page.waitForFunction(() => document.querySelectorAll('.animate-pulse, [aria-busy="true"]').length === 0, undefined, { timeout: 120_000 });
  await page.waitForTimeout(1200);
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
}

async function pergi(page: Page, url: string) {
  await page.goto(url);
  await siap(page);
}

// ---------- halaman ----------

interface Halaman {
  id: string;
  akun: string;
  url: string;
  /** Tab yang diklik sesudah halaman siap (nama tombol). */
  tab?: RegExp;
  /** Pemilih baris data; yang pertama punya elemen terlihat dipakai. */
  baris: string[];
  foto?: boolean;
}

const BARIS_IZIN = ['main table tbody tr', 'main li[aria-label^="Izin "]'];
const BARIS_HARI_INI = ['main table tbody tr', 'main li:has(a[href^="/sesi/"])', 'main a[href^="/sesi/"]'];
const BARIS_REKAP = ['main table tbody tr', 'main li:has(a[href^="/rekap/"]:not([href*="kepatuhan"]))'];

const HALAMAN: Halaman[] = [
  { id: 'izin-menunggu', akun: 'kepsek', url: '/izin', baris: BARIS_IZIN, foto: true },
  { id: 'izin-semua', akun: 'kepsek', url: '/izin', tab: /^Semua/, baris: BARIS_IZIN, foto: true },
  { id: 'hari-ini-semua', akun: 'kepsek', url: '/hari-ini?lingkup=semua', baris: BARIS_HARI_INI, foto: true },
  { id: 'hari-ini-semua-tabsemua', akun: 'kepsek', url: '/hari-ini?lingkup=semua&status=all', baris: BARIS_HARI_INI },
  { id: 'hari-ini-guru', akun: GURU, url: '/hari-ini', baris: ['main a[href^="/sesi/"]'], foto: true },
  { id: 'rekap', akun: 'kepsek', url: '/rekap', baris: BARIS_REKAP, foto: true },
  { id: 'izin-wali', akun: WALI, url: '/izin', tab: /^Semua/, baris: BARIS_IZIN },
  { id: 'rekap-wali', akun: WALI, url: '/rekap', baris: BARIS_REKAP },
];

async function siapkan(page: Page, h: Halaman) {
  await pergi(page, h.url);
  if (h.tab) {
    await page.locator('main').getByRole('button', { name: h.tab }).first().click();
    await page.waitForTimeout(500);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
}

// ---------- pengukuran di dalam halaman ----------

function ukurLayar(selectors: string[]) {
  const bulat = (n: number) => Math.round(n * 10) / 10;
  const nampak = (el: Element) => {
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return b.width > 1 && b.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const teks = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const main = document.querySelector('main')!;
  let dipakai = '';
  let baris: Element[] = [];
  for (const s of selectors) {
    const found = [...document.querySelectorAll(s)].filter(nampak);
    if (found.length > 0) {
      dipakai = s;
      baris = found.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      break;
    }
  }
  // Bilah tetap di bawah layar (bilah bawah guru) mengurangi area terlihat.
  let batas = window.innerHeight;
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
    const b = el.getBoundingClientRect();
    if (nampak(el) && b.bottom >= window.innerHeight - 2 && b.top > window.innerHeight / 2 && b.width > window.innerWidth * 0.6) batas = Math.min(batas, b.top);
  }
  const kotak = baris.map((r) => r.getBoundingClientRect());
  const tinggi = kotak.map((b) => b.height).sort((a, b) => a - b);

  const ringkasan = [...main.querySelectorAll('[aria-label^="Ringkasan"]')].find(nampak);
  let kpi: Record<string, unknown> | null = null;
  if (ringkasan) {
    const b = ringkasan.getBoundingClientRect();
    const isi = [...ringkasan.children].filter(nampak);
    const terpotong = [...ringkasan.querySelectorAll('*')]
      .filter((e) => nampak(e) && e.scrollWidth > e.clientWidth && getComputedStyle(e).overflowX !== 'visible')
      .map(teks);
    const semua = [ringkasan, ...ringkasan.querySelectorAll('*')];
    kpi = {
      atas: bulat(b.top),
      tinggi: bulat(b.height),
      kotak: isi.length,
      kolom: new Set(isi.map((e) => Math.round(e.getBoundingClientRect().left))).size,
      berbayangan: semua.filter((e) => getComputedStyle(e).boxShadow !== 'none').length,
      labelTerpotong: terpotong,
    };
  }
  const bingkai = (el: Element | null | undefined) => {
    const kartu = el?.closest('.card-surface');
    if (!kartu) return { kartu: false };
    const cs = getComputedStyle(kartu);
    return { kartu: true, bayangan: cs.boxShadow !== 'none', garis: cs.borderTopWidth, radius: cs.borderTopLeftRadius };
  };
  const kartu = [...main.querySelectorAll('.card-surface')].filter(nampak);
  const se = document.scrollingElement ?? document.documentElement;
  const h1 = main.querySelector('h1');
  return {
    pemilihBaris: dipakai,
    barisPertamaAtas: kotak[0] ? bulat(kotak[0].top) : null,
    barisTerlihat: kotak.filter((b) => b.top >= 0 && b.bottom <= batas + 0.5).length,
    barisDiHalaman: baris.length,
    tinggiBarisMedian: tinggi.length ? bulat(tinggi[Math.floor(tinggi.length / 2)]!) : null,
    batasBawah: bulat(batas),
    mainAtas: bulat(main.getBoundingClientRect().top),
    mainKiri: bulat(main.getBoundingClientRect().left),
    h1Atas: h1 ? bulat(h1.getBoundingClientRect().top) : null,
    kpi,
    tabel: bingkai(main.querySelector('table')),
    kartuTerlihat: kartu.length,
    kartuBerbayangan: kartu.filter((k) => getComputedStyle(k).boxShadow !== 'none').length,
    geserHorizontal: se.scrollWidth - se.clientWidth,
  };
}

/** Daftar data dan aksi: untuk memastikan tidak ada yang hilang sesudah perombakan. Seluruh halaman, bukan hanya layar pertama. */
function daftarIsi(selectors: string[]) {
  const nampak = (el: Element) => {
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const teks = (el: Element) => ((el as HTMLElement).innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const unik = (a: string[]) => [...new Set(a.filter(Boolean))];
  const main = document.querySelector('main')!;
  let baris: Element[] = [];
  for (const s of selectors) {
    const found = [...document.querySelectorAll(s)].filter(nampak);
    if (found.length > 0) {
      baris = found;
      break;
    }
  }
  const diBaris = (el: Element) => baris.some((r) => r === el || r.contains(el));
  const label = (el: Element) => el.getAttribute('aria-label') || teks(el) || el.getAttribute('placeholder') || el.getAttribute('title') || (el as HTMLInputElement).value || '';
  const jenis = (el: Element) => el.getAttribute('role') || (el.tagName === 'A' ? 'tautan' : el.tagName.toLowerCase());
  const kontrol = [...main.querySelectorAll('button, a[href], input, select, textarea, [role="combobox"]')].filter(nampak);
  const normal = (s: string) => s.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/g, ':id');
  return {
    judul: unik([...main.querySelectorAll('h1, h2, h3')].filter(nampak).map((e) => `${e.tagName.toLowerCase()} ${teks(e)}`)),
    ringkasan: unik([...main.querySelectorAll('[aria-label^="Ringkasan"] > *')].filter(nampak).map(teks)),
    kolomTabel: unik([...main.querySelectorAll('thead th')].filter(nampak).map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim())),
    kontrolHalaman: unik(kontrol.filter((c) => !diBaris(c)).map((c) => normal(`${jenis(c)}: ${label(c)}${c.tagName === 'A' ? ` -> ${c.getAttribute('href')}` : ''}`))),
    pilihan: unik([...main.querySelectorAll('select')].map((s) => [...s.querySelectorAll('option')].map((o) => o.textContent).join(' | '))),
    aksiBaris: unik(kontrol.filter(diBaris).map((c) => `${jenis(c)}: ${teks(c) || (c.getAttribute('aria-label') ?? '').split(' ').slice(0, 2).join(' ')}`.replace(/\d+[A-Z ]*$/, ''))),
    blok: unik([...main.querySelectorAll('section, ul[aria-label], [role="group"][aria-label], [role="img"][aria-label], table')].filter(nampak).map((e) => `${e.tagName.toLowerCase()} ${e.getAttribute('aria-label') || e.querySelector('h2, h3, caption')?.textContent || ''}`.trim())),
    // Hitungan di luar baris data ("7 dari 7 izin", "12 dari 12 rombel", "13 sesi"), termasuk yang bukan paragraf.
    hitungan: unik([...main.querySelectorAll('*')].filter((e) => e.children.length === 0 && nampak(e) && !diBaris(e) && /\d[\d.]*\s+(dari\s+\d|izin|sesi|siswa|rombel)/.test(teks(e))).map(teks)),
    teksLain: unik([...main.querySelectorAll('p, span[role="status"]')].filter((e) => nampak(e) && !diBaris(e)).map(teks)).slice(0, 40),
    contohBaris: baris[0] ? teks(baris[0]).slice(0, 220) : '',
  };
}

// ---------- ukur, daftar, tangkapan ----------

for (const h of HALAMAN) {
  test(`ukur ${h.id}`, async ({ browser }) => {
    for (const layar of [LAPTOP, HP]) {
      for (const scheme of ['light', 'dark'] as const) {
        const { context, page, galat } = await buka(browser, h.akun, layar, scheme);
        await siapkan(page, h);
        if (scheme === 'light') {
          const ukuran = await page.evaluate(ukurLayar, h.baris);
          const isi = await page.evaluate(daftarIsi, h.baris);
          simpan(`ukur|${h.id}|${layar.w}x${layar.h}`, { ...ukuran, galatKonsol: galat });
          simpan(`isi|${h.id}|${nama(layar)}`, isi);
        }
        const tema = scheme === 'light' ? 'terang' : 'gelap';
        if (h.foto) {
          await page.screenshot({ path: path.join(DIR, `${h.id}-${nama(layar)}-${tema}.png`), animations: 'disabled' });
          if (scheme === 'light') await page.screenshot({ path: path.join(DIR, `${h.id}-${nama(layar)}-terang-penuh.png`), fullPage: true, animations: 'disabled' });
        }
        await context.close();
      }
    }
  });
}

/** Aksi per keadaan baris: tab izin dan filter Hari ini, supaya Batalkan izin, keputusan, dan status baris ikut terdaftar. */
test('daftar aksi per tab', async ({ browser }) => {
  test.setTimeout(480_000);
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  await pergi(page, '/izin');
  for (const tab of [/^Menunggu/, /^Disetujui/, /^Ditolak/, /^Dibatalkan/, /^Semua/]) {
    const tombol = page.locator('main').getByRole('button', { name: tab }).first();
    const judul = (await tombol.textContent())?.trim() ?? '';
    await tombol.click();
    await page.waitForTimeout(400);
    const isi = await page.evaluate(daftarIsi, BARIS_IZIN);
    simpan(`tab|izin|${String(tab)}`, { tombol: judul, aksiBaris: isi.aksiBaris, contohBaris: isi.contohBaris, kontrolHalaman: isi.kontrolHalaman.filter((k) => /Tampilkan semua|Hapus|Catat/.test(k)) });
  }
  for (const status of ['todo', 'next', 'done', 'all']) {
    await pergi(page, `/hari-ini?lingkup=semua&status=${status}`);
    const isi = await page.evaluate(daftarIsi, BARIS_HARI_INI);
    const ringkas = await page.locator('main table tbody tr').allInnerTexts();
    simpan(`tab|hari-ini|${status}`, { aksiBaris: isi.aksiBaris, contohBaris: isi.contohBaris, baris: ringkas.length, kontrolPaginasi: isi.kontrolHalaman.filter((k) => /sebelum|berikut|halaman|\d/i.test(k)) });
  }
  // Menu samping dan strip atas (yang dipindah/dibuang oleh L1 dan L2).
  await pergi(page, '/izin');
  const kerangka = await page.evaluate(() => {
    // Strip atas = semua kontrol di kanan menu samping yang berada di atas <main>.
    const m = document.querySelector('main')!.getBoundingClientRect();
    const label = (e: Element) => e.getAttribute('aria-label') || (e.textContent ?? '').replace(/\s+/g, ' ').trim();
    const strip = [...document.querySelectorAll('button, a[href], input')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && r.bottom <= m.top + 1 && r.left >= m.left - 1;
    });
    return {
      tinggiStripAtas: m.top,
      stripKontrol: strip.map(label),
      menu: [...document.querySelectorAll('nav a, nav button')].map(label).filter(Boolean),
    };
  });
  simpan('kerangka|kepsek-laptop', kerangka);
  await context.close();
});

// ---------- klik tugas utama (mengubah data; paling akhir) ----------

/** Mengembalikan izin yang tadinya menunggu (daftar id dari uix02-ukur.sh), hanya pada basis data sekali pakai pengukur. */
function pulihkanIzin() {
  const db = process.env.UKUR_DB;
  const ids = process.env.UKUR_PENDING;
  if (db !== 'absah_uix02_ukur' || !ids || !/^[0-9a-f,-]+$/.test(ids)) throw new Error('UKUR_DB/UKUR_PENDING tidak sah: jalankan lewat e2e/uix02-ukur.sh');
  const daftar = ids.split(',').map((id) => `'${id}'`).join(',');
  execFileSync('psql', ['-X', '-q', '-d', db, '-c', `update leave_requests set status = 'pending', decided_by = null, decided_at = null, decision_note = null where id in (${daftar})`]);
}

interface Hitung {
  n: number;
  langkah: string[];
  ketuk: (loc: Locator, ket: string) => Promise<void>;
}

function hitung(sentuh: boolean): Hitung {
  const h: Hitung = {
    n: 0,
    langkah: [],
    ketuk: async (loc, ket) => {
      h.n += 1;
      h.langkah.push(ket);
      if (sentuh) await loc.tap();
      else await loc.click();
    },
  };
  return h;
}

/** Tautan menu samping (laptop) atau lembar Menu (HP); grup yang tertutup dibuka dulu dan ikut dihitung. */
async function lewatMenu(page: Page, h: Hitung, item: string, grup?: string) {
  if ((page.viewportSize()?.width ?? 0) < 1024) await h.ketuk(page.getByRole('button', { name: /menu/i }).first(), 'buka Menu');
  const link = page.locator('nav').getByRole('link', { name: item, exact: true }).filter({ visible: true }).first();
  if (!(await link.isVisible().catch(() => false)) && grup) {
    await h.ketuk(page.locator('nav').getByRole('button', { name: new RegExp(`^${grup}$`, 'i') }).filter({ visible: true }).first(), `buka grup ${grup}`);
  }
  await h.ketuk(link, `menu: ${item}`);
}

async function putuskan(page: Page, h: Hitung, jawaban: 'setujui' | 'tolak') {
  await siap(page);
  const tombol = page.locator('main').getByRole('button', { name: jawaban === 'setujui' ? /^Setujui/ : /^Tolak/ }).filter({ visible: true }).first();
  await expect(tombol, `ada izin menunggu dengan tombol ${jawaban}`).toBeVisible();
  const kotak = await tombol.boundingBox();
  const perluGulir = !kotak || kotak.y + kotak.height > (page.viewportSize()?.height ?? 0);
  await h.ketuk(tombol, jawaban === 'setujui' ? 'Setujui' : 'Tolak');
  if (jawaban === 'tolak') await h.ketuk(page.getByRole('alertdialog').getByRole('button', { name: 'Ya, tolak' }), 'Ya, tolak');
  await expect(page.getByText(jawaban === 'setujui' ? /^Izin .+ disetujui\.$/ : /^Izin .+ ditolak\.$/)).toBeVisible();
  return perluGulir;
}

for (const layar of [LAPTOP, HP]) {
  for (const jawaban of ['setujui', 'tolak'] as const) {
    test(`klik: ${jawaban} izin dari menu, kepsek ${nama(layar)}`, async ({ browser }) => {
      pulihkanIzin();
      const { context, page } = await buka(browser, 'kepsek', layar);
      await pergi(page, '/');
      const h = hitung(layar.w < 500);
      await lewatMenu(page, h, 'Izin siswa');
      await page.waitForURL('**/izin');
      const perluGulir = await putuskan(page, h, jawaban);
      simpan(`klik|izin-${jawaban}|kepsek-${nama(layar)}|menu`, { klik: h.n, langkah: h.langkah, perluGulir });
      await context.close();
    });
  }
  test(`klik: setujui izin dari beranda "Tinjau izin", kepsek ${nama(layar)}`, async ({ browser }) => {
    pulihkanIzin();
    const { context, page } = await buka(browser, 'kepsek', layar);
    await pergi(page, '/');
    const h = hitung(layar.w < 500);
    const tinjau = page.getByRole('link', { name: 'Tinjau izin' }).first();
    await expect(tinjau).toBeVisible();
    await h.ketuk(tinjau, 'beranda: Tinjau izin');
    await page.waitForURL('**/izin**');
    const perluGulir = await putuskan(page, h, 'setujui');
    simpan(`klik|izin-setujui|kepsek-${nama(layar)}|beranda`, { klik: h.n, langkah: h.langkah, perluGulir });
    await context.close();
  });
}

for (const jawaban of ['setujui', 'tolak'] as const) {
  test(`klik: ${jawaban} izin dari bilah bawah, wali kelas HP`, async ({ browser }) => {
    pulihkanIzin();
    const { context, page } = await buka(browser, WALI, HP);
    await pergi(page, '/hari-ini');
    const h = hitung(true);
    await h.ketuk(page.getByRole('navigation').getByRole('link', { name: 'Izin', exact: true }), 'bilah bawah: Izin');
    await page.waitForURL('**/izin');
    await siap(page);
    const perluGulir = await putuskan(page, h, jawaban);
    simpan(`klik|izin-${jawaban}|wali-hp|menu`, { klik: h.n, langkah: h.langkah, perluGulir });
    await context.close();
  });
}

test('klik: buka pencarian di laptop', async ({ browser }) => {
  const { context, page } = await buka(browser, 'kepsek', LAPTOP);
  await pergi(page, '/hari-ini');
  const h = hitung(false);
  await h.ketuk(page.getByRole('button', { name: /^Cari/ }).first(), 'tombol Cari');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toBeVisible();
  simpan('klik|cari|laptop', { klik: h.n, ctrlK: true });
  await context.close();
});

test('klik: ganti tanggal di Presensi kelas', async ({ browser }) => {
  const hasil: Record<string, unknown> = {};
  for (const [akun, url] of [['kepsek', '/hari-ini?lingkup=semua'], [GURU, '/hari-ini']] as const) {
    for (const layar of [LAPTOP, HP]) {
      const { context, page } = await buka(browser, akun, layar);
      await pergi(page, url);
      hasil[`${akun === GURU ? 'guru' : akun}-${nama(layar)}`] = {
        tombolHariSebelumBerikut: await page.getByRole('button', { name: /^Hari (sebelumnya|berikutnya)$/ }).count(),
        isianTanggal: await page.locator('main input[type="date"]').count(),
        tombolBerisiTanggal: await page.locator('main button').filter({ hasText: /Desember 2026/ }).count(),
      };
      await context.close();
    }
  }
  simpan('klik|ganti-tanggal', hasil);
});

for (const layar of [HP, LAPTOP]) {
  test(`klik: isi sesi 3 pengecualian dari beranda (${nama(layar)})`, async ({ browser }) => {
    // HP dan laptop memakai guru berbeda: sesi yang sudah terkirim tidak bisa diukur dua kali.
    const akun = layar.w < 500 ? GURU : (process.env.UKUR_GURU_LAPTOP ?? 'guru011');
    const { context, page } = await buka(browser, akun, layar);
    await pergi(page, '/');
    const h = hitung(layar.w < 500);
    const isi = page.getByRole('link', { name: /^Isi presensi / }).first();
    await expect(isi, 'ada sesi berjalan dengan tombol Isi presensi di beranda').toBeVisible();
    await h.ketuk(isi, 'beranda: Isi presensi');
    await page.waitForURL('**/sesi/**');
    const baris = page.getByRole('button', { name: /: (Belum diisi|Hadir|Telat|Izin|Sakit|Alpa)\. Ketuk untuk mengubah\.$/ });
    await baris.first().waitFor({ timeout: 60_000 });
    const siswa = await baris.count();
    const sebelum = h.n;
    await h.ketuk(page.getByRole('button', { name: /^(Semua hadir|Sisanya hadir)/ }), 'Semua hadir');
    let gulir = 0;
    for (const [i, status] of [[3, 'Telat'], [Math.min(10, siswa - 1), 'Sakit'], [Math.min(20, siswa - 1), 'Alpa']] as [number, string][]) {
      const tombol = baris.nth(i);
      const label = (await tombol.getAttribute('aria-label')) ?? '';
      const kotak = await tombol.boundingBox();
      if (!kotak || kotak.y + kotak.height > layar.h || kotak.y < 0) gulir += 1;
      await h.ketuk(tombol, `baris ${i + 1}`);
      const lembar = page.getByRole('dialog', { name: `Pilih kehadiran untuk ${label.split(': ')[0]}` });
      await h.ketuk(lembar.getByRole('button', { name: new RegExp(`^${status}:`) }), `alasan ${status}`);
      await lembar.waitFor({ state: 'hidden' });
    }
    await h.ketuk(page.getByRole('button', { name: /^(Periksa dan kirim|Simpan presensi di HP)$/ }), 'Periksa dan kirim');
    const dialog = page.getByRole('dialog', { name: 'Periksa sebelum kirim' });
    await dialog.waitFor();
    await h.ketuk(dialog.getByRole('button', { name: /^(Kirim presensi|Simpan di HP)$/ }), 'Kirim presensi');
    await page.getByRole('heading', { name: /^Presensi .+ terkirim$/ }).waitFor({ timeout: 60_000 });
    simpan(`klik|isi-sesi|${nama(layar)}`, { siswa, ketukanDariBeranda: h.n, ketukanIsiSesi: h.n - sebelum, gulir, langkah: h.langkah });
    await context.close();
  });
}

// Paling akhir: worker menutup hari 10 Des, sesudahnya tidak ada lagi sesi berjalan.
test('klik: unduh Excel rekap', async ({ browser }) => {
  // Berkas dibuat worker; dijalankan hanya selama tes ini (ia juga menutup hari, jadi tes ini sesudah pengukuran).
  const worker = spawn('pnpm', ['exec', 'tsx', 'src/entrypoints/worker.ts'], {
    cwd: API_SERVER_DIR,
    env: { ...process.env, ...API_ENV, STORAGE_DRIVER: 'fs', WHATSAPP_PROVIDER: 'fake' },
    stdio: 'ignore',
    detached: true,
  });
  try {
    for (const layar of [LAPTOP, HP]) {
      const { context, page } = await buka(browser, 'kepsek', layar);
      await pergi(page, '/');
      const h = hitung(layar.w < 500);
      await lewatMenu(page, h, 'Rekap dan unduhan', 'LAPORAN');
      await page.waitForURL('**/rekap');
      await siap(page);
      const tombol = page.getByRole('button', { name: /^Excel untuk/ });
      const kotak = await tombol.boundingBox();
      const perluGulir = !kotak || kotak.y + kotak.height > layar.h;
      const unduhan = page.waitForEvent('download', { timeout: 90_000 }).then((d) => d.suggestedFilename()).catch(() => null);
      await h.ketuk(tombol, 'Excel untuk e-Rapor');
      const berkas = await unduhan;
      const pesan = await page.locator('main [role="status"], main [role="alert"]').allInnerTexts();
      simpan(`klik|unduh-excel|kepsek-${nama(layar)}`, { klik: h.n, langkah: h.langkah, perluGulir, terunduh: berkas !== null, berkas, pesan });
      await context.close();
    }
  } finally {
    if (worker.pid) process.kill(-worker.pid, 'SIGTERM');
  }
});
