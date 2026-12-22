import type { Correction } from '@absah/contracts';

export type CorrectionState = Correction['status'];

/** The request as one person sent it: every student they changed in one lesson, sent together. */
export interface CorrectionRequest {
  key: string;
  session: Correction['session'];
  requestedBy: Correction['requestedBy'];
  reason: string;
  createdAt: string;
  items: Correction[];
}

/**
 * One POST creates a row per student with the same session, person, reason and time, so those four are the request.
 * Oldest first (the one waiting longest on top) unless `newestFirst`.
 */
export function groupRequests(items: readonly Correction[], newestFirst = false): CorrectionRequest[] {
  const groups = new Map<string, CorrectionRequest>();
  for (const c of items) {
    const key = [c.session.id, c.requestedBy?.id ?? '', c.createdAt, c.reason].join('|');
    const group = groups.get(key) ?? { key, session: c.session, requestedBy: c.requestedBy, reason: c.reason, createdAt: c.createdAt, items: [] };
    group.items.push(c);
    groups.set(key, group);
  }
  const order = [...groups.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const g of order) g.items.sort((a, b) => a.student.name.localeCompare(b.student.name, 'id'));
  return newestFirst ? order.reverse() : order;
}

export function countStates(items: readonly Pick<Correction, 'status'>[]): Record<CorrectionState, number> & { all: number } {
  const counts = { pending: 0, approved: 0, rejected: 0, all: items.length };
  for (const c of items) counts[c.status] += 1;
  return counts;
}

/** The API refuses a decision on one's own request, so the buttons stay away from it. */
export function mayDecide(c: Pick<Correction, 'status' | 'requestedBy'>, userId: string): boolean {
  return c.status === 'pending' && c.requestedBy?.id !== userId;
}

/** "baru saja", "5 menit lalu", "3 jam lalu", "2 hari lalu". */
export function ago(iso: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} jam lalu`;
  return `${Math.floor(minutes / (24 * 60))} hari lalu`;
}

/** How long the oldest open request has waited: "2 hari", "5 jam", "12 menit" as a number and its unit, for a figure. */
export function waitSpan(iso: string, now: number): { value: number; unit: 'menit' | 'jam' | 'hari' } {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 60) return { value: minutes, unit: 'menit' };
  if (minutes < 24 * 60) return { value: Math.floor(minutes / 60), unit: 'jam' };
  return { value: Math.floor(minutes / (24 * 60)), unit: 'hari' };
}

/** The request that has waited longest among the open ones, or null when nothing waits. */
export function oldestPending(items: readonly Pick<Correction, 'status' | 'createdAt'>[]): string | null {
  const open = items.filter((c) => c.status === 'pending').map((c) => c.createdAt);
  return open.length ? open.reduce((a, b) => (a < b ? a : b)) : null;
}

/** "Kam, 26 Nov, 14.05" on the school's clock, not the device's. */
export function momentIn(iso: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat('id-ID', { timeZone: timezone, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('weekday')}, ${get('day')} ${get('month')}, ${get('hour')}.${get('minute')}`;
}

/** What a search matches: the student, the rombel, the subject and who asked. */
export function searchText(c: Correction): string {
  return [c.student.name, c.student.className, c.session.ownerName, c.session.subject, c.requestedBy?.name].filter(Boolean).join(' ').toLocaleLowerCase('id');
}

const SHORT = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** "Sab, 28 Nov 2026": the school date of a lesson, short enough for a table cell. */
export function shortDate(iso: string): string {
  return SHORT.format(new Date(`${iso}T00:00:00Z`));
}

export interface RequestPage {
  requests: CorrectionRequest[];
  /** 1-based first and last koreksi on this page, counted over every page. */
  from: number;
  to: number;
}

/**
 * Pages of about `size` koreksi (one per student), so the footer can count the same thing as the toolbar. A request is never cut
 * between pages ("Setujui semua" must see all its students), so a page may hold more than `size` when one request is bigger.
 */
export function pageByRows(requests: readonly CorrectionRequest[], size: number): RequestPage[] {
  const pages: RequestPage[] = [];
  let rows = 0;
  for (const r of requests) {
    const last = pages.at(-1);
    if (last && last.to - last.from + 1 + r.items.length <= size) {
      last.requests.push(r);
      last.to += r.items.length;
    } else {
      pages.push({ requests: [r], from: rows + 1, to: rows + r.items.length });
    }
    rows += r.items.length;
  }
  return pages;
}
