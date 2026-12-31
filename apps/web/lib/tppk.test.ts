import type { Role } from '@absah/contracts';
import { TPPK_REPORT_CATEGORIES, TPPK_REPORT_STATUSES, TPPK_REPORTER_RELATIONS } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, formatCode, RELATIONS, reportUrl, STATUS_LABELS, isTppkMember, recipientHint, recipientWarning, splitRecipients, staffCandidates } from './tppk';

describe('recipientWarning (the minimum comes from the API: 1 or 3)', () => {
  const team = (n: number, minimum: number) => ({ items: Array.from({ length: n }, (_, i) => ({ userId: String(i) })), minimum, belowMinimum: n < minimum });
  const none = { title: 'Belum ada penerima', body: 'Pengaduan yang masuk belum bisa dibaca siapa pun.' };

  it('says nobody can read complaints when there is no recipient, whatever the minimum', () => {
    expect(recipientWarning(team(0, 1))).toEqual(none);
    expect(recipientWarning(team(0, 3))).toEqual(none);
  });
  it('with a minimum of 1, says nothing once there is one recipient', () => {
    expect(recipientWarning(team(1, 1))).toBeNull();
  });
  it('with a minimum of 3, still warns about too few', () => {
    expect(recipientWarning(team(1, 3))).toEqual({ title: 'Penerima belum cukup', body: 'Penerima pengaduan sebaiknya minimal 3 orang. Saat ini 1.' });
    expect(recipientWarning(team(3, 3))).toBeNull();
  });
  it('counts active recipients only', () => {
    const inactive = { items: [{ userId: 'off', active: false }], minimum: 1, belowMinimum: true };
    expect(recipientWarning(inactive)).toEqual(none);
    // Without the field (pinned contracts) the page passes the number it found in the staff list, and the API's answer holds.
    expect(recipientWarning({ items: [{ userId: 'x' }], minimum: 1, belowMinimum: true })).toEqual(none);
    expect(recipientWarning({ items: [{ userId: 'x' }, { userId: 'y' }], minimum: 3, belowMinimum: true }, 1)?.body).toContain('Saat ini 1.');
  });
  it('suggests a second recipient only when there is exactly one and nothing is warned', () => {
    expect(recipientHint(1, false)).toBe('Sebaiknya ada 2 penerima, agar ada pengganti.');
    expect(recipientHint(0, false)).toBeNull();
    expect(recipientHint(2, false)).toBeNull();
    // A minimum of 3 already warns: one line about the number is enough.
    expect(recipientHint(1, true)).toBeNull();
  });
});

describe('splitRecipients (a stored recipient who can no longer be one)', () => {
  const a = { userId: 'a' };
  const gone = { userId: 'gone' };
  const off = { userId: 'off', active: false };

  it('sets apart who is not in the staff list, and who the API calls inactive', () => {
    expect(splitRecipients([a, gone, off], new Set(['a', 'off']))).toEqual({ active: [a], inactive: [gone, off] });
  });
  it('goes by the `active` field alone while the staff list is not known', () => {
    expect(splitRecipients([a, off], null)).toEqual({ active: [a], inactive: [off] });
  });
});

describe('staffCandidates and industry supervisors', () => {
  const m = (userId: string, role: Role) => ({ userId, name: userId, role, status: 'active' });

  it('does not offer a pembimbing industri, unless they also hold a school staff role', () => {
    expect(staffCandidates([m('industri', 'pembimbing_industri'), m('rangkap', 'pembimbing_industri'), m('rangkap', 'guru')])).toEqual([{ userId: 'rangkap', name: 'rangkap' }]);
  });
});

describe('TPPK labels', () => {
  it('cover every value the API knows', () => {
    expect(CATEGORIES).toEqual([...TPPK_REPORT_CATEGORIES]);
    expect(RELATIONS).toEqual([...TPPK_REPORTER_RELATIONS]);
    expect(Object.keys(STATUS_LABELS)).toEqual([...TPPK_REPORT_STATUSES]);
  });

  it('formats the tracking code in two groups', () => {
    expect(formatCode('AB12CD34EF')).toBe('AB12C-D34EF');
    expect(formatCode('pendek')).toBe('pendek');
  });

  it('builds the poster address', () => {
    expect(reportUrl('https://absah.id', '0190a7e2-0000-7000-8000-000000000001')).toBe('https://absah.id/lapor?s=0190a7e2-0000-7000-8000-000000000001');
  });
});

describe('staffCandidates', () => {
  it('keeps active staff once, sorted by name', async () => {
    const { staffCandidates } = await import('./tppk');
    expect(
      staffCandidates([
        { userId: 'b', name: 'Budi', role: 'guru', status: 'active' },
        { userId: 'b', name: 'Budi', role: 'wali_kelas', status: 'active' },
        { userId: 'a', name: 'Ani', role: 'piket', status: 'active' },
        { userId: 'c', name: 'Cici', role: 'guru', status: 'suspended' },
        { userId: 'd', name: 'Dedi', role: 'orang_tua', status: 'active' },
      ]),
    ).toEqual([
      { userId: 'a', name: 'Ani' },
      { userId: 'b', name: 'Budi' },
    ]);
  });
});

describe('isTppkMember', () => {
  it('knows membership by user id only', () => {
    const team = { items: [{ userId: 'saya' }] };
    expect(isTppkMember(team, 'saya')).toBe(true);
    expect(isTppkMember(team, 'lain')).toBe(false);
    expect(isTppkMember({ items: [] }, 'saya')).toBe(false);
  });
});
