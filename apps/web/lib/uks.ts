import type { Role, UksOutcome } from '@absah/contracts';

/** Mirror absah-api canUseUks (the API enforces it): the notes are medical, only the petugas reads them. */
export const UKS_STAFF: Role[] = ['petugas_uks'];

export const OUTCOME_LABELS: Record<UksOutcome, string> = {
  kembali_kelas: 'Kembali ke kelas',
  istirahat: 'Istirahat di UKS',
  dipulangkan: 'Dipulangkan',
};
export const OUTCOMES = Object.keys(OUTCOME_LABELS) as UksOutcome[];

/** What a choice of outcome means for the student and the parents, in one line under it. */
export const OUTCOME_HINTS: Record<UksOutcome, string> = {
  kembali_kelas: 'Siswa kembali belajar setelah ditangani.',
  istirahat: 'Siswa tetap di UKS. Presensinya tidak berubah.',
  dipulangkan: 'Sisa pelajaran hari ini ditandai sakit dan orang tua diberi tahu.',
};

/** Complaints the petugas writes most; a tap fills the field, which can still be changed. */
export const COMMON_COMPLAINTS = ['Pusing', 'Demam', 'Sakit perut', 'Mual', 'Luka ringan', 'Lemas'] as const;

export type OutcomeView = UksOutcome | 'semua';
export const OUTCOME_VIEWS: OutcomeView[] = ['semua', ...OUTCOMES];

interface VisitLike {
  outcome: UksOutcome;
  complaint: string;
  action: string | null;
  student: { enrollmentId: string; name: string; className: string };
}

/** How many visits of the day ended each way, and in all. */
export function outcomeCounts(visits: readonly VisitLike[]): Record<OutcomeView, number> {
  const counts: Record<OutcomeView, number> = { semua: visits.length, kembali_kelas: 0, istirahat: 0, dipulangkan: 0 };
  for (const v of visits) counts[v.outcome] += 1;
  return counts;
}

/** How often each student came that day: a second visit is worth a look. */
export function visitsPerStudent(visits: readonly VisitLike[]): Map<string, number> {
  const seen = new Map<string, number>();
  for (const v of visits) seen.set(v.student.enrollmentId, (seen.get(v.student.enrollmentId) ?? 0) + 1);
  return seen;
}

/** Search over the student, the rombel, the complaint and what was done; case and spacing ignored. */
export function matchesVisit(v: VisitLike, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = `${v.student.name} ${v.student.className} ${v.complaint} ${v.action ?? ''}`.toLowerCase();
  return words.every((w) => text.includes(w));
}
