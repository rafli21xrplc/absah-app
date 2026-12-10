import { SURAH_AYAT, SURAH_NAMES, type Role } from '@absah/contracts';

/** Mirror absah-api canRecordMemorization (the API enforces it). */
export const MEMORIZATION_WRITERS: Role[] = ['guru_tahfidz', 'admin'];

/** Options for the surah select: "67. Al-Mulk (30 ayat)". */
export const SURAH_OPTIONS = SURAH_NAMES.map((name, i) => ({ value: i + 1, label: `${i + 1}. ${name} (${SURAH_AYAT[i]} ayat)` }));

/** Ayat in a surah (1-based); 0 for an unknown number. */
export const ayatIn = (surah: number) => SURAH_AYAT[surah - 1] ?? 0;

/** Optional whole number field: '' -> undefined, else the number (the contract checks the range). */
export function optionalInt(text: string): number | undefined {
  const t = text.trim();
  return t === '' ? undefined : Number(t);
}

/** Totals over a student's setoran: count, different surah, average of the given scores (null when none were given). */
export function memorizationSummary(items: readonly { surah: number; score: number | null; ayatFrom: number; ayatTo: number }[]): {
  count: number;
  surahs: number;
  ayat: number;
  averageScore: number | null;
} {
  const scores = items.map((i) => i.score).filter((s): s is number => s !== null);
  return {
    count: items.length,
    surahs: new Set(items.map((i) => i.surah)).size,
    ayat: items.reduce((s, i) => s + (i.ayatTo - i.ayatFrom + 1), 0),
    averageScore: scores.length === 0 ? null : Math.round((scores.reduce((s, n) => s + n, 0) / scores.length) * 10) / 10,
  };
}

/** What is wrong with the ayat range, or null: both inside the surah, the end not before the start. */
export function ayatProblem(surah: number, from: number, to: number): string | null {
  const max = ayatIn(surah);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < 1) return 'Isi ayat awal dan akhir.';
  if (from > max || to > max) return `Surah ini ${max} ayat.`;
  if (to < from) return 'Ayat akhir tidak boleh sebelum ayat awal.';
  return null;
}
