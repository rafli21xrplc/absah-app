import type { JournalEntry, Role } from '@absah/contracts';

/** Mirror absah-api canReadAllJournals (the API enforces it): every other teacher sees only their own. */
export const JOURNAL_MANAGERS: Role[] = ['admin', 'kepsek', 'wakasek'];
/** Who gets the menu: people who teach, and the managers who read the journal. */
export const JOURNAL_VIEWERS: Role[] = ['guru', 'wali_kelas', 'wakasek', 'kepsek', 'admin'];

/** "2026-11" for a date in the school's timezone (not the device's). */
export function monthIn(timezone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit' }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}`;
}

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** "2026-11" -> "November 2026". */
export function monthLabel(month: string): string {
  const [year, number] = month.split('-');
  return `${MONTHS[Number(number) - 1] ?? ''} ${year ?? ''}`.trim();
}

/** "2026-11-09" -> "Sen, 9 Nov" without going through the device timezone. */
export function shortDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  return `${days[d.getUTCDay()]}, ${d.getUTCDate()} ${(MONTHS[d.getUTCMonth()] ?? '').slice(0, 3)}`;
}

/** Groups journal entries by teacher, in order of first appearance (entries arrive sorted by date). */
export function byTeacher<T extends { teacher: { id: string; name: string } | null }>(entries: T[]): { teacher: { id: string; name: string } | null; entries: T[] }[] {
  const groups = new Map<string, { teacher: { id: string; name: string } | null; entries: T[] }>();
  for (const e of entries) {
    const key = e.teacher?.id ?? '';
    const group = groups.get(key) ?? { teacher: e.teacher, entries: [] };
    group.entries.push(e);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => (a.teacher?.name ?? '').localeCompare(b.teacher?.name ?? '', 'id'));
}

/** The roles that may fill another teacher's lesson (absah-api canFillAny). */
export const LESSON_FILLERS: Role[] = ['admin', 'operator', 'wakasek', 'piket'];

/** The month in the address (?bulan=) when it is a real month not after this one, else this month. */
export function monthFrom(value: string | null, current: string): string {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value <= current ? value : current;
}

export function shiftMonth(month: string, by: number): string {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year ?? 0, (number ?? 1) - 1 + by, 1)).toISOString().slice(0, 7);
}

/** "2026-11-09" -> "Senin, 9 November". */
export function dayHeading(date: string): string {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}

/** What a lesson's journal line is missing: nothing, only the topic, or the whole lesson (still open, or never filled). */
export type EntryState = 'topic' | 'noTopic' | 'open' | 'missed';

export function entryState(entry: Pick<JournalEntry, 'topic' | 'status'>): EntryState {
  if (entry.topic) return 'topic';
  if (entry.status === 'open') return 'open';
  return entry.status === 'missed' ? 'missed' : 'noTopic';
}

export interface JournalCounts extends Record<EntryState, number> {
  total: number;
  /** Lessons with a topic, 0..1; null without any lesson. */
  rate: number | null;
}

export function journalCounts(entries: readonly Pick<JournalEntry, 'topic' | 'status'>[]): JournalCounts {
  const counts = { topic: 0, noTopic: 0, open: 0, missed: 0 };
  for (const e of entries) counts[entryState(e)] += 1;
  return { ...counts, total: entries.length, rate: entries.length === 0 ? null : counts.topic / entries.length };
}

/** Entries by school date, newest day first, each day in lesson order (as the API sends them). */
export function byDate<T extends { schoolDate: string }>(entries: readonly T[]): { date: string; entries: T[] }[] {
  const days = new Map<string, T[]>();
  for (const e of entries) days.set(e.schoolDate, [...(days.get(e.schoolDate) ?? []), e]);
  return [...days].sort(([a], [b]) => b.localeCompare(a)).map(([date, list]) => ({ date, entries: list }));
}
