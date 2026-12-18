import type { EarlyWarning, EarlyWarningKind } from '@absah/contracts';
import { EARLY_WARNING_KINDS } from '@absah/contracts';
import { dateRangeLabel } from './leave';

/** The periods the page offers (the API takes 1 to 60). */
export const WARNING_RANGES = [7, 14, 30] as const;
export type WarningRange = (typeof WARNING_RANGES)[number];
export const DEFAULT_RANGE: WarningRange = 14;

/** What each pattern means, in the words a wali kelas would use. */
export const EARLY_WARNING_HINTS: Record<EarlyWarningKind, string> = {
  consecutive_alpa: 'tidak hadir tanpa keterangan beberapa hari berturut-turut',
  repeated_late: 'terlambat berulang kali dalam beberapa hari',
  bolos_jam: 'ada di sekolah tetapi tidak mengikuti jam pelajaran',
  pkl_absence: 'tidak hadir di tempat PKL',
};

/** How many warnings of each kind, only the kinds that occur, in the API's order of kinds. */
export function kindCounts(items: readonly Pick<EarlyWarning, 'kind'>[]): { kind: EarlyWarningKind; count: number }[] {
  return EARLY_WARNING_KINDS.map((kind) => ({ kind, count: items.filter((w) => w.kind === kind).length })).filter((k) => k.count > 0);
}

/** How many different students the warnings are about. */
export const studentsOf = (items: readonly Pick<EarlyWarning, 'student'>[]): number => new Set(items.map((w) => w.student.enrollmentId)).size;

/** "3 hari" for the days that make a pattern; a single day is just "1 hari". */
export const daysCount = (w: Pick<EarlyWarning, 'dates'>): number => w.dates.length;

/** "23 Nov – 26 Nov" for the days of the pattern, "–" when the API sent none. */
export function spanLabel(w: Pick<EarlyWarning, 'dates' | 'date'>): string {
  const first = w.dates[0];
  const last = w.dates[w.dates.length - 1];
  return first && last ? dateRangeLabel(first, last) : '–';
}

/** A warning's own range, or the default when the address holds nothing usable. */
export function rangeFrom(value: string | null): WarningRange {
  return WARNING_RANGES.find((r) => String(r) === value) ?? DEFAULT_RANGE;
}
