import type { LeaveRequest, SessionSummary } from '@absah/contracts';
import { groupToday, minutesOfDay } from './session-clock';
import type { VisibleItem, VisibleGroup } from './nav-menu';
import { noActiveRecipient, type RecipientTeam } from './tppk';

/** The staff home shows at most this many shortcuts (UIX-01 T7): everything else is in the menu. */
export const MAX_SHORTCUTS = 6;

/**
 * The shortcuts a person gets before they pin anything, most useful first. Pages that exist only because the school switched a
 * feature on (penjemputan, PKL, hafalan...) come right after the two daily pages: if the school turned it on, somebody here uses it.
 * The menu decides who may see an item (roles and capabilities), this list only decides the order.
 */
export const DEFAULT_SHORTCUTS: readonly string[] = [
  'hari-ini',
  'izin',
  'penjemputan',
  'pkl',
  'gerbang',
  'hafalan',
  'uks',
  'mbg',
  'ujian',
  'penghubung',
  'absen-guru',
  'dasbor',
  'rekap',
  'jurnal',
  'kegiatan',
  'koreksi',
  'poin',
  'tindak-lanjut',
  'peringatan-dini',
  'bk',
  'tamu',
  'kebiasaan',
  'jam-siswa',
  'siswa',
  'rombel',
  'jadwal',
  'izin-guru',
  'pengganti',
  'laporan-guru',
  'notifikasi',
  'tagihan-siswa',
  'tagihan',
  'impor',
  'setup',
];

/** In the menu only: never one of the usual shortcuts, shown on the home page only when the person pinned it (UIX-01 11a). */
const PINNED_ONLY: ReadonlySet<string> = new Set(['tppk', 'tppk-tim']);

/**
 * The shortcuts of the home page: what the person pinned in their menu (V12), in their order; without pins, the defaults for what
 * they may open. Never more than `max`; an item that is not in the visible menu (role taken away, capability off) is skipped.
 */
export function pickShortcuts(groups: readonly VisibleGroup[], pinned: readonly string[], max = MAX_SHORTCUTS): VisibleItem[] {
  const all = groups.flatMap((g) => g.items);
  const byKey = new Map(all.map((i) => [i.key, i] as const));
  const fromPins = pinned.flatMap((k) => byKey.get(k) ?? []);
  if (fromPins.length > 0) return fromPins.slice(0, max);
  const rank = (k: string) => {
    const at = DEFAULT_SHORTCUTS.indexOf(k);
    return at === -1 ? DEFAULT_SHORTCUTS.length : at;
  };
  return all
    .filter((i) => !PINNED_ONLY.has(i.key))
    .sort((a, b) => rank(a.key) - rank(b.key))
    .slice(0, max);
}

/**
 * The session that matters to a teacher now (UIX-01 D3 "Sesi berikutnya"): the one in progress they can fill, else one that is past
 * its time and still open, else the next one today. null when nothing is left. The page's own clock groups them.
 */
export function nextSession<T extends SessionSummary>(sessions: readonly T[], nowMinutes: number): { session: T; kind: 'fill' | 'next' } | null {
  const groups = groupToday(sessions, nowMinutes);
  const fillable = [...groups.current, ...groups.unfilled].find((s) => s.canFill);
  if (fillable) return { session: fillable, kind: 'fill' };
  const next = groups.next[0];
  return next ? { session: next, kind: 'next' } : null;
}

/**
 * "Now" for the home page (UIX-01 A2): the SERVER's time, like /hari-ini, not the phone's. A phone whose clock is 3 hours off
 * must name the same session as /hari-ini does. `offsetMs` is server time minus device time (`clockOffset`, from the Date header).
 */
export function homeNow(deviceNowMs: number, offsetMs: number, timezone: string): { ms: number; minutes: number } {
  const ms = deviceNowMs + offsetMs;
  return { ms, minutes: minutesOfDay(new Date(ms), timezone) };
}

/** What the home page tells a teacher about their own day. */
export interface MineToday<T> {
  /** The session to fill now (or the next one to come): the one action of the row. null when there is none. */
  primary: { session: T; kind: 'fill' | 'next' } | null;
  /** Sessions never filled and closed. Never counted as present; the way out is to open them and ask for a correction. */
  missed: T[];
  /** Every session of the day is sent or locked. False as soon as one is open or missed: then nobody may say "all filled". */
  allFilled: boolean;
  total: number;
}

/**
 * The teacher's day for the home page (UIX-01 D3, V2). The old rule said "all filled" whenever nothing was left to fill, which was
 * also true after two sessions were missed. Now "all filled" needs every session to be sent or locked; missed ones are named.
 */
export function mineToday<T extends SessionSummary>(sessions: readonly T[], nowMinutes: number): MineToday<T> {
  return {
    primary: nextSession(sessions, nowMinutes),
    missed: sessions.filter((s) => s.status === 'missed'),
    allFilled: sessions.length > 0 && sessions.every((s) => s.status === 'submitted' || s.status === 'locked'),
    total: sessions.length,
  };
}

/** The school's day for those who watch it. `needFill` is exactly the "Perlu diisi" figure of /hari-ini (UIX-01 V4). */
export interface SchoolToday {
  /** In progress or past their time and still open: current + unfilled of `groupToday`, on the server clock. */
  needFill: number;
  /** Not started yet: no alarm, only a note. */
  notStarted: number;
  /** Never filled and closed. */
  missed: number;
  total: number;
}

/** Same grouping as /hari-ini (`groupToday`): the home page and its target page can never give two different numbers. */
export function schoolToday(sessions: readonly SessionSummary[], nowMinutes: number): SchoolToday {
  const groups = groupToday(sessions, nowMinutes);
  return {
    needFill: groups.current.length + groups.unfilled.length,
    notStarted: groups.next.length,
    missed: groups.done.filter((s) => s.status === 'missed').length,
    total: sessions.length,
  };
}

/**
 * What "Perlu tindakan" shows. "Tidak ada yang perlu dilakukan" is a claim about every source, so it needs all of them to have
 * answered: with nothing to list and a source that failed, it is an error to try again, never a green tick (R2-3).
 */
export function needsView(i: { loading: boolean; rows: number; failed: number }): 'loading' | 'rows' | 'error' | 'empty' {
  if (i.loading) return 'loading';
  if (i.rows > 0) return 'rows';
  return i.failed > 0 ? 'error' : 'empty';
}

/** The longest-waiting izin among those that wait, or null. */
export function oldestPending(leaves: readonly LeaveRequest[]): LeaveRequest | null {
  const waiting = leaves.filter((l) => l.status === 'pending');
  return waiting.reduce<LeaveRequest | null>((oldest, l) => (!oldest || Date.parse(l.createdAt) < Date.parse(oldest.createdAt) ? l : oldest), null);
}

/** What the home page says about TPPK, for one person (UIX-01 T11, K3). */
export type TppkRow = { kind: 'team'; minimum: number; empty: boolean };

export interface TppkInput {
  /** The school has TPPK switched on (capability student.tppk). Without it there is nothing to say. */
  enabled: boolean;
  isAdmin: boolean;
  /** GET /tppk/members, or null while it is not known. */
  team: RecipientTeam | null;
}

/**
 * The TPPK rows of "Perlu tindakan". Only what needs someone: for now a team that is too small, told to the admin.
 *
 * TODO(contract): docs/adr/0001-jumlah-laporan-tppk-tanpa-audit.md. The row "n laporan TPPK baru" for team members comes back when
 * `TppkMemberList.viewer` ({ isMember, newReportCount }) is in the pinned @absah/contracts. Do not count the report list instead:
 * the API audits every read of it, and it sends the browser a summary of each report.
 */
export function tppkRows(i: TppkInput): TppkRow[] {
  if (!i.enabled || !i.team) return [];
  return i.isAdmin && i.team.belowMinimum ? [{ kind: 'team', minimum: i.team.minimum, empty: noActiveRecipient(i.team) }] : [];
}
