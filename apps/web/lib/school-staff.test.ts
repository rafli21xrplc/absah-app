import type { Role } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { staffCandidates } from './school-staff';

describe('staffCandidates and industry supervisors', () => {
  const m = (userId: string, role: Role) => ({ userId, name: userId, role, status: 'active' });

  it('does not offer a pembimbing industri, unless they also hold a school staff role', () => {
    expect(staffCandidates([m('industri', 'pembimbing_industri'), m('rangkap', 'pembimbing_industri'), m('rangkap', 'guru')])).toEqual([{ userId: 'rangkap', name: 'rangkap' }]);
  });
});

describe('staffCandidates', () => {
  it('keeps active staff once, sorted by name', () => {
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
