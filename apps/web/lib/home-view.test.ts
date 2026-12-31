import type { LeaveRequest, SessionSummary } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_SHORTCUTS, homeNow, mineToday, needsView, nextSession, oldestPending, pickShortcuts, schoolToday, tppkRows } from './home-view';
import { clockOffset, groupToday } from './session-clock';
import type { VisibleGroup } from './nav-menu';

const item = (key: string) => ({ key, label: key, href: `/${key}`, icon: (() => null) as never });
const groups = (...keys: string[]): VisibleGroup[] => [{ key: 'g', items: keys.map(item) }];

describe('pickShortcuts', () => {
  it('uses at most six, the daily pages first and feature pages right after', () => {
    const g = groups('rombel', 'rekap', 'dasbor', 'izin', 'hari-ini', 'jadwal', 'pkl', 'kegiatan');
    expect(pickShortcuts(g, []).map((i) => i.key)).toEqual(['hari-ini', 'izin', 'pkl', 'dasbor', 'rekap', 'kegiatan']);
    expect(pickShortcuts(g, [])).toHaveLength(MAX_SHORTCUTS);
  });

  it('shows what the person pinned, in their order, and skips pins they can no longer open', () => {
    const g = groups('hari-ini', 'izin', 'rekap');
    expect(pickShortcuts(g, ['rekap', 'bk', 'hari-ini']).map((i) => i.key)).toEqual(['rekap', 'hari-ini']);
  });

  it('falls back to the defaults when every pin is gone', () => {
    expect(pickShortcuts(groups('hari-ini', 'izin'), ['bk']).map((i) => i.key)).toEqual(['hari-ini', 'izin']);
  });

  it('cuts a long list of pins to six', () => {
    const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    expect(pickShortcuts(groups(...keys), keys)).toHaveLength(6);
  });

  it('never offers a TPPK page by itself, not even when there is room (UIX-01 11a)', () => {
    expect(pickShortcuts(groups('tppk', 'tppk-tim', 'izin'), []).map((i) => i.key)).toEqual(['izin']);
    expect(pickShortcuts(groups('tppk', 'tppk-tim'), [])).toEqual([]);
  });

  it('shows a TPPK page that the person pinned', () => {
    expect(pickShortcuts(groups('izin', 'tppk'), ['tppk']).map((i) => i.key)).toEqual(['tppk']);
  });

  it('puts an unknown page after the known ones, in menu order', () => {
    expect(pickShortcuts(groups('zzz', 'yyy', 'izin'), []).map((i) => i.key)).toEqual(['izin', 'zzz', 'yyy']);
  });
});

const session = (id: string, over: Partial<SessionSummary> = {}): SessionSummary => ({
  id,
  schoolDate: '2026-12-10',
  mode: 'per_period',
  status: 'open',
  owner: { type: 'class', id: 'c', name: 'X' },
  period: { number: 1, startsAt: '08:00', endsAt: '08:45' },
  subject: null,
  teacher: null,
  counts: { students: 28, filled: 0, absent: 0 },
  topic: null,
  canFill: true,
  ...over,
});

describe('nextSession', () => {
  const at = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  it('prefers the lesson in progress, then one past its time, then the next one', () => {
    const list = [
      session('past', { period: { number: 1, startsAt: '07:00', endsAt: '07:45' } }),
      session('now', { period: { number: 2, startsAt: '08:00', endsAt: '08:45' } }),
      session('later', { period: { number: 3, startsAt: '09:00', endsAt: '09:45' } }),
    ];
    expect(nextSession(list, at('08:10'))).toMatchObject({ kind: 'fill', session: { id: 'now' } });
    expect(nextSession([list[0] as SessionSummary, list[2] as SessionSummary], at('08:10'))).toMatchObject({ kind: 'fill', session: { id: 'past' } });
    expect(nextSession(list.slice(2), at('08:10'))).toMatchObject({ kind: 'next', session: { id: 'later' } });
  });

  it('skips what the person may not fill and what is already sent', () => {
    const list = [session('mine-sent', { status: 'submitted' }), session('theirs', { canFill: false })];
    expect(nextSession(list, at('08:10'))).toBeNull();
  });

  it('is null for a day without sessions', () => {
    expect(nextSession([], at('08:10'))).toBeNull();
  });
});

const at = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const lesson = (id: string, startsAt: string, endsAt: string, over: Partial<SessionSummary> = {}) => session(id, { period: { number: 1, startsAt, endsAt }, ...over });

describe('mineToday (V2: a missed session is never "all filled")', () => {
  it('says all filled only when every session is sent or locked', () => {
    const list = [session('a', { status: 'submitted' }), session('b', { status: 'locked' })];
    expect(mineToday(list, at('16:00'))).toMatchObject({ primary: null, missed: [], allFilled: true, total: 2 });
  });

  it('4 sent and 2 missed: the two are named and the day is not "all filled"', () => {
    const list = [
      ...['a', 'b', 'c', 'd'].map((id) => session(id, { status: 'submitted' })),
      session('m1', { status: 'missed' }),
      session('m2', { status: 'missed' }),
    ];
    const day = mineToday(list, at('16:00'));
    expect(day.missed.map((s) => s.id)).toEqual(['m1', 'm2']);
    expect(day.allFilled).toBe(false);
    expect(day.primary).toBeNull();
    expect(day.total).toBe(6);
  });

  it('a locked session counts as filled (it was sent, then closed) and never as missed', () => {
    const day = mineToday([session('s', { status: 'submitted' }), session('l', { status: 'locked' }), session('m', { status: 'missed' })], at('16:00'));
    expect(day.missed.map((s) => s.id)).toEqual(['m']);
    expect(day.allFilled).toBe(false);
    const onlyLocked = mineToday([session('l', { status: 'locked' })], at('16:00'));
    expect(onlyLocked).toMatchObject({ missed: [], allFilled: true });
  });

  it('keeps the session to fill next to the missed ones', () => {
    const list = [lesson('now', '08:00', '08:45'), session('m', { status: 'missed', period: { number: 0, startsAt: '07:00', endsAt: '07:45' } })];
    const day = mineToday(list, at('08:10'));
    expect(day.primary).toMatchObject({ kind: 'fill', session: { id: 'now' } });
    expect(day.missed.map((s) => s.id)).toEqual(['m']);
  });

  it('an open session the person may not fill is no reason to say "all filled"', () => {
    const day = mineToday([session('x', { canFill: false, period: { number: 1, startsAt: '07:00', endsAt: '07:45' } })], at('16:00'));
    expect(day.allFilled).toBe(false);
    expect(day.primary).toBeNull();
    expect(day.missed).toEqual([]);
  });

  it('a day without sessions is not "all filled"', () => {
    expect(mineToday([], at('10:00'))).toMatchObject({ primary: null, missed: [], allFilled: false, total: 0 });
  });
});

describe('schoolToday (V4: the same figure as "Perlu diisi" on /hari-ini)', () => {
  // 08:40, like the demo: lesson 1 and 2 are over or running and open, later lessons have not started.
  const demo = [
    ...Array.from({ length: 4 }, (_, i) => lesson(`past${i}`, '07:00', '07:45')),
    ...Array.from({ length: 7 }, (_, i) => lesson(`now${i}`, '08:30', '09:15')),
    ...Array.from({ length: 64 }, (_, i) => lesson(`later${i}`, '10:00', '10:45')),
    ...Array.from({ length: 20 }, (_, i) => lesson(`sent${i}`, '07:00', '07:45', { status: 'submitted' })),
    ...Array.from({ length: 6 }, (_, i) => lesson(`miss${i}`, '07:00', '07:45', { status: 'missed' })),
  ];

  it('counts what /hari-ini calls Perlu diisi, not every open session', () => {
    const day = schoolToday(demo, at('08:40'));
    expect(day).toEqual({ needFill: 11, notStarted: 64, missed: 6, total: demo.length });
    const groups = groupToday(demo, at('08:40'));
    expect(day.needFill).toBe(groups.current.length + groups.unfilled.length);
  });

  it('sessions that have not started are no alarm', () => {
    const early = schoolToday(demo, at('06:00'));
    expect(early.needFill).toBe(0);
    expect(early.notStarted).toBe(75);
  });

  it('follows the clock it is given: the same list is another figure at another time', () => {
    expect(schoolToday(demo, at('10:10')).needFill).toBe(75);
  });
});

describe('homeNow (A2: the server clock, not the phone)', () => {
  // Phone says 11.40, the server says 08.40 (Date header), school in Asia/Jakarta (UTC+7).
  const server = Date.parse('2026-12-10T08:40:00+07:00');
  const phone = Date.parse('2026-12-10T11:40:00+07:00');
  const offset = clockOffset(new Date(server).toUTCString(), phone) ?? 0;

  it('reads the school hour from the server time', () => {
    expect(homeNow(phone, offset, 'Asia/Jakarta').minutes).toBe(at('08:40'));
    expect(homeNow(phone, 0, 'Asia/Jakarta').minutes).toBe(at('11:40')); // without the header the phone is all we have
  });

  it('names the same session as /hari-ini on a phone that is 3 hours ahead or behind', () => {
    const list = [lesson('l6', '10:15', '11:00'), lesson('l1', '08:00', '08:45')];
    const ahead = homeNow(phone, offset, 'Asia/Jakarta').minutes;
    const behind = homeNow(server - 3 * 3_600_000, clockOffset(new Date(server).toUTCString(), server - 3 * 3_600_000) ?? 0, 'Asia/Jakarta').minutes;
    expect(ahead).toBe(behind);
    expect(nextSession(list, ahead)).toMatchObject({ kind: 'fill', session: { id: 'l1' } });
    // The old way: the phone's own 11.40 says lesson 6 is the one to fill and lesson 1 is long gone.
    expect(groupToday(list, at('11:40')).unfilled).toHaveLength(2);
    expect(groupToday(list, ahead).next.map((s) => s.id)).toEqual(['l6']);
  });

  it('handles another time zone of the school', () => {
    expect(homeNow(server, 0, 'Asia/Makassar').minutes).toBe(at('09:40'));
  });

  it('needs-action.tsx never asks the device clock which session is now', () => {
    const source = readFileSync(new URL('../app/(staf)/beranda/needs-action.tsx', import.meta.url), 'utf8');
    expect(source).not.toMatch(/Date\.now\(|new Date\(\)/);
  });
});

describe('needsView (R2-3: no green tick when something could not be read)', () => {
  it('says "nothing to do" only when every source answered and none has anything', () => {
    expect(needsView({ loading: false, rows: 0, failed: 0 })).toBe('empty');
  });
  it('with nothing to list and one source failed, shows the error', () => {
    expect(needsView({ loading: false, rows: 0, failed: 1 })).toBe('error');
    expect(needsView({ loading: false, rows: 0, failed: 3 })).toBe('error');
  });
  it('keeps the rows it has when another source failed', () => {
    expect(needsView({ loading: false, rows: 2, failed: 1 })).toBe('rows');
  });
  it('waits for every source before saying anything', () => {
    expect(needsView({ loading: true, rows: 0, failed: 1 })).toBe('loading');
  });
});

describe('oldestPending', () => {
  it('finds the longest waiting izin', () => {
    const leave = (id: string, status: LeaveRequest['status'], createdAt: string) => ({ id, status, createdAt }) as LeaveRequest;
    const list = [leave('a', 'pending', '2026-12-10T02:00:00Z'), leave('b', 'pending', '2026-12-09T02:00:00Z'), leave('c', 'approved', '2026-12-01T02:00:00Z')];
    expect(oldestPending(list)?.id).toBe('b');
    expect(oldestPending([leave('c', 'approved', '2026-12-01T02:00:00Z')])).toBeNull();
  });
});

describe('tppkRows (UIX-01 T11, K3)', () => {
  const team = (belowMinimum: boolean, size = belowMinimum ? 1 : 3) => ({ belowMinimum, minimum: 3, items: Array.from({ length: size }, () => ({})) });

  it('tells the admin about a team that is too small', () => {
    expect(tppkRows({ enabled: true, isAdmin: true, team: team(true) })).toEqual([{ kind: 'team', minimum: 3, empty: false }]);
  });
  it('says there is no recipient at all, apart from too few (BSAN-01)', () => {
    expect(tppkRows({ enabled: true, isAdmin: true, team: team(true, 0) })).toEqual([{ kind: 'team', minimum: 3, empty: true }]);
  });
  it('says nothing about a team that is large enough: no permanent "Papan TPPK" row', () => {
    expect(tppkRows({ enabled: true, isAdmin: true, team: team(false) })).toEqual([]);
  });
  it('with a minimum of 1: a row only when there is nobody', () => {
    const one = (n: number) => ({ belowMinimum: n < 1, minimum: 1, items: Array.from({ length: n }, () => ({})) });
    expect(tppkRows({ enabled: true, isAdmin: true, team: one(0) })).toEqual([{ kind: 'team', minimum: 1, empty: true }]);
    expect(tppkRows({ enabled: true, isAdmin: true, team: one(1) })).toEqual([]);
  });
  it('says nobody when the only recipients are inactive accounts, with or without the `active` field', () => {
    const row = [{ kind: 'team', minimum: 1, empty: true }];
    expect(tppkRows({ enabled: true, isAdmin: true, team: { belowMinimum: true, minimum: 1, items: [{ active: false }] } })).toEqual(row);
    // The pinned contracts drop `active`: the API's belowMinimum (which counts active ones only) still says it.
    expect(tppkRows({ enabled: true, isAdmin: true, team: { belowMinimum: true, minimum: 1, items: [{}] } })).toEqual(row);
  });
  it('says nothing to someone who is not the admin', () => {
    expect(tppkRows({ enabled: true, isAdmin: false, team: team(true) })).toEqual([]);
  });
  it('says nothing when the capability is off, or the team is not known yet', () => {
    expect(tppkRows({ enabled: false, isAdmin: true, team: team(true) })).toEqual([]);
    expect(tppkRows({ enabled: true, isAdmin: true, team: null })).toEqual([]);
  });
});

/**
 * ADR 0001: reading the TPPK report list is audited, so opening the home page must never do it. This follows every local import of
 * the home page and of the staff layout around it, so moving the call into a helper or another component does not slip past.
 */
describe('the home page never calls /tppk/reports (ADR 0001)', () => {
  const web = fileURLToPath(new URL('..', import.meta.url));
  const isFile = (path: string) => existsSync(path) && statSync(path).isFile();
  function resolveLocal(from: string, spec: string): string | null {
    const base = spec.startsWith('@/') ? join(web, spec.slice(2)) : spec.startsWith('.') ? join(dirname(from), spec) : null;
    if (!base) return null;
    return [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')].find(isFile) ?? null;
  }
  function reachable(roots: string[]): Map<string, string> {
    const seen = new Map<string, string>();
    const queue = roots.map((r) => join(web, r));
    for (let file = queue.pop(); file; file = queue.pop()) {
      if (seen.has(file) || !/\.tsx?$/.test(file)) continue;
      // Comments may name the path (the TODO does); only code counts.
      const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|(?<![:'"`])\/\/.*$/gm, '');
      seen.set(file, code);
      for (const m of code.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)) {
        const next = resolveLocal(file, m[1] as string);
        if (next) queue.push(next);
      }
    }
    return seen;
  }

  const files = reachable(['app/(staf)/page.tsx', 'app/(staf)/layout.tsx']);

  it('looks at the files that make up the home page', () => {
    const names = [...files.keys()].map((f) => relative(web, f));
    expect(names).toEqual(expect.arrayContaining(['app/(staf)/beranda/needs-action.tsx', 'app/(staf)/beranda/shortcuts.tsx', 'lib/home-view.ts', 'app/(staf)/staff-shell.tsx']));
    expect(files.get(join(web, 'app/(staf)/beranda/needs-action.tsx'))).toContain("'/tppk/members'");
  });

  it('none of them asks for the report list', () => {
    const callers = [...files].filter(([, code]) => code.includes('/tppk/reports') || code.includes('TppkReportList')).map(([f]) => relative(web, f));
    expect(callers).toEqual([]);
  });
});
