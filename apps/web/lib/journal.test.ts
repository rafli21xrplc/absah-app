import { describe, expect, it } from 'vitest';
import { byDate, byTeacher, dayHeading, entryState, journalCounts, monthFrom, monthIn, monthLabel, shiftMonth, shortDate } from './journal';

describe('journal helpers', () => {
  it('takes the month from the school clock, not the device', () => {
    const lateOnThe31st = new Date('2026-10-31T18:30:00Z'); // 01.30 on 1 November in Jakarta
    expect(monthIn('Asia/Jakarta', lateOnThe31st)).toBe('2026-11');
    expect(monthIn('UTC', lateOnThe31st)).toBe('2026-10');
  });

  it('writes months and dates in Indonesian', () => {
    expect(monthLabel('2026-11')).toBe('November 2026');
    expect(monthLabel('2027-01')).toBe('Januari 2027');
    expect(shortDate('2026-11-09')).toBe('Sen, 9 Nov');
  });

  it('groups by teacher in name order and keeps each teacher\'s entries in date order', () => {
    const budi = { id: 'b', name: 'Pak Budi' };
    const ani = { id: 'a', name: 'Bu Ani' };
    const groups = byTeacher([
      { teacher: budi, d: 1 },
      { teacher: ani, d: 2 },
      { teacher: budi, d: 3 },
      { teacher: null, d: 4 },
    ]);
    expect(groups.map((g) => [g.teacher?.name ?? null, g.entries.map((e) => e.d)])).toEqual([
      [null, [4]],
      ['Bu Ani', [2]],
      ['Pak Budi', [1, 3]],
    ]);
  });
});

describe('journal month', () => {
  it('takes a real month up to this one from the address', () => {
    expect(monthFrom('2026-11', '2026-12')).toBe('2026-11');
    for (const bad of [null, '2026-13', 'november', '2027-01']) expect(monthFrom(bad, '2026-12')).toBe('2026-12');
  });

  it('moves across years and writes the day in words', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(dayHeading('2026-11-09')).toBe('Senin, 9 November');
  });
});

describe('journal lines', () => {
  const entries = [
    { schoolDate: '2026-11-09', topic: 'Pecahan', status: 'locked' as const },
    { schoolDate: '2026-11-09', topic: null, status: 'submitted' as const },
    { schoolDate: '2026-11-10', topic: null, status: 'open' as const },
    { schoolDate: '2026-11-10', topic: null, status: 'missed' as const },
    { schoolDate: '2026-11-10', topic: null, status: 'locked' as const },
  ];

  it('tells a missing topic from a missing lesson', () => {
    expect(entries.map(entryState)).toEqual(['topic', 'noTopic', 'open', 'missed', 'noTopic']);
    expect(journalCounts(entries)).toEqual({ total: 5, topic: 1, noTopic: 2, open: 1, missed: 1, rate: 0.2 });
    expect(journalCounts([]).rate).toBeNull();
  });

  it('groups by day, newest first, keeping the lesson order', () => {
    expect(byDate(entries).map((d) => [d.date, d.entries.map((e) => e.status)])).toEqual([
      ['2026-11-10', ['open', 'missed', 'locked']],
      ['2026-11-09', ['locked', 'submitted']],
    ]);
  });
});
