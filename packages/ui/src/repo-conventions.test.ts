import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// The same rules as components/conventions.test.ts, over every page and screen of the apps. A class that does not exist in
// tokens.css produces no style at all and no error (text-h3 did this in three pages), so a reviewer cannot see it by eye.
const root = join(__dirname, '..', '..', '..');
const SKIP = new Set(['node_modules', '.next', 'out', 'storybook-static', 'dist']);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.tsx$/.test(name) && !/\.(test|stories)\.tsx$/.test(name) ? [path] : [];
  });
}

const files = [join(root, 'apps/web/app'), join(root, 'apps/kiosk/app'), join(root, 'apps/kiosk/components'), join(root, 'packages/ui/src/features'), join(root, 'packages/ui/src/components')]
  .flatMap((d) => (statSync(d, { throwIfNoEntry: false })?.isDirectory() ? walk(d) : []))
  .map((path) => ({ file: relative(root, path), code: readFileSync(path, 'utf8') }));

const tokens = readFileSync(join(__dirname, 'tokens.css'), 'utf8');
const TEXT_SIZES = new Set([...tokens.matchAll(/--text-([a-z0-9-]+):/g)].map((m) => m[1] ?? '').filter((n) => !n.includes('--')));
const COLORS = new Set([...tokens.matchAll(/--color-([a-z0-9-]+):/g)].map((m) => m[1] ?? ''));
const FAMILY = 'tinta|kapur|papan|garis|hadir|telat|izin|sakit|alpa|stabilo|on';

describe('pages use tokens that exist', () => {
  it('finds the sources', () => {
    expect(files.length).toBeGreaterThan(50);
    expect(TEXT_SIZES.has('h2')).toBe(true);
    expect(COLORS.has('tinta-muted')).toBe(true);
  });

  it('every text-* size class is defined in tokens.css', () => {
    const bad = files.flatMap(({ file, code }) =>
      [...code.matchAll(/\btext-(display|h\d|body-strong|body|small|angka|caption|xs|sm|base|lg|xl|2xl|3xl)\b/g)].filter((m) => !TEXT_SIZES.has(m[1] ?? '')).map((m) => `${file}: ${m[0]}`),
    );
    expect(bad).toEqual([]);
  });

  it('every colour class of our palette is defined in tokens.css', () => {
    const bad = files.flatMap(({ file, code }) =>
      [...code.matchAll(new RegExp(`\\b(?:text|bg|border|ring|outline|fill|stroke|accent|divide|from|to|via)-((?:${FAMILY})(?:-[a-z]+)*)(?:/\\d+)?(?![\\w-])`, 'g'))]
        .filter((m) => !COLORS.has(m[1] ?? ''))
        .map((m) => `${file}: ${m[0]}`),
    );
    expect(bad).toEqual([]);
  });
});

// Motion (CLAUDE.md "Gerak"): lengths and curves come from the tokens, never as numbers in a component, and no animation library is
// pulled in by the pages. `animate-spin` is the Spinner component; `animate-pulse` (Skeleton) is the one loading shimmer allowed.
describe('motion comes from tokens', () => {
  it('no millisecond numbers in class names', () => {
    const bad = files.flatMap(({ file, code }) => [...code.matchAll(/\b(?:duration|delay)-(?:\[\d+m?s\]|\d+)\b/g)].map((m) => `${file}: ${m[0]}`));
    expect(bad).toEqual([]);
  });

  it('no spinning or bouncing built by hand', () => {
    const bad = files.flatMap(({ file, code }) => [...code.matchAll(/\banimate-(?:spin|bounce|ping)\b/g)].map((m) => `${file}: ${m[0]}`));
    expect(bad).toEqual([]);
  });

  it('base.css keyframes move transform, opacity, the SVG strokes and the counter of the sample board only', () => {
    const css = readFileSync(join(__dirname, 'base.css'), 'utf8');
    const frames = [...css.matchAll(/@keyframes\s+absah-[\w-]+\s*\{([\s\S]*?\n\})/g)].map((m) => m[1] ?? '');
    expect(frames.length).toBeGreaterThanOrEqual(7);
    const props = new Set(frames.flatMap((f) => [...f.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1] ?? '')));
    expect([...props].filter((p) => !['transform', 'opacity', 'stroke-dashoffset', '--absah-count'].includes(p))).toEqual([]);
  });
});

// Pages already moved to messages/id.ts. Text typed straight into JSX is how copy ends up spread over hundreds of files, so these
// stay clean; the other pages join this list when they are restyled (docs/ui/SLICING_PLAN.md, U9a).
const MOVED = [
  'apps/web/app/(akun)/undangan',
  'apps/web/app/(akun)/sandi-baru',
  'apps/web/app/(staf)/dasbor/page.tsx',
  'apps/web/app/(staf)/dasbor/leave-section.tsx',
  'apps/web/app/(staf)/siswa/page.tsx',
  'apps/web/app/(staf)/rombel/page.tsx',
  'apps/web/app/(staf)/mapel',
  'apps/web/app/(staf)/koreksi',
  'apps/web/app/(staf)/gerbang/page.tsx',
  'apps/web/app/(staf)/gerbang/manual-arrival.tsx',
  'apps/web/app/(staf)/gerbang/missing-list.tsx',
  'apps/web/app/(staf)/jadwal/page.tsx',
  'apps/web/app/(staf)/jadwal/grid.tsx',
  'apps/web/app/(staf)/jadwal/homeroom.tsx',
  'apps/web/app/(staf)/staf',
  'apps/web/app/(staf)/setup',
  'apps/web/app/(portal)/portal/page.tsx',
  'apps/web/app/(portal)/portal/pkl/page.tsx',
  'apps/web/app/(lapor)/lapor',
  'apps/web/app/(akun)/masuk',
  'apps/kiosk/components/checkout-screen.tsx',
];

describe('pages already moved keep their text in messages/id.ts', () => {
  const moved = files.filter((f) => MOVED.some((m) => f.file.startsWith(m)));
  it('finds the moved pages', () => {
    expect(moved.length).toBeGreaterThanOrEqual(15);
  });
  it.each(moved)('$file has no sentence typed into JSX', ({ code }) => {
    const literals = [...code.matchAll(/>\s*([A-Z][a-z]+(?: [A-Za-z]+)+[^<>{}\n]*)\s*</g)].map((m) => m[1]);
    expect(literals).toEqual([]);
  });
});

// Data driven (PLAN-modern M0-5, D1): every number on a production screen comes from the API. Sample data lives in `*.fixtures.*`
// files for stories and tests only, so no production file may import one. A story or a test may.
const IMPORTS_FIXTURES = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*)['"][^'"]*[./]fixtures(?:\.[cm]?[tj]sx?)?['"]/;
const SOURCE_DIRS = ['apps/web/app', 'apps/web/lib', 'apps/web/components', 'apps/kiosk/app', 'apps/kiosk/components', 'apps/kiosk/lib', 'packages/ui/src'];
const isProduction = (file: string) => !/\.(test|spec|stories)\.[cm]?[tj]sx?$/.test(file) && !/\.fixtures\.[cm]?[tj]sx?$/.test(file) && !/(^|\/)e2e\//.test(file);

function walkSource(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walkSource(path);
    return /\.[cm]?[tj]sx?$/.test(name) && !name.endsWith('.d.ts') ? [path] : [];
  });
}

describe('production code does not import sample data', () => {
  const sources = SOURCE_DIRS.flatMap((d) => (statSync(join(root, d), { throwIfNoEntry: false })?.isDirectory() ? walkSource(join(root, d)) : []))
    .map((path) => ({ file: relative(root, path), code: readFileSync(path, 'utf8') }));

  it('finds the sources and at least one fixtures file used only by stories and tests', () => {
    expect(sources.length).toBeGreaterThan(200);
    const fixtureUsers = sources.filter((s) => IMPORTS_FIXTURES.test(s.code)).map((s) => s.file);
    expect(fixtureUsers.length).toBeGreaterThan(0);
    expect(fixtureUsers.every((f) => !isProduction(f))).toBe(true);
  });

  it('no production file imports a *.fixtures module', () => {
    const bad = sources.filter((s) => isProduction(s.file) && IMPORTS_FIXTURES.test(s.code)).map((s) => s.file);
    expect(bad).toEqual([]);
  });

  it('the pattern catches the usual spellings', () => {
    for (const line of ["import { x } from './v3.fixtures';", "import x from '../papan/v3.fixtures.ts'", "const m = await import('./data/fixtures')", "import { y } from '@/lib/fixtures';"]) {
      expect(IMPORTS_FIXTURES.test(line), line).toBe(true);
    }
    for (const line of ["import { fixturesNote } from './notes';", "import { z } from './fixtures-list';"]) expect(IMPORTS_FIXTURES.test(line), line).toBe(false);
  });
});
