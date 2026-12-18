import { describe, expect, it } from 'vitest';
import { agoLabel, classNamesOf, inMissingView, lateLabel, matchesStudent, minutesLate, missingCounts, timeIn } from './gate';

describe('gate labels', () => {
  it('shows times in the school timezone and heartbeat age in words', () => {
    expect(timeIn('Asia/Jakarta', '2026-11-16T00:12:00Z')).toBe('07.12');
    const now = Date.parse('2026-11-16T03:00:00Z');
    expect(agoLabel(null, now)).toBe('belum pernah');
    expect(agoLabel('2026-11-16T02:59:40Z', now)).toBe('baru saja');
    expect(agoLabel('2026-11-16T02:57:00Z', now)).toBe('3 menit lalu');
    expect(agoLabel('2026-11-15T23:00:00Z', now)).toBe('4 jam lalu');
  });
});

describe('gate page helpers', () => {
  it('counts minutes after the late line on the school clock', () => {
    expect(minutesLate('Asia/Jakarta', '2026-11-16T00:12:00Z', '07:00')).toBe(12);
    expect(minutesLate('Asia/Jakarta', '2026-11-16T23:50:00Z', '07:00')).toBe(0);
    expect(minutesLate('Asia/Jakarta', '2026-11-16T01:05:00Z', '06.45')).toBe(80);
    expect(lateLabel(12)).toBe('12 menit');
    expect(lateLabel(60)).toBe('1 jam');
    expect(lateLabel(80)).toBe('1 jam 20 menit');
  });
  it('splits the students not in yet', () => {
    const rows = [
      { name: 'Adi', className: 'X TKJ 10', leave: null },
      { name: 'Budi', className: 'X TKJ 2', leave: 'S' as const },
      { name: 'Citra', className: 'X TKJ 2', leave: null },
    ];
    expect(missingCounts(rows)).toEqual({ dicari: 2, izin: 1, semua: 3 });
    expect(rows.filter((r) => inMissingView(r, 'dicari')).map((r) => r.name)).toEqual(['Adi', 'Citra']);
    expect(rows.filter((r) => inMissingView(r, 'izin')).map((r) => r.name)).toEqual(['Budi']);
    expect(rows.filter((r) => inMissingView(r, 'semua'))).toHaveLength(3);
    expect(classNamesOf(rows)).toEqual(['X TKJ 2', 'X TKJ 10']);
    expect(matchesStudent(rows[0]!, 'adi tkj')).toBe(true);
    expect(matchesStudent(rows[0]!, 'budi')).toBe(false);
  });
});
