import { describe, expect, it } from 'vitest';
import { matchesVisitor, minutesLabel, orderVisitors, shiftDate, stayLabel } from './visitors';

const guest = (name: string, arrivedAt: string, leftAt: string | null = null, extra: { organization?: string; purpose?: string; host?: string } = {}) => ({
  name,
  organization: extra.organization ?? null,
  purpose: extra.purpose ?? 'Antar berkas',
  host: extra.host ? { name: extra.host } : null,
  arrivedAt,
  leftAt,
});

describe('minutesLabel', () => {
  it('writes minutes, whole hours and hours with minutes', () => {
    expect(minutesLabel(0)).toBe('0 menit');
    expect(minutesLabel(45)).toBe('45 menit');
    expect(minutesLabel(120)).toBe('2 jam');
    expect(minutesLabel(65)).toBe('1 jam 5 menit');
    expect(minutesLabel(-3)).toBe('0 menit');
  });
});

describe('stayLabel', () => {
  const now = Date.parse('2026-12-03T03:30:00Z');
  it('measures a finished visit from arrival to leaving', () => {
    expect(stayLabel(guest('A', '2026-12-03T01:00:00Z', '2026-12-03T01:45:00Z'), now, true)).toBe('45 menit');
  });
  it('measures a guest still inside up to now, today only', () => {
    expect(stayLabel(guest('A', '2026-12-03T01:00:00Z'), now, true)).toBe('2 jam 30 menit');
    expect(stayLabel(guest('A', '2026-12-02T01:00:00Z'), now, false)).toBeNull();
  });
});

describe('orderVisitors', () => {
  it('puts those still inside first, newest arrival first within each group', () => {
    const list = [guest('Keluar', '2026-12-03T03:00:00Z', '2026-12-03T04:00:00Z'), guest('Lama', '2026-12-03T01:00:00Z'), guest('Baru', '2026-12-03T02:00:00Z')];
    expect(orderVisitors(list).map((g) => g.name)).toEqual(['Baru', 'Lama', 'Keluar']);
  });
});

describe('matchesVisitor', () => {
  const g = guest('Pak Hendra', '2026-12-03T01:00:00Z', null, { organization: 'Dinas Pendidikan', purpose: 'Monitoring', host: 'Bu Rina' });
  it('matches name, organisation, purpose and host, ignoring case', () => {
    for (const q of ['hendra', 'DINAS', 'monitor', 'rina', '  ']) expect(matchesVisitor(g, q)).toBe(true);
    expect(matchesVisitor(g, 'zzz')).toBe(false);
  });
});

describe('shiftDate', () => {
  it('moves a day across month and year ends', () => {
    expect(shiftDate('2026-12-03', -1)).toBe('2026-12-02');
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28');
  });
});
