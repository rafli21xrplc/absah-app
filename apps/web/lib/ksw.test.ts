import { EARLY_WARNING_KINDS, POINT_ENTRY_MAX_BACKDATE_DAYS, POINT_EVIDENCE_MAX_BYTES } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import {
  amountOf,
  checkEvidence,
  earliestEntryDate,
  fileSizeLabel,
  groupRules,
  EARLY_WARNING_LABELS,
  FOLLOW_UP_LABELS,
  isValidAmount,
  POINT_KIND_LABELS,
  signedForKind,
  signedPoints,
  tierProgress,
  totalsLine,
} from './ksw';

describe('kesiswaan labels', () => {
  it('name every early-warning kind the API knows', () => {
    expect(Object.keys(EARLY_WARNING_LABELS).sort()).toEqual([...EARLY_WARNING_KINDS].sort());
    expect(POINT_KIND_LABELS.violation).toBe('Pelanggaran');
    expect(Object.keys(FOLLOW_UP_LABELS)).toEqual(['none', 'planned', 'done']);
  });
});

describe('signedPoints and totalsLine', () => {
  it.each([
    [20, '+20'],
    [-5, '-5'],
    [0, '0'],
  ])('writes %i as %s', (n, text) => expect(signedPoints(n)).toBe(text));

  it('joins the two totals', () => {
    expect(totalsLine(-35, 20)).toBe('-35 poin pelanggaran, +20 poin prestasi');
    expect(totalsLine(0, 0)).toBe('0 poin pelanggaran, 0 poin prestasi');
  });
});

describe('earliestEntryDate', () => {
  it('counts the backdate limit of the API from the school date', () => {
    expect(POINT_ENTRY_MAX_BACKDATE_DAYS).toBe(30);
    expect(earliestEntryDate('2026-11-22')).toBe('2026-10-23');
    expect(earliestEntryDate('2026-03-05')).toBe('2026-02-03');
  });
});

describe('checkEvidence', () => {
  it.each([
    { name: 'a jpeg photo', file: { size: 1_000, type: 'image/jpeg' }, ok: true },
    { name: 'a pdf', file: { size: 1_000, type: 'application/pdf' }, ok: true },
    { name: 'exactly 5 MB', file: { size: POINT_EVIDENCE_MAX_BYTES, type: 'image/png' }, ok: true },
    { name: 'one byte over 5 MB', file: { size: POINT_EVIDENCE_MAX_BYTES + 1, type: 'image/png' }, ok: false },
    { name: 'a text file', file: { size: 10, type: 'text/plain' }, ok: false },
    { name: 'a file with no type', file: { size: 10, type: '' }, ok: false },
    { name: 'an empty file', file: { size: 0, type: 'image/png' }, ok: false },
  ])('$name', ({ file, ok }) => {
    expect(checkEvidence(file).ok).toBe(ok);
  });

  it('says what is wrong in plain words', () => {
    expect(checkEvidence({ size: POINT_EVIDENCE_MAX_BYTES + 1, type: 'image/png' })).toEqual({ ok: false, message: 'Bukti maksimal 5 MB.' });
    expect(checkEvidence({ size: 5, type: 'video/mp4' })).toMatchObject({ ok: false, message: expect.stringContaining('foto') as string });
  });
});

describe('rule amounts', () => {
  it('gives the sign of the kind to what is typed', () => {
    expect(signedForKind('violation', 5)).toBe(-5);
    expect(signedForKind('achievement', 20)).toBe(20);
    expect(signedForKind('violation', -5)).toBe(-5); // a minus typed by habit does not flip it
    expect(signedForKind('achievement', 7.9)).toBe(7);
  });

  it('shows the amount without the sign and accepts only 1..100', () => {
    expect(amountOf(-35)).toBe(35);
    expect(amountOf(10)).toBe(10);
    for (const n of [1, 50, 100]) expect(isValidAmount(n)).toBe(true);
    for (const n of [0, 101, -3, 2.5, Number.NaN]) expect(isValidAmount(n)).toBe(false);
  });
});

describe('tierProgress', () => {
  const tiers = [
    { minPoints: 50, label: 'Peringatan 2', active: true },
    { minPoints: 25, label: 'Peringatan 1', active: true },
    { minPoints: 100, label: 'Skorsing', active: false },
  ];

  it('is below every tier at first, and says how far the first one is', () => {
    const p = tierProgress(tiers, -10);
    expect(p.used).toBe(10);
    expect(p.reached).toBeNull();
    expect(p.next?.label).toBe('Peringatan 1');
    expect(p.left).toBe(15);
  });

  it('counts a tier as reached at exactly its points, like the API', () => {
    const p = tierProgress(tiers, -25);
    expect(p.reached?.label).toBe('Peringatan 1');
    expect(p.next?.label).toBe('Peringatan 2');
    expect(p.left).toBe(25);
  });

  it('skips switched-off tiers and has no next past the last one', () => {
    const p = tierProgress(tiers, -120);
    expect(p.reached?.label).toBe('Peringatan 2');
    expect(p.next).toBeNull();
    expect(p.left).toBe(0);
  });

  it('works with no tiers', () => {
    expect(tierProgress([], -5)).toEqual({ used: 5, reached: null, next: null, left: 0 });
  });
});

describe('fileSizeLabel', () => {
  it('writes KB under a megabyte and MB with a comma above', () => {
    expect(fileSizeLabel(10)).toBe('1 KB');
    expect(fileSizeLabel(340 * 1024)).toBe('340 KB');
    expect(fileSizeLabel(1.25 * 1024 * 1024)).toBe('1,3 MB');
    expect(fileSizeLabel(5 * 1024 * 1024)).toBe('5 MB');
  });
});

describe('groupRules', () => {
  const rules = [
    { kind: 'violation', category: 'Ketertiban', name: 'Rambut tidak rapi' },
    { kind: 'violation', category: 'Kedisiplinan', name: 'Terlambat' },
    { kind: 'violation', category: 'Kedisiplinan', name: 'Membolos' },
    { kind: 'achievement', category: 'Akademik', name: 'Juara kelas' },
  ] as const;

  it('keeps one kind, categories and names in order', () => {
    expect(groupRules(rules, 'violation').map((g) => [g.category, g.rules.map((r) => r.name)])).toEqual([
      ['Kedisiplinan', ['Membolos', 'Terlambat']],
      ['Ketertiban', ['Rambut tidak rapi']],
    ]);
    expect(groupRules(rules, 'achievement')).toHaveLength(1);
  });

  it('filters by name or category, ignoring case, and drops empty groups', () => {
    expect(groupRules(rules, 'violation', 'BOLOS').map((g) => g.category)).toEqual(['Kedisiplinan']);
    expect(groupRules(rules, 'violation', 'ketertiban')[0]?.rules).toHaveLength(1);
    expect(groupRules(rules, 'violation', 'zzz')).toEqual([]);
  });
});
