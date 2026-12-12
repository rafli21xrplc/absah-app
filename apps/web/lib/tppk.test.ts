import { TPPK_REPORT_CATEGORIES, TPPK_REPORT_STATUSES, TPPK_REPORTER_RELATIONS } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, formatCode, RELATIONS, reportUrl, STATUS_LABELS, isTppkMember } from './tppk';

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
