import type { Role } from '@absah/contracts';

/** Mirrors absah-api canSeeGateToday / canRecordArrivals / canManageKiosks (the API enforces them). */
export const GATE_VIEWERS: Role[] = ['piket', 'admin', 'operator', 'wakasek', 'kepsek'];
export const ARRIVAL_RECORDERS: Role[] = ['piket', 'admin', 'operator', 'wakasek'];
export const KIOSK_MANAGERS: Role[] = ['admin', 'operator'];

/** "07.12" in the school timezone. */
export const timeIn = (timezone: string, iso: string) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));

/** "3 menit lalu", for a kiosk heartbeat. */
export function agoLabel(iso: string | null, now = Date.now()): string {
  if (!iso) return 'belum pernah';
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} jam lalu` : `${Math.round(hours / 24)} hari lalu`;
}

/** The arrival board is polled this often while the tab is visible (GRB-08). */
export const BOARD_POLL_MS = 5_000;
/** Without an answer for this long the board says it may be out of date. */
export const BOARD_STALE_MS = 20_000;

interface BoardRow {
  students: number;
  onTime: number;
  late: number;
  notArrived: number;
  excused: number;
}

/** Students who still need someone to look for them: not in yet and not covered by an approved izin. */
export const toChase = (row: Pick<BoardRow, 'notArrived' | 'excused'>) => Math.max(0, row.notArrived - row.excused);

/** Share of the rombel that is in (on time or late), whole percent; 0 for an empty rombel. */
export const arrivedPercent = (row: Pick<BoardRow, 'students' | 'onTime' | 'late'>) => (row.students === 0 ? 0 : Math.round(((row.onTime + row.late) * 100) / row.students));

/** Rombel with the most students to chase first, then by name (numbers in names compare as numbers). */
export const boardOrder = <T extends BoardRow & { className: string }>(rows: T[]): T[] =>
  [...rows].sort((a, b) => toChase(b) - toChase(a) || a.className.localeCompare(b.className, 'id', { numeric: true }));

export const boardIsStale = (lastOkAt: number | null, now: number) => lastOkAt === null || now - lastOkAt > BOARD_STALE_MS;

/** Reasons piket write most for an arrival without a card; a tap fills the field, which can still be changed. */
export const COMMON_ARRIVAL_REASONS = ['Kartu tertinggal', 'Kartu rusak', 'HP orang tua tertinggal', 'Diantar orang tua'] as const;

/** Minutes of the day ("07:05" or "07.05" -> 425). */
const minutesOf = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.replace('.', ':').split(':').map(Number);
  return h * 60 + m;
};

/** How many minutes after the late line someone arrived, on the school clock (0 when on time). */
export function minutesLate(timezone: string, arrivedAt: string, lateAfter: string): number {
  return Math.max(0, minutesOf(timeIn(timezone, arrivedAt)) - minutesOf(lateAfter));
}

/** "12 menit" or "1 jam 5 menit". */
export function lateLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} menit`;
  const rest = minutes % 60;
  return rest === 0 ? `${Math.floor(minutes / 60)} jam` : `${Math.floor(minutes / 60)} jam ${rest} menit`;
}

export type MissingView = 'dicari' | 'izin' | 'semua';
export const MISSING_VIEWS: MissingView[] = ['dicari', 'izin', 'semua'];

interface MissingLike {
  name: string;
  className: string;
  leave: 'S' | 'I' | null;
}

/** Not in yet, split: to chase (no izin) and covered by an approved izin. */
export function missingCounts(rows: readonly MissingLike[]): Record<MissingView, number> {
  const izin = rows.filter((r) => r.leave !== null).length;
  return { dicari: rows.length - izin, izin, semua: rows.length };
}

export function inMissingView(row: MissingLike, view: MissingView): boolean {
  return view === 'semua' || (view === 'izin') === (row.leave !== null);
}

/** Search on name and rombel, every word, case ignored. */
export function matchesStudent(row: { name: string; className: string }, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = `${row.name} ${row.className}`.toLowerCase();
  return words.every((w) => text.includes(w));
}

/** Rombel names in natural order (X TKJ 2 before X TKJ 10). */
export function classNamesOf(rows: readonly { className: string }[]): string[] {
  return [...new Set(rows.map((r) => r.className))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
}
