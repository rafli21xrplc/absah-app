import { EARLY_WARNING_KINDS } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { daysCount, DEFAULT_RANGE, EARLY_WARNING_HINTS, kindCounts, rangeFrom, spanLabel, studentsOf } from './early-warning';

describe('early warning helpers', () => {
  it('explain every kind the API knows', () => {
    expect(Object.keys(EARLY_WARNING_HINTS).sort()).toEqual([...EARLY_WARNING_KINDS].sort());
  });

  it('counts the kinds that occur, in the API order', () => {
    const items = [{ kind: 'repeated_late' }, { kind: 'consecutive_alpa' }, { kind: 'repeated_late' }] as const;
    expect(kindCounts(items)).toEqual([
      { kind: 'consecutive_alpa', count: 1 },
      { kind: 'repeated_late', count: 2 },
    ]);
    expect(kindCounts([])).toEqual([]);
  });

  it('counts distinct students', () => {
    const s = (n: string) => ({ student: { enrollmentId: n, name: n, className: 'X' } });
    expect(studentsOf([s('a'), s('a'), s('b')])).toBe(2);
  });

  it('writes the span of the days that make a pattern', () => {
    expect(daysCount({ dates: ['2026-11-23', '2026-11-24', '2026-11-26'] })).toBe(3);
    expect(spanLabel({ dates: ['2026-11-23', '2026-11-26'], date: '2026-12-05' })).toBe('23 Nov – 26 Nov');
    expect(spanLabel({ dates: ['2026-11-23'], date: '2026-12-05' })).toBe('23 Nov');
    expect(spanLabel({ dates: [], date: '2026-12-05' })).toBe('–');
  });

  it('reads the period from the address, falling back to 14 days', () => {
    expect(rangeFrom('7')).toBe(7);
    expect(rangeFrom('30')).toBe(30);
    expect(rangeFrom('45')).toBe(DEFAULT_RANGE);
    expect(rangeFrom(null)).toBe(14);
  });
});
