import { describe, expect, it } from 'vitest';
import { COMMON_LEAVE_REASONS, dateRangeLabel, quickRanges, shiftDay, spanDays } from './leave';

describe('leave helpers', () => {
  it('shifts and counts days across a month end', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(spanDays('2026-12-31', '2027-01-02')).toBe(3);
    expect(spanDays('2026-12-07', '2026-12-07')).toBe(1);
  });
  it('offers quick ranges from today', () => {
    expect(quickRanges('2026-12-07').map((r) => `${r.label}:${r.from}..${r.to}`)).toEqual([
      'Hari ini:2026-12-07..2026-12-07',
      'Besok:2026-12-08..2026-12-08',
      '2 hari:2026-12-07..2026-12-08',
      '3 hari:2026-12-07..2026-12-09',
    ]);
  });
  it('keeps quick reasons long enough for the API (3+ letters)', () => {
    for (const r of Object.values(COMMON_LEAVE_REASONS).flat()) expect(r.length).toBeGreaterThanOrEqual(3);
    expect(dateRangeLabel('2026-12-07', '2026-12-07')).toBe('7 Des');
  });
});
