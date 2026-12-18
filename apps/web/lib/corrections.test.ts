import type { Correction } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { ago, countStates, groupRequests, mayDecide, momentIn, searchText } from './corrections';

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
interface Patch extends Partial<Omit<Correction, 'student' | 'session' | 'requestedBy'>> {
  student?: string;
  session?: number;
  by?: number;
  at?: string;
}
function make(n: number, { student, session, by, at, ...rest }: Patch): Correction {
  return {
    id: ID(n),
    session: { id: ID(100 + (session ?? 1)), schoolDate: '2026-11-26', ownerName: 'X AKL 1', subject: 'Basis Data', period: 2 },
    student: { enrollmentId: ID(200 + n), name: student ?? `Siswa ${n}`, className: 'X AKL 1' },
    fromStatus: 'A',
    toStatus: 'S',
    reason: 'Surat dokter menyusul',
    status: 'pending',
    requestedBy: { id: ID(300 + (by ?? 1)), name: 'Bu Guru' },
    decidedBy: null,
    decidedAt: null,
    decisionNote: null,
    createdAt: at ?? '2026-11-26T07:00:00.000+00:00',
    ...rest,
  };
}

describe('groupRequests', () => {
  const items = [
    make(1, { student: 'Budi' }),
    make(2, { student: 'Ani' }),
    make(3, { session: 2, at: '2026-11-27T07:00:00.000+00:00' }),
    make(4, { by: 2, student: 'Citra' }),
  ];

  it('puts students sent together in one request, by name', () => {
    const groups = groupRequests(items);
    expect(groups).toHaveLength(3);
    expect(groups.find((g) => g.items.length === 2)?.items.map((i) => i.student.name)).toEqual(['Ani', 'Budi']);
  });

  it('lists the one waiting longest first, or the newest first', () => {
    expect(groupRequests(items).at(-1)?.createdAt).toBe('2026-11-27T07:00:00.000+00:00');
    expect(groupRequests(items, true)[0]?.createdAt).toBe('2026-11-27T07:00:00.000+00:00');
  });
});

describe('states', () => {
  it('counts each state and the whole', () => {
    expect(countStates([make(1, {}), make(2, { status: 'approved' }), make(3, { status: 'approved' })])).toEqual({ pending: 1, approved: 2, rejected: 0, all: 3 });
  });

  it('keeps a decider away from their own request and from one already decided', () => {
    expect(mayDecide(make(1, { by: 1 }), ID(301))).toBe(false);
    expect(mayDecide(make(1, { by: 1 }), ID(999))).toBe(true);
    expect(mayDecide(make(1, { status: 'rejected' }), ID(999))).toBe(false);
  });
});

describe('time', () => {
  it('says how long ago', () => {
    const now = Date.parse('2026-11-26T12:00:00Z');
    expect(ago('2026-11-26T11:59:40Z', now)).toBe('baru saja');
    expect(ago('2026-11-26T11:55:00Z', now)).toBe('5 menit lalu');
    expect(ago('2026-11-26T09:00:00Z', now)).toBe('3 jam lalu');
    expect(ago('2026-11-24T12:00:00Z', now)).toBe('2 hari lalu');
  });

  it('writes the moment on the school clock', () => {
    expect(momentIn('2026-11-26T07:05:00Z', 'Asia/Jakarta')).toBe('Kam, 26 Nov, 14.05');
    expect(momentIn('2026-11-26T07:05:00Z', 'Asia/Jayapura')).toBe('Kam, 26 Nov, 16.05');
  });

  it('searches student, rombel, subject and requester', () => {
    expect(searchText(make(1, { student: 'Budi' }))).toBe('budi x akl 1 x akl 1 basis data bu guru');
  });
});
