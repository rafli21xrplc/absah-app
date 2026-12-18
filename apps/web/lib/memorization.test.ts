import { describe, expect, it } from 'vitest';
import { ayatIn, ayatProblem, memorizationSummary, optionalInt, SURAH_OPTIONS } from './memorization';

describe('memorization helpers', () => {
  it('lists every surah with its ayat count', () => {
    expect(SURAH_OPTIONS).toHaveLength(114);
    expect(SURAH_OPTIONS[66]).toEqual({ value: 67, label: '67. Al-Mulk (30 ayat)' });
    expect(ayatIn(1)).toBe(7);
    expect(ayatIn(115)).toBe(0);
  });

  it('reads optional numbers', () => {
    expect(optionalInt(' ')).toBeUndefined();
    expect(optionalInt('88')).toBe(88);
  });
});

describe('memorizationSummary and ayatProblem', () => {
  it('adds up the setoran', () => {
    const items = [
      { surah: 67, score: 88, ayatFrom: 1, ayatTo: 15 },
      { surah: 67, score: null, ayatFrom: 16, ayatTo: 30 },
      { surah: 1, score: 91, ayatFrom: 1, ayatTo: 7 },
    ];
    expect(memorizationSummary(items)).toEqual({ count: 3, surahs: 2, ayat: 37, averageScore: 89.5 });
    expect(memorizationSummary([]).averageScore).toBeNull();
  });
  it('checks the range against the surah', () => {
    expect(ayatProblem(67, 1, 15)).toBeNull();
    expect(ayatProblem(67, 1, 31)).toBe('Surah ini 30 ayat.');
    expect(ayatProblem(67, 10, 5)).toContain('sebelum');
    expect(ayatProblem(67, Number.NaN, 5)).toBe('Isi ayat awal dan akhir.');
  });
});
