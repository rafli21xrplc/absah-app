import type { Role } from '@absah/contracts';

/** Mirror absah-api canSeeVisitors / canManageVisitors (the API enforces them). */
export const VISITOR_VIEWERS: Role[] = ['piket', 'admin', 'operator', 'wakasek', 'kepsek'];
export const VISITOR_MANAGERS: Role[] = ['piket', 'admin', 'operator', 'wakasek'];

interface Guest {
  name: string;
  organization: string | null;
  purpose: string;
  host: { name: string } | null;
  arrivedAt: string;
  leftAt: string | null;
}

/** "45 menit", "2 jam", "1 jam 5 menit". */
export function minutesLabel(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} menit`;
  const hours = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${hours} jam` : `${hours} jam ${rest} menit`;
}

/** How long the guest was (or, still inside today, has been) at school; null for a guest nobody signed out on a past day. */
export function stayLabel(v: Pick<Guest, 'arrivedAt' | 'leftAt'>, now: number, sameDay: boolean): string | null {
  if (!v.leftAt && !sameDay) return null;
  const end = v.leftAt ? Date.parse(v.leftAt) : now;
  return minutesLabel((end - Date.parse(v.arrivedAt)) / 60_000);
}

/** The ones still inside first, each group newest arrival first. */
export function orderVisitors<T extends Pick<Guest, 'arrivedAt' | 'leftAt'>>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => Number(a.leftAt !== null) - Number(b.leftAt !== null) || b.arrivedAt.localeCompare(a.arrivedAt));
}

/** What a search matches: the guest, the organisation, the purpose and who they came to see. */
export function matchesVisitor(v: Guest, needle: string): boolean {
  const q = needle.trim().toLocaleLowerCase('id');
  return !q || [v.name, v.organization, v.purpose, v.host?.name].filter(Boolean).join(' ').toLocaleLowerCase('id').includes(q);
}

/** The school date a day before or after "YYYY-MM-DD". */
export function shiftDate(date: string, by: 1 | -1): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}
