import { describe, expect, it } from 'vitest';
import { nextSort, parseSort, percent, periodFrom, periodQuery, periodText, semesterLabel, sortRows, streamsOf, sumRecap } from './report';

const semesters = [
  { id: '00000000-0000-4000-8000-000000000001', academicYear: '2026/2027', number: 1, startsOn: '2026-07-13', endsOn: '2026-12-19' },
  { id: '00000000-0000-4000-8000-000000000002', academicYear: '2026/2027', number: 2, startsOn: '2027-01-04', endsOn: '2027-06-19' },
];
const params = (q: string) => new URLSearchParams(q);

describe('periodFrom', () => {
  it('takes the semester in the URL', () => {
    expect(periodFrom(params(`semester=${semesters[0]?.id ?? ''}`), semesters, '2027-02-01')).toEqual({ from: '2026-07-13', to: '2026-12-19', semesterId: semesters[0]?.id });
  });

  it('takes a valid date range', () => {
    expect(periodFrom(params('from=2027-01-11&to=2027-01-15'), semesters, '2027-02-01')).toEqual({ from: '2027-01-11', to: '2027-01-15', semesterId: null });
  });

  it('falls back to the current semester, then to today', () => {
    expect(periodFrom(params('from=2027-01-15&to=2027-01-11'), semesters, '2027-02-01').semesterId).toBe(semesters[1]?.id);
    expect(periodFrom(params('semester=unknown'), semesters, '2026-12-28')).toEqual({ from: '2026-12-28', to: '2026-12-28', semesterId: null });
  });
});

describe('labels', () => {
  it('formats periods, semesters and rates', () => {
    expect(periodQuery({ from: '2027-01-11', to: '2027-01-11', semesterId: null })).toBe('from=2027-01-11&to=2027-01-11');
    expect(semesterLabel({ number: 2, academicYear: '2026/2027' })).toBe('Semester genap 2026/2027');
    expect(percent(0.9123)).toBe('91,2%');
    expect(percent(1)).toBe('100%');
    expect(percent(null)).toBe('–');
  });
});

describe('streamsOf', () => {
  it('lists the jurusan present, in catalog order', () => {
    expect(streamsOf([{ stream: 'ips' }, { stream: null }, { stream: 'ipa' }, { stream: 'ips' }])).toEqual(['ipa', 'ips']);
    expect(streamsOf([{ stream: null }])).toEqual([]);
  });
});

describe('recap table', () => {
  it('adds the rows up like the API totals a rombel', () => {
    const total = sumRecap([
      { counts: { H: 2, T: 1, S: 1, I: 0, A: 0 }, days: 4 },
      { counts: { H: 0, T: 0, S: 0, I: 0, A: 2 }, days: 2 },
    ]);
    expect(total).toEqual({ counts: { H: 2, T: 1, S: 1, I: 0, A: 2 }, days: 6, presentRate: 0.5 });
    expect(sumRecap([]).presentRate).toBeNull();
  });

  it('cycles a column: numbers largest first, names A first, then back to the API order', () => {
    expect(nextSort(null, 'alpa', false)).toBe('-alpa');
    expect(nextSort(parseSort('-alpa'), 'alpa', false)).toBe('alpa');
    expect(nextSort(parseSort('alpa'), 'alpa', false)).toBeNull();
    expect(nextSort(null, 'nama', true)).toBe('nama');
    expect(nextSort(parseSort('nama'), 'nama', true)).toBe('-nama');
    expect(nextSort(parseSort('-nama'), 'nama', true)).toBeNull();
  });

  it('sorts a copy and keeps rows without a value last', () => {
    const rows = [{ n: 'VII B', r: null }, { n: 'VII A', r: 0.5 }, { n: 'VII C', r: 0.9 }];
    const read = { rate: (x: (typeof rows)[number]) => x.r, name: (x: (typeof rows)[number]) => x.n };
    expect(sortRows(rows, parseSort('rate'), read).map((x) => x.n)).toEqual(['VII A', 'VII C', 'VII B']);
    expect(sortRows(rows, parseSort('-rate'), read).map((x) => x.n)).toEqual(['VII C', 'VII A', 'VII B']);
    expect(sortRows(rows, parseSort('name'), read).map((x) => x.n)).toEqual(['VII A', 'VII B', 'VII C']);
    expect(sortRows(rows, null, read)).toEqual(rows);
    expect(rows[0]?.n).toBe('VII B');
  });

  it('writes the period in words', () => {
    expect(periodText({ from: '2026-07-13', to: '2026-07-13' })).toBe('13 Jul 2026');
    expect(periodText({ from: '2026-07-13', to: '2026-12-19' })).toBe('13 Jul 2026 – 19 Des 2026');
  });
});
