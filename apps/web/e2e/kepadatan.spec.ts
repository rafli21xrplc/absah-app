import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { WEB_URL } from './env';

/**
 * UIX-01 pengukur kepadatan (T1, dipakai lagi di T9). Bukan tes lulus-gagal: ia MENGUKUR aturan K/W/S di
 * docs/fitur/UIX-01-compact-detail.md pada lima halaman gelombang 1 dan menulis angkanya ke berkas JSON.
 *
 *   UKUR_PASSWORD=...   kata sandi akun demo (wajib; tidak pernah ditulis ke berkas)
 *   UKUR_URL=...        alamat web (bawaan WEB_URL, port e2e). API-nya harus menerima login dari alamat ini.
 *   UKUR_LABEL=sebelum  nama pengukuran; berkas keluaran test-results/kepadatan-<label>.json (atau UKUR_OUT)
 *   UKUR_MODE=ukur      "ukur" (bawaan): hanya mencatat angka, tidak pernah gagal karena angka melanggar target.
 *                       "tegak": tiap aturan yang terukur jadi expect.soft (untuk T9, setelah perubahan).
 *   UKUR_SHOTS=dir      (opsional) simpan tangkapan layar alur isi sesi ke folder ini.
 *
 * Data: SMK Contoh (demo-seed.local.ts di absah-api) dengan akun guru013 (wali kelas XII RPL 1), kepsek, operator.
 * Alur isi sesi MENULIS presensi (sesi jadi terkirim): jalankan pada basis data demo lokal, bukan Neon.
 * Pakai konfigurasi playwright.ukur.config.ts: `pnpm exec playwright test -c playwright.ukur.config.ts`.
 */

const BASE = process.env.UKUR_URL ?? WEB_URL;
const LABEL = process.env.UKUR_LABEL ?? 'sebelum';
const MODE = process.env.UKUR_MODE === 'tegak' ? 'tegak' : 'ukur';
const OUT = process.env.UKUR_OUT ?? path.resolve(import.meta.dirname, '..', 'test-results', `kepadatan-${LABEL}.json`);
const SHOTS = process.env.UKUR_SHOTS;
const DOMAIN = process.env.UKUR_DOMAIN ?? 'smk-contoh.test';
const GURU = process.env.UKUR_GURU ?? 'guru013';
const GURU_LAPTOP = process.env.UKUR_GURU_LAPTOP ?? 'guru014';

const LAPTOP = { w: 1440, h: 900 };
const HP = { w: 390, h: 844 };
// 390 dan 1440 untuk tabel "sebelum"; lebar lain untuk S3 (geser) dan W4 (lebar baca).
const LEBAR = [HP, { w: 1024, h: 768 }, { w: 1280, h: 800 }, LAPTOP, { w: 1880, h: 1000 }];
const STATUS = '^(Menunggu|Disetujui|Ditolak|Dibatalkan|Berlangsung|Terkirim|Selesai|Belum mulai|Lewat jam|Terlewat|Terkunci|Perlu diisi)';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// ---------- hasil ----------

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
function simpan(kunci: string, nilai: Json) {
  let semua: Record<string, Json> = {};
  try {
    semua = JSON.parse(fs.readFileSync(OUT, 'utf8')) as Record<string, Json>;
  } catch {
    // berkas belum ada
  }
  semua[kunci] = nilai;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, `${JSON.stringify(semua, null, 1)}\n`);
}

// ---------- masuk ----------

type State = Awaited<ReturnType<BrowserContext['storageState']>>;
const sesi = new Map<string, State>();

async function masuk(browser: Browser, akun: string): Promise<State> {
  const email = `${akun}@${DOMAIN}`;
  const ada = sesi.get(email);
  if (ada) return ada;
  const password = process.env.UKUR_PASSWORD;
  if (!password) throw new Error('UKUR_PASSWORD belum diisi (kata sandi akun demo; jangan ditulis ke berkas).');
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

interface Layar {
  w: number;
  h: number;
}

async function konteks(browser: Browser, akun: string, layar: Layar, scheme: 'light' | 'dark' = 'light'): Promise<BrowserContext> {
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
  // S4: pergeseran tata letak kumulatif (CLS) sejak halaman dibuka.
  await context.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  return context;
}

/** Halaman siap: judul ada dan tidak ada kerangka pemuat yang berdenyut. Mengembalikan ms sampai siap (tanpa jeda). */
async function siapCepat(page: Page): Promise<void> {
  await page.locator('main').first().waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForFunction(() => document.querySelectorAll('.animate-pulse, [aria-busy="true"]').length === 0, undefined, { timeout: 60_000 });
}

/** Seperti siapCepat, lalu jeda 0,9 detik supaya animasi dan pergeseran susulan selesai sebelum diukur. */
async function siap(page: Page) {
  await siapCepat(page);
  await page.waitForTimeout(900);
}

/** Membuka halaman dua kali (pemanasan `next dev`, lalu ukur). Mengembalikan ms dari goto sampai siap, tanpa jeda ukur. */
async function buka(page: Page, url: string): Promise<number> {
  await page.goto(url);
  await siap(page);
  await page.goto('about:blank');
  const mulai = Date.now();
  await page.goto(url);
  await siapCepat(page);
  const ms = Date.now() - mulai;
  await page.waitForTimeout(900);
  return ms;
}

// ---------- pengukuran di dalam halaman ----------

interface Arg {
  rowSelector: string | null;
  statusPattern: string;
}

interface Daftar {
  jenis: string;
  baris: number;
  tinggiBarisMedian: number | null;
  tinggiBarisMin: number | null;
  tinggiBarisMaks: number | null;
  terlihatTanpaGulir: number;
  kolom: string[];
  kepalaLengket: boolean;
  kolomPertamaLengket: boolean;
  tabelMenggulirSamping: boolean;
  kolomTerpotong: string[];
  tombolMaksPerBaris: number;
  tombolTinggi: number[] | null;
  tombolTerpotong: number;
}

function ukurHalaman({ rowSelector, statusPattern }: Arg) {
  const vh = window.innerHeight;
  const bulat = (n: number) => Math.round(n * 10) / 10;
  const px = (v: string) => Number.parseFloat(v) || 0;
  const median = (a: number[]) => (a.length === 0 ? null : [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!);
  const nampak = (el: Element) => {
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return b.width > 1 && b.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0;
  };
  const teks = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const main = document.querySelector<HTMLElement>('main');
  if (!main) return { galat: 'tidak ada <main>' };
  const mcs = getComputedStyle(main);

  // Geser horizontal halaman (S3).
  const se = document.scrollingElement ?? document.documentElement;
  const geser = { scrollWidth: se.scrollWidth, clientWidth: se.clientWidth, lebih: se.scrollWidth - se.clientWidth };

  // W3 tepi halaman dan W1 jarak antarblok.
  const anak = [...main.children].filter(nampak).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  const sela = anak.slice(1).map((el, i) => {
    const prev = anak[i]!.getBoundingClientRect();
    return { dari: teks(anak[i]!).slice(0, 24), ke: teks(el).slice(0, 24), jarak: bulat(el.getBoundingClientRect().top - prev.bottom) };
  });
  const halaman = {
    paddingAtas: px(mcs.paddingTop),
    paddingKiri: px(mcs.paddingLeft),
    paddingKanan: px(mcs.paddingRight),
    rowGap: mcs.rowGap,
    columnGap: mcs.columnGap,
    tampilan: mcs.display,
    sela,
  };

  // Kartu (S1, W2, W5) dan ubin KPI (K3).
  const kartu = [...main.querySelectorAll<HTMLElement>('.card-surface')].filter(nampak);
  const tanda = (el: HTMLElement) => {
    const cs = getComputedStyle(el);
    const garis = cs.borderTopWidth !== '0px' && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.borderTopColor) ? 'bergaris' : 'tanpa-garis';
    return `r${px(cs.borderTopLeftRadius)}/p${px(cs.paddingTop)}x${px(cs.paddingLeft)}/${garis}/${cs.boxShadow === 'none' ? 'tanpa-bayangan' : 'bayangan'}`;
  };
  const angkaBesar = (el: HTMLElement) =>
    [...el.querySelectorAll<HTMLElement>('*')].find((c) => c.children.length === 0 && /^\d[\d.,]*\s*%?$/.test(teks(c)) && px(getComputedStyle(c).fontSize) >= 22);
  const ubin = kartu.filter((k) => !k.querySelector('.card-surface') && !k.querySelector('table') && angkaBesar(k));
  const barisUbin = new Map<number, number>();
  for (const u of ubin) {
    const top = Math.round(u.getBoundingClientRect().top / 8);
    barisUbin.set(top, (barisUbin.get(top) ?? 0) + 1);
  }
  const hitung = (daftar: string[]) => daftar.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s]: (acc[s] ?? 0) + 1 }), {});
  const bersarang = kartu.filter((k) => k.parentElement?.closest('.card-surface'));
  const kpi = {
    jumlah: ubin.length,
    maksSebaris: Math.max(0, ...barisUbin.values()),
    tinggiMaks: Math.max(0, ...ubin.map((u) => bulat(u.getBoundingClientRect().height))),
    tinggiMin: ubin.length ? Math.min(...ubin.map((u) => bulat(u.getBoundingClientRect().height))) : 0,
    cangkang: hitung(ubin.map(tanda)),
    judul: ubin.map((u) => teks(u).slice(0, 20)),
  };
  const kartuRingkas = {
    jumlah: kartu.length,
    cangkang: hitung(kartu.map(tanda)),
    bersarang: bersarang.length,
    bersarangContoh: bersarang.slice(0, 3).map((k) => teks(k).slice(0, 30)),
  };

  // Tabel / daftar baris (K1, K2, K5, S6).
  const tabel = [...main.querySelectorAll<HTMLTableElement>('table')].find((t) => nampak(t) && t.querySelector('tbody tr'));
  let daftar: Daftar | null = null;
  const barisEl: Element[] = tabel
    ? [...tabel.querySelectorAll('tbody tr')].filter(nampak)
    : rowSelector
      ? [...main.querySelectorAll(rowSelector)].filter(nampak)
      : [];
  if (barisEl.length || tabel) {
    const tinggi = barisEl.map((r) => r.getBoundingClientRect().height);
    const wadah = tabel?.parentElement ?? null;
    const wr = wadah?.getBoundingClientRect();
    const th = tabel ? [...tabel.querySelectorAll('thead th')].filter(nampak) : [];
    const tombolPerBaris = barisEl.map((r) => [...r.querySelectorAll('button, [role="button"]')].filter((b) => b.getBoundingClientRect().width > 1 && !b.closest('[aria-hidden="true"]')));
    const tinggiTombol = tombolPerBaris.flat().map((b) => bulat(b.getBoundingClientRect().height));
    daftar = {
      jenis: tabel ? 'tabel' : 'daftar-tautan',
      baris: barisEl.length,
      tinggiBarisMedian: median(tinggi) === null ? null : bulat(median(tinggi)!),
      tinggiBarisMin: tinggi.length ? bulat(Math.min(...tinggi)) : null,
      tinggiBarisMaks: tinggi.length ? bulat(Math.max(...tinggi)) : null,
      terlihatTanpaGulir: barisEl.filter((r) => r.getBoundingClientRect().bottom <= vh && r.getBoundingClientRect().top >= 0).length,
      kolom: th.map(teks),
      kepalaLengket: th.length > 0 && th.every((c) => getComputedStyle(c).position === 'sticky'),
      kolomPertamaLengket: tabel ? getComputedStyle(tabel.querySelector('tbody tr > *') ?? tabel).position === 'sticky' : false,
      tabelMenggulirSamping: wadah ? wadah.scrollWidth > wadah.clientWidth + 1 : false,
      kolomTerpotong: wr ? th.filter((c) => c.getBoundingClientRect().right > wr.right + 1).map(teks) : [],
      tombolMaksPerBaris: Math.max(0, ...tombolPerBaris.map((t) => t.length)),
      tombolTinggi: tinggiTombol.length ? [Math.min(...tinggiTombol), Math.max(...tinggiTombol)] : null,
      tombolTerpotong: wr ? tombolPerBaris.flat().filter((b) => b.getBoundingClientRect().right > wr.right + 1).length : 0,
    };
  }

  // Bilah alat (K4): kontrol di atas daftar/tabel pertama.
  const batas = tabel ? tabel.getBoundingClientRect().top : barisEl[0] ? barisEl[0].getBoundingClientRect().top : Number.POSITIVE_INFINITY;
  const kontrol = [...main.querySelectorAll<HTMLElement>('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, [role="combobox"], [role="tablist"], [role="radiogroup"], [role="group"]:has(> button[aria-pressed]), button[aria-haspopup]')].filter(
    (el) => nampak(el) && el.getBoundingClientRect().width >= 12 && !el.closest('table') && el.getBoundingClientRect().bottom <= batas + 1 && !el.closest('[role="dialog"]'),
  );
  const jenisKontrol = (el: HTMLElement) =>
    el.matches('[role="tablist"], [role="radiogroup"], [role="group"]')
      ? 'segmen'
      : el.matches('input') && (el.getAttribute('type') === 'search' || /cari/i.test(`${el.getAttribute('placeholder') ?? ''} ${el.getAttribute('aria-label') ?? ''}`))
        ? 'cari'
        : el.matches('input')
          ? 'isian'
          : 'filter';
  const ringkasBilah = (daftarKontrol: HTMLElement[]) => {
    const jalur = daftarKontrol
      .map((c) => c.getBoundingClientRect().top)
      .sort((a, b) => a - b)
      .reduce<number[]>((acc, t) => (acc.length === 0 || t - acc[acc.length - 1]! > 12 ? [...acc, t] : acc), []);
    return {
      kontrol: daftarKontrol.length,
      cari: daftarKontrol.filter((c) => jenisKontrol(c) === 'cari').length,
      filter: daftarKontrol.filter((c) => jenisKontrol(c) === 'filter').length,
      segmen: daftarKontrol.filter((c) => jenisKontrol(c) === 'segmen').length,
      isian: daftarKontrol.filter((c) => jenisKontrol(c) === 'isian').length,
      baris: jalur.length,
      tinggi: daftarKontrol.length ? bulat(Math.max(...daftarKontrol.map((c) => c.getBoundingClientRect().bottom)) - Math.min(...daftarKontrol.map((c) => c.getBoundingClientRect().top))) : 0,
      nama: daftarKontrol.map((c) => `${jenisKontrol(c)}:${(c.getAttribute('aria-label') ?? teks(c)).slice(0, 18)}`),
    };
  };
  // Bilah alat daftar = kontrol di bawah ubin KPI (atau seluruhnya bila tak ada KPI); "semua" = semua kontrol di atas daftar.
  const bawahKpi = ubin.length ? Math.max(...ubin.map((u) => u.getBoundingClientRect().bottom)) : -1;
  const bilah = { ...ringkasBilah(kontrol.filter((c) => c.getBoundingClientRect().top >= bawahKpi)), semua: ringkasBilah(kontrol) };

  // W6 dua kolom, W4 lebar baca, hitungan "n dari m".
  const grid = [main, ...main.querySelectorAll<HTMLElement>('*')].filter((el) => {
    const cs = getComputedStyle(el);
    return cs.display === 'grid' && cs.gridTemplateColumns.split(' ').length === 2 && el.getBoundingClientRect().width > 600 && nampak(el);
  })[0];
  const dua = grid ? { kolom: getComputedStyle(grid).gridTemplateColumns, sela: getComputedStyle(grid).columnGap, kelas: String(grid.className).slice(0, 80) } : null;
  const kanvas = document.createElement('canvas').getContext('2d');
  let maksKarakter = 0;
  let melebihi = 0;
  for (const p of main.querySelectorAll<HTMLElement>('p, dd, li')) {
    if (!nampak(p) || teks(p).length < 70 || p.querySelector('p, li')) continue;
    const cs = getComputedStyle(p);
    if (!kanvas) break;
    kanvas.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const nol = kanvas.measureText('0').width || 8;
    const karakter = Math.floor((p.getBoundingClientRect().width - px(cs.paddingLeft) - px(cs.paddingRight)) / nol);
    const dipakai = Math.min(karakter, teks(p).length);
    maksKarakter = Math.max(maksKarakter, dipakai);
    if (dipakai > 70) melebihi += 1;
  }
  const hitungan = main.innerText.match(/\b\d+\s+dari\s+\d+\b[^\n]{0,18}/g)?.slice(0, 3) ?? [];

  // Tautan/pintasan di halaman (beranda).
  const tautan = [...main.querySelectorAll<HTMLAnchorElement>('a[href]')].filter(nampak);
  const tautanKartu = {
    jumlah: tautan.length,
    besar: tautan.filter((a) => a.getBoundingClientRect().height >= 40).length,
    terlihatTanpaGulir: tautan.filter((a) => a.getBoundingClientRect().bottom <= vh && a.getBoundingClientRect().top >= 0).length,
  };

  const judul = main.querySelector('h1')?.textContent?.trim() ?? null;
  const memuatPolos = [...main.querySelectorAll('*')].filter((e) => e.children.length === 0 && /^Memuat/.test(teks(e))).length;
  const tinggiHalaman = bulat(main.getBoundingClientRect().height);

  return { judul, geser, halaman, kpi, kartu: kartuRingkas, daftar, bilah, duaKolom: dua, bacaMaksKarakter: maksKarakter, bacaMelebihi70: melebihi, hitungan, tautan: tautanKartu, memuatPolos, tinggiHalaman, statusPattern };
}

/** K6: sisipkan teks 200 karakter ke sel terpanjang baris pertama; apakah status/kolom terakhir masih terlihat? */
function ukurK6({ statusPattern }: Arg) {
  const teks = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const tabel = [...document.querySelectorAll<HTMLTableElement>('main table')].find((t) => t.querySelector('tbody tr'));
  const tr = tabel?.querySelector<HTMLTableRowElement>('tbody tr');
  if (!tabel || !tr) return null;
  const wadah = tabel.parentElement!.getBoundingClientRect();
  const re = new RegExp(statusPattern);
  const sel = [...tr.cells];
  const kandidat = sel.filter((c) => !/^[\d.,%\s/–-]*$/.test(teks(c)) && !re.test(teks(c)));
  const sasaran = kandidat.sort((a, b) => teks(b).length - teks(a).length)[0];
  if (!sasaran) return null;
  const daun = [...sasaran.querySelectorAll<HTMLElement>('*')].filter((e) => e.children.length === 0 && teks(e).length > 0).sort((a, b) => teks(b).length - teks(a).length)[0] ?? sasaran;
  const punyaTitle = Boolean(daun.closest('[title]')?.getAttribute('title'));
  const tinggiSebelum = tr.getBoundingClientRect().height;
  const terakhir = [...sel].reverse().find((c) => teks(c).length > 0 || c.querySelector('button, a'));
  daun.textContent = 'Keperluan keluarga yang sangat mendesak sehingga siswa harus pulang ke kampung halaman bersama orang tua selama beberapa hari kerja sekolah tanpa bisa ditunda lagi oleh siapa pun.'.slice(0, 200);
  const chip = [...tr.querySelectorAll<HTMLElement>('*')].find((e) => e.children.length === 0 && teks(e).length < 24 && re.test(teks(e)));
  const kanan = (el: Element | undefined) => (el ? el.getBoundingClientRect().right : null);
  return {
    teksAsli: teks(sasaran).length,
    titleSebelum: punyaTitle,
    tinggiBarisSebelum: tinggiSebelum,
    tinggiBarisSesudah: tr.getBoundingClientRect().height,
    statusAda: Boolean(chip),
    statusTerlihat: chip ? chip.getBoundingClientRect().right <= wadah.right + 1 && chip.getBoundingClientRect().right <= window.innerWidth : null,
    selTerakhirTerlihat: terakhir ? (kanan(terakhir) ?? 0) <= wadah.right + 1 && (kanan(terakhir) ?? 0) <= window.innerWidth : null,
    geserHalaman: (document.scrollingElement?.scrollWidth ?? 0) - (document.scrollingElement?.clientWidth ?? 0),
  };
}

// ---------- profil halaman ----------

interface Profil {
  kunci: string;
  halaman: string;
  akun: string;
  /** Alamat; "sesi" diganti dengan sesi terbuka pertama kelas XII milik guru. */
  url: string;
  rowSelector?: string;
  /** K2 berlaku (halaman daftar). */
  daftar?: boolean;
  siapkan?: (page: Page) => Promise<void>;
  /** Pola status untuk K6. */
  status?: string;
}

const PROFIL: Profil[] = [
  {
    kunci: 'hari-ini|guru',
    halaman: '/hari-ini',
    akun: GURU,
    url: '/hari-ini',
    rowSelector: 'a[href^="/sesi/"]',
  },
  {
    kunci: 'hari-ini|kepsek-semua',
    halaman: '/hari-ini',
    akun: 'kepsek',
    url: '/hari-ini',
    daftar: true,
    siapkan: async (page) => {
      await page.getByText('Semua sesi', { exact: true }).first().click();
      await siap(page);
    },
  },
  { kunci: 'sesi|guru', halaman: '/sesi/[id]', akun: GURU, url: 'sesi', rowSelector: '[aria-label$="Ketuk untuk mengubah."]' },
  { kunci: 'izin|kepsek-menunggu', halaman: '/izin', akun: 'kepsek', url: '/izin', daftar: true },
  {
    kunci: 'izin|kepsek-semua',
    halaman: '/izin',
    akun: 'kepsek',
    url: '/izin',
    daftar: true,
    siapkan: async (page) => {
      await page.getByRole('button', { name: /^Semua\b/ }).click();
      await siap(page);
    },
  },
  { kunci: 'beranda|guru', halaman: '/', akun: GURU, url: '/', rowSelector: 'a[href]' },
  { kunci: 'beranda|kepsek', halaman: '/', akun: 'kepsek', url: '/', rowSelector: 'a[href]' },
  // operator dan admin wajib mendaftar dua langkah (TOTP) lebih dulu: tanpa itu `/` mengalihkan ke /keamanan/dua-langkah dan angkanya salah.
  { kunci: 'rekap|kepsek', halaman: '/rekap', akun: 'kepsek', url: '/rekap', daftar: true },
];

// ---------- aturan dan target ----------

interface Aturan {
  nilai: Json;
  target: string;
  lulus: boolean | null;
}

type Hasil = Exclude<ReturnType<typeof ukurHalaman>, { galat: string }>;

function aturan(p: Profil, layar: Layar, m: Hasil, cls: number, axe: { serius: number }, galatKonsol: number): Record<string, Aturan> {
  const laptop = layar.w >= 1024;
  const out: Record<string, Aturan> = {};
  const tambah = (id: string, nilai: Json, target: string, lulus: boolean | null) => {
    out[id] = { nilai, target, lulus };
  };
  const d = m.daftar;
  const tabel = d?.jenis === 'tabel';
  tambah('K1 tinggi baris tabel', d && tabel ? d.tinggiBarisMedian : null, laptop ? '36 px di >=1024 px' : '44-64 px di HP', d && tabel ? (laptop ? (d.tinggiBarisMedian ?? 0) <= 36 : (d.tinggiBarisMedian ?? 0) >= 44) : null);
  tambah('K2 baris tanpa gulir', p.daftar && layar.w === LAPTOP.w ? d?.terlihatTanpaGulir ?? 0 : null, '>=8 di 1440x900', p.daftar && layar.w === LAPTOP.w ? (d?.terlihatTanpaGulir ?? 0) >= 8 : null);
  tambah('K3 ubin sebaris', m.kpi.jumlah ? m.kpi.maksSebaris : null, '<=5', m.kpi.jumlah ? m.kpi.maksSebaris <= 5 : null);
  tambah('K3 tinggi ubin maks', m.kpi.jumlah ? m.kpi.tinggiMaks : null, '<=120 px', m.kpi.jumlah ? m.kpi.tinggiMaks <= 120 : null);
  tambah('K3 satu komponen KPI', m.kpi.jumlah ? Object.keys(m.kpi.cangkang).length : null, '1 cangkang', m.kpi.jumlah ? Object.keys(m.kpi.cangkang).length === 1 : null);
  tambah('K4 bilah alat satu baris', layar.w >= 1280 && m.bilah.kontrol ? m.bilah.baris : null, '1 baris, tinggi <=52 px, <=1 cari + <=3 filter', layar.w >= 1280 && m.bilah.kontrol ? m.bilah.baris === 1 && m.bilah.tinggi <= 52 && m.bilah.cari <= 1 && m.bilah.filter <= 3 : null);
  tambah('K5 tombol per baris', d ? d.tombolMaksPerBaris : null, '<=2, tinggi 36 px', d && d.tombolMaksPerBaris ? d.tombolMaksPerBaris <= 2 : null);
  tambah('W1 jarak antarblok', m.halaman.rowGap, laptop ? '24 px' : '16 px', Number.parseFloat(m.halaman.rowGap) === (laptop ? 24 : 16));
  tambah('W2 padding kartu', m.kartu.jumlah ? Object.keys(m.kartu.cangkang) : null, laptop ? 'r20, p20' : 'r20, p16', m.kartu.jumlah ? Object.keys(m.kartu.cangkang).every((c) => new RegExp(`^r20/p${laptop ? 20 : 16}x${laptop ? 20 : 16}/`).test(c)) : null);
  tambah('W3 tepi halaman', m.halaman.paddingKiri, layar.w >= 1024 ? '32 px' : layar.w >= 640 ? '24 px' : '16 px', m.halaman.paddingKiri === (layar.w >= 1024 ? 32 : layar.w >= 640 ? 24 : 16));
  tambah('W4 lebar baca', layar.w === 1880 ? m.bacaMaksKarakter : null, '<=70 karakter di 1880 px', layar.w === 1880 ? m.bacaMelebihi70 === 0 : null);
  tambah('W5 kartu bersarang', m.kartu.bersarang, '0', m.kartu.bersarang === 0);
  tambah('W6 dua kolom', laptop && m.duaKolom ? m.duaKolom : null, 'samping 288 px, sela 24 px', laptop && m.duaKolom ? /(^|\s)288px$/.test(m.duaKolom.kolom) && m.duaKolom.sela === '24px' : null);
  tambah('S1 satu cangkang kartu', m.kartu.jumlah ? Object.keys(m.kartu.cangkang).length : null, '1', m.kartu.jumlah ? Object.keys(m.kartu.cangkang).length === 1 : null);
  tambah('S3 geser horizontal', m.geser.lebih, '0 px', m.geser.lebih <= 0);
  tambah('S4 CLS', cls, '<=0,1', cls <= 0.1);
  tambah('S5 axe serius/kritis', axe.serius, '0', axe.serius === 0);
  tambah('S5 galat konsol', galatKonsol, '0', galatKonsol === 0);
  tambah('S6 kepala tabel lengket', d && tabel && ((d.kolom as unknown[]).length > 5 || d.baris > 15) ? d.kepalaLengket : null, 'sticky bila kolom>5 atau baris>15', d && tabel && ((d.kolom as unknown[]).length > 5 || d.baris > 15) ? d.kepalaLengket : null);
  tambah('S2 "Memuat" polos', m.memuatPolos, '0', m.memuatPolos === 0);
  return out;
}

async function sesiTerbuka(browser: Browser, akun: string): Promise<string[]> {
  const context = await konteks(browser, akun, LAPTOP);
  const page = await context.newPage();
  await buka(page, '/hari-ini');
  // Hanya sesi yang masih bisa diisi: yang sudah "Terkirim" (diisi seed atau pengukuran sebelumnya) dilewati.
  const hasil = await page.locator('a[href^="/sesi/"]:not(:has-text("Terkirim"))').evaluateAll((links) => links.map((a) => `${(a.textContent ?? '').replace(/\s+/g, ' ')}|${a.getAttribute('href')}`));
  await context.close();
  const urut = hasil.map((h) => h.split('|') as [string, string]).sort((a, b) => Number(/XII/.test(b[0])) - Number(/XII/.test(a[0])));
  return [...new Set(urut.map(([, href]) => href))];
}

// ---------- tes: pengukuran halaman ----------

test.describe.configure({ mode: 'serial' });
let tautanSesi: string[] = [];

for (const profil of PROFIL) {
  for (const layar of LEBAR) {
    test(`ukur ${profil.kunci} ${layar.w}x${layar.h}`, async ({ browser }) => {
      test.setTimeout(240_000);
      let url = profil.url;
      if (url === 'sesi') {
        tautanSesi = tautanSesi.length ? tautanSesi : await sesiTerbuka(browser, profil.akun);
        expect(tautanSesi.length, 'guru harus punya sesi hari ini').toBeGreaterThan(0);
        url = tautanSesi[0]!;
      }
      const context = await konteks(browser, profil.akun, layar);
      const page = await context.newPage();
      const galat: string[] = [];
      page.on('console', (m) => m.type() === 'error' && galat.push(m.text().slice(0, 160)));
      page.on('pageerror', (e) => galat.push(e.message.slice(0, 160)));
      const muatMs = await buka(page, url);
      if (profil.siapkan) await profil.siapkan(page);
      const arg: Arg = { rowSelector: profil.rowSelector ?? null, statusPattern: profil.status ?? STATUS };

      let m = (await page.evaluate(ukurHalaman, arg)) as Hasil;
      // Sesi: baris siswa diukur lewat peran tombol, sama seperti pengguna melihatnya.
      if (profil.halaman === '/sesi/[id]') {
        const baris = page.getByRole('button', { name: /: (Belum diisi|Hadir|Telat|Izin|Sakit|Alpa)\. Ketuk untuk mengubah\.$/ });
        const kotak = await baris.evaluateAll((els) => els.map((e) => ({ t: e.getBoundingClientRect().top, b: e.getBoundingClientRect().bottom, h: e.getBoundingClientRect().height })));
        m = {
          ...m,
          daftar: {
            kolom: [],
            kepalaLengket: false,
            kolomPertamaLengket: false,
            tabelMenggulirSamping: false,
            kolomTerpotong: [],
            tombolTinggi: null,
            tombolTerpotong: 0,
            tinggiBarisMin: kotak.length ? Math.min(...kotak.map((k) => k.h)) : null,
            tinggiBarisMaks: kotak.length ? Math.max(...kotak.map((k) => k.h)) : null,
            jenis: 'baris-siswa',
            baris: kotak.length,
            tinggiBarisMedian: kotak.length ? (kotak.map((k) => k.h).sort((a, b) => a - b)[Math.floor(kotak.length / 2)] ?? null) : null,
            terlihatTanpaGulir: kotak.filter((k) => k.b <= layar.h && k.t >= 0).length,
            tombolMaksPerBaris: 1,
          },
        };
      }
      const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      const axe = {
        pelanggaran: violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length}`),
        serius: violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').length,
      };
      const k6 = layar.w === LAPTOP.w || layar.w === HP.w ? await page.evaluate(ukurK6, arg) : null;
      await context.close();

      // Tema gelap: hanya geser dan axe (kontras), pada dua ukuran inti.
      let gelap: Json = null;
      if (layar.w === LAPTOP.w || layar.w === HP.w) {
        const gc = await konteks(browser, profil.akun, layar, 'dark');
        const gp = await gc.newPage();
        await buka(gp, url);
        if (profil.siapkan) await profil.siapkan(gp);
        const gm = (await gp.evaluate(ukurHalaman, arg)) as Hasil;
        const ga = await new AxeBuilder({ page: gp }).withTags(TAGS).analyze();
        gelap = {
          geser: gm.geser?.lebih ?? null,
          axeSerius: ga.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').length,
          axe: ga.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length}`),
        };
        await gc.close();
      }

      const hasil = aturan(profil, layar, m, Math.round(cls * 1000) / 1000, axe, galat.length);
      simpan(`${profil.kunci}|${layar.w}x${layar.h}`, {
        halaman: profil.halaman,
        akun: profil.akun,
        url,
        layar: `${layar.w}x${layar.h}`,
        muatMs,
        cls: Math.round(cls * 1000) / 1000,
        axe,
        galatKonsol: galat.slice(0, 5),
        gelap,
        k6,
        ukuran: m as unknown as Json,
        aturan: hasil as unknown as Json,
      });
      test.info().annotations.push({ type: 'ukur', description: `${profil.kunci} ${layar.w}x${layar.h}: ${Object.entries(hasil).filter(([, a]) => a.lulus === false).map(([k]) => k).join('; ') || 'semua target terpenuhi'}` });
      if (MODE === 'tegak') for (const [id, a] of Object.entries(hasil)) if (a.lulus !== null) expect.soft(a.lulus, `${profil.kunci} ${layar.w}x${layar.h} ${id}: ${JSON.stringify(a.nilai)} (target ${a.target})`).toBe(true);
    });
  }
}

// ---------- tes: beranda guru setelah "Mengerti" ----------

test('ukur beranda guru setelah pengumuman ditutup 390x844', async ({ browser }) => {
  const context = await konteks(browser, GURU, HP);
  const page = await context.newPage();
  await buka(page, '/');
  const tutup = page.getByRole('button', { name: 'Mengerti' });
  const ada = (await tutup.count()) > 0;
  if (ada) await tutup.first().tap();
  await page.waitForTimeout(600);
  const m = (await page.evaluate(ukurHalaman, { rowSelector: 'a[href]', statusPattern: STATUS })) as Hasil;
  simpan('beranda|guru-setelah-mengerti|390x844', { pengumumanAda: ada, tautan: m.tautan, halaman: m.halaman, tinggiHalaman: m.tinggiHalaman, judul: m.judul });
  await context.close();
});

// ---------- tes: keadaan layar (S2) ----------

const KEADAAN: { kunci: string; akun: string; url: string; api: string }[] = [
  { kunci: '/hari-ini', akun: 'kepsek', url: '/hari-ini', api: '**/api/v1/attendance/today*' },
  { kunci: '/izin', akun: 'kepsek', url: '/izin', api: '**/api/v1/leave-requests*' },
  { kunci: '/rekap', akun: 'kepsek', url: '/rekap', api: '**/api/v1/reports/attendance/classes*' },
  { kunci: '/sesi/[id]', akun: GURU, url: 'sesi', api: '**/api/v1/sessions/*' },
];

for (const k of KEADAAN) {
  test(`keadaan layar ${k.kunci} 1440x900: memuat, galat, kosong`, async ({ browser }) => {
    test.setTimeout(240_000);
    let url = k.url;
    if (url === 'sesi') {
      tautanSesi = tautanSesi.length ? tautanSesi : await sesiTerbuka(browser, k.akun);
      url = tautanSesi[0]!;
    }
    const hasil: Record<string, Json> = {};
    const jalankan = async (nama: string, pasang: (page: Page) => Promise<void>, periksa: (page: Page) => Promise<Json>) => {
      const context = await konteks(browser, k.akun, LAPTOP);
      const page = await context.newPage();
      await buka(page, url); // pemanasan, tanpa pencegatan
      await page.goto('about:blank');
      await pasang(page);
      await page.goto(url);
      hasil[nama] = await periksa(page);
      await context.close();
    };
    const sorot = (page: Page) =>
      page.evaluate(() => {
        const main = document.querySelector('main');
        const teks = (e: Element) => (e.textContent ?? '').replace(/\s+/g, ' ').trim();
        return {
          kerangka: document.querySelectorAll('.animate-pulse').length,
          memuatPolos: [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && /^Memuat/.test(teks(e))).length,
          cobaLagi: [...document.querySelectorAll('button')].some((b) => /Coba lagi/i.test(teks(b))),
          judulKeadaan: [...(main?.querySelectorAll('h2, h3') ?? [])].map(teks).slice(0, 4),
          tombol: [...(main?.querySelectorAll('main button, main a[href]') ?? [])].map(teks).filter(Boolean).slice(0, 6),
          teksKosong: (main ? teks(main).match(/(tidak ada|belum ada|kosong)[^.]{0,60}/i)?.[0] : null) ?? null,
          barisTabel: main?.querySelectorAll('tbody tr').length ?? 0,
        };
      });
    // memuat: jawaban ditahan 3 detik
    await jalankan(
      'memuat',
      async (page) => {
        await page.route(k.api, async (route) => {
          await new Promise((r) => setTimeout(r, 3_000));
          await route.continue();
        });
      },
      async (page) => {
        await page.waitForTimeout(1_200);
        return (await sorot(page)) as Json;
      },
    );
    // galat: server menjawab 500
    await jalankan(
      'galat',
      async (page) => {
        await page.route(k.api, (route) => (route.request().method() === 'GET' ? route.fulfill({ status: 500, json: { error: 'x' } }) : route.continue()));
      },
      async (page) => {
        await page.waitForTimeout(4_000);
        return (await sorot(page)) as Json;
      },
    );
    // kosong: semua larik tingkat atas dikosongkan
    await jalankan(
      'kosong',
      async (page) => {
        await page.route(k.api, async (route) => {
          if (route.request().method() !== 'GET') return route.continue();
          const res = await route.fetch();
          const body = (await res.json()) as Record<string, unknown>;
          for (const key of Object.keys(body)) if (Array.isArray(body[key])) body[key] = [];
          await route.fulfill({ response: res, json: body });
        });
      },
      async (page) => {
        await page.waitForTimeout(4_000);
        return (await sorot(page)) as Json;
      },
    );
    simpan(`keadaan|${k.kunci}`, hasil);
  });
}

test('tanpa izin: guru membuka /rekap dan /izin', async ({ browser }) => {
  const hasil: Record<string, Json> = {};
  const context = await konteks(browser, GURU, LAPTOP);
  const page = await context.newPage();
  for (const alamat of ['/rekap', '/izin', '/staf']) {
    await page.goto(alamat);
    await page.waitForTimeout(3_000);
    hasil[alamat] = {
      url: new URL(page.url()).pathname,
      judul: (await page.locator('h1').first().textContent().catch(() => null)) ?? null,
      teks: ((await page.locator('main').first().innerText().catch(() => '')) as string).replace(/\s+/g, ' ').slice(0, 140),
    };
  }
  simpan('tanpa-izin|guru', hasil);
  await context.close();
});

// ---------- tes: alur isi sesi (ketukan dan detik) ----------

interface AlurHasil {
  akun: string;
  layar: string;
  kelas: string | null;
  siswa: number;
  ketukanDariBeranda: number;
  ketukanIsiSesi: number;
  rincian: string[];
  detikIsiSesiMesin: number;
  detikDariBerandaMesin: number;
  detikKirimMesin: number;
  muatSesiMs: number;
  gulirDiperlukan: number;
  tipPanduanTampil: boolean;
  perkiraanDetikManusia: number;
  ringkasan: string | null;
}

async function alurIsiSesi(browser: Browser, akun: string, layar: Layar, indeksSesi: number): Promise<AlurHasil> {
  const sentuh = layar.w < 500;
  const context = await konteks(browser, akun, layar);
  const page = await context.newPage();
  const rincian: string[] = [];
  let ketukan = 0;
  const ketuk = async (loc: Locator, ket: string) => {
    ketukan += 1;
    rincian.push(ket);
    if (sentuh) await loc.tap();
    else await loc.click();
  };
  const foto = async (nama: string) => {
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true });
      await page.screenshot({ path: path.join(SHOTS, `${akun}-${layar.w}-${nama}.png`) });
    }
  };

  await buka(page, '/');
  await foto('1-beranda');
  const t0 = Date.now();

  // 1. beranda -> Hari ini (menu bawah di HP, menu samping di laptop)
  await ketuk(page.getByRole('link', { name: /^(Hari ini|Presensi kelas)$/ }).first(), 'menu: Hari ini / Presensi kelas');
  await page.waitForURL('**/hari-ini');
  await siap(page);
  await foto('2-hari-ini');

  // 2. pilih sesi XII terbuka yang ke-n
  const kartu = page.locator('a[href^="/sesi/"]:not(:has-text("Terkirim"))', { hasText: 'XII' });
  const total = await kartu.count();
  const pilih = total > indeksSesi ? kartu.nth(indeksSesi) : page.locator('a[href^="/sesi/"]:not(:has-text("Terkirim"))').first();
  const tSesi = Date.now();
  await ketuk(pilih, 'kartu sesi: Isi presensi');
  await page.waitForURL('**/sesi/**');
  const baris = page.getByRole('button', { name: /: (Belum diisi|Hadir|Telat|Izin|Sakit|Alpa)\. Ketuk untuk mengubah\.$/ });
  await baris.first().waitFor({ timeout: 60_000 });
  const kelas = ((await page.locator('h1').first().textContent()) ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const muatSesiMs = Date.now() - tSesi;
  const siswa = await baris.count();
  const tip = (await page.getByRole('button', { name: 'Mengerti' }).count()) > 0;
  await foto('3-sesi');

  const tIsi = Date.now();
  const ketukanSebelumIsi = ketukan;

  // 3. Semua hadir
  await ketuk(page.getByRole('button', { name: /^(Semua hadir|Sisanya hadir)/ }), 'Semua hadir');

  // 4. tiga pengecualian: Telat, Sakit, Alpa (dua ketukan masing-masing)
  let gulir = 0;
  const pengecualian: [number, string][] = [
    [3, 'Telat'],
    [Math.min(10, siswa - 1), 'Sakit'],
    [Math.min(20, siswa - 1), 'Alpa'],
  ];
  for (const [i, status] of pengecualian) {
    const tombol = baris.nth(i);
    const label = (await tombol.getAttribute('aria-label')) ?? '';
    const nama = label.split(': ')[0] ?? '';
    const kotak = await tombol.boundingBox();
    if (!kotak || kotak.y + kotak.height > layar.h || kotak.y < 0) gulir += 1;
    await ketuk(tombol, `baris siswa ${i + 1}`);
    const lembar = page.getByRole('dialog', { name: `Pilih kehadiran untuk ${nama}` });
    await ketuk(lembar.getByRole('button', { name: new RegExp(`^${status}:`) }), `alasan ${status}`);
    await lembar.waitFor({ state: 'hidden' });
  }
  await foto('4-terisi');

  // 5. periksa dan kirim
  await ketuk(page.getByRole('button', { name: /^(Periksa dan kirim|Simpan presensi di HP)$/ }), 'Periksa dan kirim');
  const dialog = page.getByRole('dialog', { name: 'Periksa sebelum kirim' });
  await dialog.waitFor();
  await foto('5-periksa');
  const tKirim = Date.now();
  await ketuk(dialog.getByRole('button', { name: /^(Kirim presensi|Simpan di HP)$/ }), 'Kirim presensi');
  await page.getByRole('heading', { name: /^Presensi .+ terkirim$/ }).waitFor({ timeout: 60_000 });
  const tSelesai = Date.now();
  await foto('6-terkirim');
  const ringkasan = (await page.getByText(/Hadir \d+ · Telat \d+/).first().textContent().catch(() => null)) ?? null;
  await context.close();

  const ketukanIsi = ketukan - ketukanSebelumIsi;
  return {
    akun,
    layar: `${layar.w}x${layar.h}`,
    kelas,
    siswa,
    ketukanDariBeranda: ketukan,
    ketukanIsiSesi: ketukanIsi,
    rincian,
    detikIsiSesiMesin: Math.round((tSelesai - tIsi) / 100) / 10,
    detikDariBerandaMesin: Math.round((tSelesai - t0) / 100) / 10,
    detikKirimMesin: Math.round((tSelesai - tKirim) / 100) / 10,
    muatSesiMs,
    gulirDiperlukan: gulir,
    tipPanduanTampil: tip,
    // Model sederhana (bukan pengukuran manusia): 1,2 detik per ketukan + 6 detik membaca daftar + 1 detik per gulir.
    perkiraanDetikManusia: Math.round(ketukanIsi * 1.2 + 6 + gulir),
    ringkasan,
  };
}

test('alur isi sesi: guru di HP 390x844 (kelas XII, 3 pengecualian)', async ({ browser }) => {
  test.setTimeout(240_000);
  const hasil = await alurIsiSesi(browser, GURU, HP, 1);
  simpan('alur-isi-sesi|hp', hasil as unknown as Json);
  test.info().annotations.push({ type: 'alur', description: `${hasil.ketukanIsiSesi} ketukan isi sesi (${hasil.ketukanDariBeranda} dari beranda), ${hasil.detikIsiSesiMesin} detik mesin` });
  if (MODE === 'tegak') {
    const dasar = process.env.UKUR_DASAR_KETUKAN ? Number(process.env.UKUR_DASAR_KETUKAN) : null;
    if (dasar !== null) expect.soft(hasil.ketukanIsiSesi, 'ketukan isi sesi tidak boleh bertambah dari baseline').toBeLessThanOrEqual(dasar);
  }
});

test('alur isi sesi: guru di laptop 1440x900 (kelas XII, 3 pengecualian)', async ({ browser }) => {
  test.setTimeout(240_000);
  const hasil = await alurIsiSesi(browser, GURU_LAPTOP, LAPTOP, 0);
  simpan('alur-isi-sesi|laptop', hasil as unknown as Json);
  test.info().annotations.push({ type: 'alur', description: `${hasil.ketukanIsiSesi} klik isi sesi (${hasil.ketukanDariBeranda} dari beranda), ${hasil.detikIsiSesiMesin} detik mesin` });
});
