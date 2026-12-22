import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildAll, CSS_OUT, SOURCE, TS_OUT } from '../scripts/build-tokens.mjs';
import { contrastRatio } from './contrast';
import { STATUS_CODES, statusHex, statusTokens, type StatusCode } from './status';
import { color, type ColorName, type ThemeName } from './tokens';

const THEMES: ThemeName[] = ['light', 'dark'];
const hex = (name: ColorName, theme: ThemeName) => color[name][theme];
const COLORED: StatusCode[] = ['H', 'T', 'I', 'S', 'A'];

interface Pair {
  what: string;
  fg: ColorName;
  bg: ColorName;
  min: number;
}

// Each row is one use in the design. `min` is WCAG AA: 4.5 for text, 3 for UI components and focus.
const PAIRS: Pair[] = [
  { what: 'Teks utama di atas kapur', fg: 'tinta', bg: 'kapur', min: 4.5 },
  { what: 'Teks utama di atas kartu', fg: 'tinta', bg: 'kapur-raised', min: 4.5 },
  { what: 'Teks pendukung di atas kapur', fg: 'tinta-muted', bg: 'kapur', min: 4.5 },
  { what: 'Teks pendukung di atas kartu', fg: 'tinta-muted', bg: 'kapur-raised', min: 4.5 },
  { what: 'Teks utama di atas papan lembut', fg: 'tinta', bg: 'papan-soft', min: 4.5 },
  { what: 'Tombol utama: teks di atas papan', fg: 'on-papan', bg: 'papan', min: 4.5 },
  { what: 'Tautan: papan di atas kapur', fg: 'papan', bg: 'kapur', min: 4.5 },
  { what: 'Tautan: papan di atas kartu', fg: 'papan', bg: 'kapur-raised', min: 4.5 },
  { what: 'Stabilo: teks di atas stabilo', fg: 'on-stabilo', bg: 'stabilo', min: 4.5 },
  { what: 'Batas kolom isian di atas kapur', fg: 'garis-kuat', bg: 'kapur', min: 3 },
  { what: 'Batas kolom isian di atas kartu', fg: 'garis-kuat', bg: 'kapur-raised', min: 3 },
  { what: 'Tombol utama ditekan: teks di atas papan dalam', fg: 'on-papan', bg: 'papan-deep', min: 4.5 },
  { what: 'Menu samping: teks di atas sidebar', fg: 'on-sidebar', bg: 'sidebar', min: 4.5 },
  { what: 'Menu samping: teks di atas hover', fg: 'on-sidebar', bg: 'sidebar-hover', min: 4.5 },
  { what: 'Menu samping: teks di atas item aktif', fg: 'on-sidebar', bg: 'sidebar-aktif', min: 4.5 },
  { what: 'Menu samping: judul grup di atas sidebar', fg: 'sidebar-muted', bg: 'sidebar', min: 4.5 },
  { what: 'Menu samping: keterangan di atas hover', fg: 'sidebar-muted', bg: 'sidebar-hover', min: 4.5 },
  { what: 'Menu samping: penanda papan di atas item aktif', fg: 'papan', bg: 'sidebar-aktif', min: 3 },
  { what: 'Menu samping: teks item aktif (papan) di atas item aktif', fg: 'papan', bg: 'sidebar-aktif', min: 4.5 },
  { what: 'Menu samping: cincin fokus di atas sidebar', fg: 'focus', bg: 'sidebar', min: 3 },
  { what: 'v3: teks utama di atas latar app', fg: 'tinta', bg: 'latar-app', min: 4.5 },
  { what: 'v3: teks pendukung di atas latar app', fg: 'tinta-muted', bg: 'latar-app', min: 4.5 },
  { what: 'v3: teks pendukung di atas ubin', fg: 'tinta-muted', bg: 'ubin', min: 4.5 },
  { what: 'v3: tautan di atas ubin', fg: 'papan', bg: 'ubin', min: 4.5 },
  { what: 'v3: batas kolom isian di atas ubin', fg: 'garis-kuat', bg: 'ubin', min: 3 },
  { what: 'v3: lencana hitungan', fg: 'on-stabilo-soft', bg: 'stabilo-soft', min: 4.5 },
  { what: 'v3: batang grafik di atas kartu', fg: 'grafik-batang', bg: 'kapur-raised', min: 3 },
  { what: 'v3: batang hari ini di atas kartu', fg: 'papan', bg: 'kapur-raised', min: 3 },
  { what: 'v3: garis target di atas kartu', fg: 'grafik-target', bg: 'kapur-raised', min: 3 },
  { what: 'v3: bilah progres (papan) di atas track', fg: 'papan', bg: 'track', min: 3 },
  { what: 'v3: teks di atas kartu hero', fg: 'on-papan-hero', bg: 'papan-hero', min: 4.5 },
  { what: 'v3: teks sekunder di atas kartu hero', fg: 'papan-hero-muted', bg: 'papan-hero', min: 4.5 },
  { what: 'v8: teks di atas ujung terang hero', fg: 'on-papan-hero', bg: 'papan-hero-terang', min: 4.5 },
  { what: 'v8: teks sekunder di atas ujung terang hero', fg: 'papan-hero-muted', bg: 'papan-hero-terang', min: 4.5 },
  { what: 'v8: tab dan item terpilih: papan di atas papan lembut', fg: 'papan', bg: 'papan-soft', min: 4.5 },
  { what: 'v3: pil delta baik', fg: 'delta-baik', bg: 'delta-baik-soft', min: 4.5 },
  { what: 'v3: pil delta buruk', fg: 'delta-buruk', bg: 'delta-buruk-soft', min: 4.5 },
  { what: 'v3: pil delta netral', fg: 'delta-netral', bg: 'delta-netral-soft', min: 4.5 },
  { what: 'v3: avatar 1', fg: 'on-avatar-1', bg: 'avatar-1', min: 4.5 },
  { what: 'v3: avatar 2', fg: 'on-avatar-2', bg: 'avatar-2', min: 4.5 },
  { what: 'v3: avatar 3', fg: 'on-avatar-3', bg: 'avatar-3', min: 4.5 },
  { what: 'v3: avatar 4', fg: 'on-avatar-4', bg: 'avatar-4', min: 4.5 },
  { what: 'v3: avatar 5', fg: 'on-avatar-5', bg: 'avatar-5', min: 4.5 },
  { what: 'Teks utama di atas baris hover', fg: 'tinta', bg: 'papan-tipis', min: 4.5 },
  // Sign-in (base.css .auth-sheen, .auth-dots): the picture is a gradient, which axe cannot read, so the worst tints are pinned here.
  { what: 'Masuk: teks pendukung di atas kilau papan', fg: 'tinta-muted', bg: 'papan-tipis', min: 4.5 },
  { what: 'Masuk: teks pendukung di atas cahaya papan', fg: 'tinta-muted', bg: 'papan-soft', min: 4.5 },
  { what: 'Masuk: teks utama di atas titik garis', fg: 'tinta', bg: 'garis', min: 4.5 },
  { what: 'Masuk: teks pendukung di atas titik garis', fg: 'tinta-muted', bg: 'garis', min: 4.5 },
  { what: 'Cincin fokus di atas kapur', fg: 'focus', bg: 'kapur', min: 3 },
  { what: 'Cincin fokus di atas kartu', fg: 'focus', bg: 'kapur-raised', min: 3 },
];

// Pairs that are below the limit in tokens.json itself, with the design decision still open. Empty since v3; v4 (palet CMS)
// keeps it empty: the pressed state of the primary button in the dark theme used to be here. A new entry must say why.
const KNOWN_BELOW_LIMIT: (Pair & { theme: ThemeName })[] = [];

/** Printed by `CONTRAST_TABLE=1 pnpm --filter @absah/ui test`, for the PR description. */
function table(): string {
  const rows: string[] = ['| Pasangan | Tema | Rasio | Batas |', '| --- | --- | --- | --- |'];
  for (const p of PAIRS) {
    for (const t of THEMES) rows.push(`| ${p.what} | ${t} | ${contrastRatio(hex(p.fg, t), hex(p.bg, t)).toFixed(2)} | ${p.min} |`);
  }
  for (const p of KNOWN_BELOW_LIMIT) {
    rows.push(`| ${p.what} (MASALAH DESAIN) | ${p.theme} | ${contrastRatio(hex(p.fg, p.theme), hex(p.bg, p.theme)).toFixed(2)} | ${p.min} |`);
  }
  for (const code of STATUS_CODES) {
    for (const t of THEMES) {
      const c = statusHex(code, t);
      rows.push(`| Status ${code} ${statusTokens(code).kata}: teks di atas latar | ${t} | ${contrastRatio(c.fg, c.bg).toFixed(2)} | 4.5 |`);
    }
  }
  for (const code of COLORED) {
    for (const t of THEMES) {
      rows.push(`| Status ${code}: huruf putih (on-papan) di atas warna status | ${t} | ${contrastRatio(hex('on-papan', t), statusHex(code, t).fg).toFixed(2)} | 4.5 |`);
    }
  }
  return rows.join('\n');
}

if (process.env.CONTRAST_TABLE) console.info(`\n${table()}\n`);

describe('contrast', () => {
  it.each(PAIRS.flatMap((p) => THEMES.map((theme) => ({ name: `${p.what} (${theme})`, p, theme }))))('$name', ({ p, theme }) => {
    expect(contrastRatio(hex(p.fg, theme), hex(p.bg, theme))).toBeGreaterThanOrEqual(p.min);
  });

  it('has no contrast problem left on the list of known design problems', () => {
    expect(KNOWN_BELOW_LIMIT).toEqual([]);
  });

  it.each(STATUS_CODES.flatMap((c) => THEMES.map((t) => [c, t] as const)))('status %s: teks terhadap latar sendiri minimal 4,5 : 1 (%s)', (code, theme) => {
    const c = statusHex(code, theme);
    expect(contrastRatio(c.fg, c.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(COLORED.flatMap((c) => THEMES.map((t) => [c, t] as const)))('status %s: huruf di atas warna status minimal 4,5 : 1 (%s)', (code, theme) => {
    // Light: white. Dark: on-papan, the dark theme's own "text on a status colour".
    expect(contrastRatio(hex('on-papan', theme), statusHex(code, theme).fg)).toBeGreaterThanOrEqual(4.5);
  });

  it('garis kuat terhadap putih minimal 3 : 1', () => {
    expect(contrastRatio(hex('garis-kuat', 'light'), '#FFFFFF')).toBeGreaterThanOrEqual(3);
  });

  it('huruf putih di atas tiap warna status (tema terang) minimal 4,5 : 1', () => {
    for (const code of COLORED) expect(contrastRatio('#FFFFFF', statusHex(code, 'light').fg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('statusTokens', () => {
  it('gives the fixed order, letter and word for every code', () => {
    expect(STATUS_CODES.map((c) => `${statusTokens(c).huruf} ${statusTokens(c).kata}`)).toEqual([
      'H Hadir',
      'T Telat',
      'I Izin',
      'S Sakit',
      'A Alpa',
      '? Belum diisi',
    ]);
  });

  it('points at theme-aware CSS variables', () => {
    expect(statusTokens('T')).toEqual({ huruf: 'T', kata: 'Telat', fg: 'var(--telat)', bg: 'var(--telat-soft)' });
    expect(statusTokens('?').fg).toBe('var(--tinta-muted)');
  });

  it('uses the colours of tokens.json', () => {
    expect(statusHex('H', 'light')).toEqual({ fg: '#1A5C40', bg: '#E2F3E9' });
    expect(statusHex('T', 'light')).toEqual({ fg: '#7A5200', bg: '#FCF0CF' });
    expect(statusHex('I', 'light')).toEqual({ fg: '#28568C', bg: '#E4EFFB' });
    expect(statusHex('S', 'light')).toEqual({ fg: '#5F4196', bg: '#EFE8FA' });
    expect(statusHex('A', 'light')).toEqual({ fg: '#AD3734', bg: '#FBE7E5' });
  });
});

describe('generated files', () => {
  it('tokens.ts and tokens.css are up to date with tokens.json (run pnpm tokens:build)', () => {
    const tokens: unknown = JSON.parse(readFileSync(SOURCE, 'utf8'));
    const built = buildAll(tokens);
    expect(readFileSync(TS_OUT, 'utf8')).toBe(built.ts);
    expect(readFileSync(CSS_OUT, 'utf8')).toBe(built.css);
  });

  it('every colour token has a variable in both themes and a Tailwind colour', () => {
    const css = readFileSync(CSS_OUT, 'utf8');
    for (const name of Object.keys(color)) {
      // light, dark by the OS, dark by the person's choice (data-theme)
      expect(css.match(new RegExp(`^\\s+--${name}: #`, 'gm'))?.length).toBe(3);
      expect(css).toContain(`--color-${name}: var(--${name});`);
    }
  });

  it('dark is reachable two ways, with the same values, and light can override the OS', () => {
    const css = readFileSync(CSS_OUT, 'utf8');
    const system = css.slice(css.indexOf('@media (prefers-color-scheme: dark)'), css.indexOf(":root[data-theme='dark']"));
    const chosen = css.slice(css.indexOf(":root[data-theme='dark']"), css.indexOf('@theme static'));
    expect(system).toContain(":root:not([data-theme='light'])");
    const declarations = (block: string) => [...block.matchAll(/--[a-z0-9-]+: #[0-9A-F]{6};/g)].map((m) => m[0]);
    expect(declarations(chosen)).toEqual(declarations(system));
    expect(declarations(chosen)).toHaveLength(Object.keys(color).length);
    expect(css).toContain(":root[data-theme='light'] {\n  color-scheme: light;");
  });
});
