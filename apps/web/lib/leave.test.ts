import { describe, expect, it } from 'vitest';
import type { LeaveRequest } from '@absah/contracts';
import { agoLabel, answerBody, answerPath, answerSlot, COMMON_LEAVE_REASONS, dateRangeLabel, dateTimeLabel, keyForSlot, leaveActionKeys, quickRanges, settleSlot, shiftDay, sortLeaves, spanDays } from './leave';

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

describe('agoLabel (UIX-01 D2)', () => {
  const now = Date.parse('2026-12-10T08:00:00Z');
  const ago = (ms: number) => new Date(now - ms).toISOString();
  it.each([
    [0, 'baru saja'],
    [30_000, 'baru saja'],
    [5 * 60_000, '5 menit lalu'],
    [59 * 60_000, '59 menit lalu'],
    [2 * 3_600_000, '2 jam lalu'],
    [23 * 3_600_000, '23 jam lalu'],
    [30 * 3_600_000, 'kemarin'],
    [3 * 86_400_000 + 5 * 3_600_000, '3 hari lalu'],
    [-5 * 60_000, 'baru saja'],
  ])('%d ms -> %s', (ms, label) => {
    expect(agoLabel(ago(ms), now)).toBe(label);
  });

  it('writes the full time on the school clock', () => {
    expect(dateTimeLabel('2026-12-10T01:15:00Z', 'Asia/Jakarta')).toBe('10 Des 2026, 08.15');
    expect(dateTimeLabel('2026-12-10T01:15:00Z', 'Asia/Jayapura')).toBe('10 Des 2026, 10.15');
  });
});

describe('sortLeaves', () => {
  const leave = (id: string, status: LeaveRequest['status'], createdAt: string, decidedAt: string | null = null): LeaveRequest => ({
    id,
    student: { enrollmentId: id, name: id, className: 'X' },
    kind: 'sakit',
    startsOn: '2026-12-10',
    endsOn: '2026-12-10',
    reason: 'Demam',
    hasAttachment: false,
    status,
    requestedBy: null,
    decidedBy: null,
    decidedAt,
    decisionNote: null,
    cancelledAt: null,
    createdAt,
  });
  it('puts waiting first, the longest waiting on top, then the newest decision', () => {
    const list = [
      leave('a', 'approved', '2026-12-08T00:00:00Z', '2026-12-09T00:00:00Z'),
      leave('b', 'pending', '2026-12-10T01:00:00Z'),
      leave('c', 'rejected', '2026-12-07T00:00:00Z', '2026-12-10T00:00:00Z'),
      leave('d', 'pending', '2026-12-09T01:00:00Z'),
    ];
    expect(sortLeaves(list).map((l) => l.id)).toEqual(['d', 'b', 'c', 'a']);
  });
  it('keeps the API order for ties and does not change the input', () => {
    const list = [leave('x', 'pending', '2026-12-10T00:00:00Z'), leave('y', 'pending', '2026-12-10T00:00:00Z')];
    expect(sortLeaves(list).map((l) => l.id)).toEqual(['x', 'y']);
    expect(list.map((l) => l.id)).toEqual(['x', 'y']);
  });
});

describe('answers to an izin (UIX-01 A6)', () => {
  it('Tolak carries the note only when it has text, trimmed; Setujui and Batalkan never do', () => {
    expect(answerBody('approve', 'diabaikan')).toEqual({ approve: true });
    expect(answerBody('reject')).toEqual({ approve: false });
    expect(answerBody('reject', '   ')).toEqual({ approve: false });
    expect(answerBody('reject', '  Mohon lampirkan surat dokter.  ')).toEqual({ approve: false, note: 'Mohon lampirkan surat dokter.' });
    expect(answerBody('cancel', 'diabaikan')).toEqual({});
  });

  it('decisions and cancel go to their own paths', () => {
    expect(answerPath('abc', 'approve')).toBe('/leave-requests/abc/decide');
    expect(answerPath('abc', 'reject')).toBe('/leave-requests/abc/decide');
    expect(answerPath('abc', 'cancel')).toBe('/leave-requests/abc/cancel');
  });

  it('one key per (izin, answer): the same press again reuses it, another answer or another izin gets its own', () => {
    const keys = new Map<string, string>();
    let n = 0;
    const make = () => `k${++n}`;
    const first = keyForSlot(keys, answerSlot('a', 'reject', 'Salah'), make);
    expect(keyForSlot(keys, answerSlot('a', 'reject', ' Salah '), make)).toBe(first);
    expect(keyForSlot(keys, answerSlot('a', 'approve'), make)).not.toBe(first);
    expect(keyForSlot(keys, answerSlot('b', 'reject', 'Salah'), make)).not.toBe(first);
    expect(keyForSlot(keys, answerSlot('a', 'reject', 'Catatan lain'), make)).not.toBe(first);
    expect(n).toBe(4);
  });

  it('the note does not split the slot of Setujui or Batalkan', () => {
    expect(answerSlot('a', 'approve', 'x')).toBe(answerSlot('a', 'approve'));
    expect(answerSlot('a', 'cancel', 'x')).toBe(answerSlot('a', 'cancel'));
  });

  it('a lost reply keeps the key for the retry; any answer from the API drops it', () => {
    const keys = new Map<string, string>();
    const slot = answerSlot('a', 'cancel');
    const key = keyForSlot(keys, slot, () => 'first');
    settleSlot(keys, slot, false);
    expect(keyForSlot(keys, slot, () => 'second')).toBe(key);
    settleSlot(keys, slot, true);
    expect(keyForSlot(keys, slot, () => 'second')).toBe('second');
  });
});

describe('leaveActionKeys (UIX-01 K2, K5)', () => {
  const row = (over: Partial<Pick<LeaveRequest, 'status' | 'requestedBy'>> = {}) => ({ status: 'pending' as const, requestedBy: { id: 'orang-tua', name: 'Ibu' }, ...over });
  const staff = { staff: true, meId: 'guru' };

  it('a waiting izin of someone else: Setujui and Tolak, both visible and in that order', () => {
    expect(leaveActionKeys(row(), staff)).toEqual(['approve', 'reject']);
  });
  it('the requester cannot answer their own request but can cancel it', () => {
    expect(leaveActionKeys(row({ requestedBy: { id: 'guru', name: 'Guru' } }), staff)).toEqual(['cancel']);
  });
  it('someone who is not staff only cancels', () => {
    expect(leaveActionKeys(row(), { staff: false, meId: 'x' })).toEqual(['cancel']);
  });
  it('an approved izin can be cancelled, a closed one has nothing', () => {
    expect(leaveActionKeys(row({ status: 'approved' }), staff)).toEqual(['cancel']);
    expect(leaveActionKeys(row({ status: 'rejected' }), staff)).toEqual([]);
    expect(leaveActionKeys(row({ status: 'cancelled' }), staff)).toEqual([]);
  });
  it('never more than two buttons, whatever the status, the person or the attachment: no overflow menu', () => {
    const statuses: LeaveRequest['status'][] = ['pending', 'approved', 'rejected', 'cancelled'];
    for (const status of statuses)
      for (const hasAttachment of [true, false])
        for (const who of [staff, { staff: false, meId: 'x' }, { staff: true, meId: 'orang-tua' }]) {
          const keys = leaveActionKeys({ ...row({ status }), hasAttachment } as LeaveRequest, who);
          expect(keys.length).toBeLessThanOrEqual(2);
          expect(keys).not.toContain('attachment');
        }
  });
});
