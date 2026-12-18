import type { CounselingFollowUp, EarlyWarningKind, PointKind, Role } from '@absah/contracts';
import { POINT_ENTRY_MAX_BACKDATE_DAYS, POINT_EVIDENCE_MAX_BYTES, POINT_EVIDENCE_TYPES } from '@absah/contracts';

/** Mirror absah-api policies for kesiswaan (the API enforces them; these only decide what to show). */
export const POINT_RECORDERS: Role[] = ['admin', 'wakasek', 'wali_kelas', 'guru'];
export const POINT_MANAGERS: Role[] = ['admin', 'wakasek'];
export const POINT_RULE_READERS: Role[] = ['admin', 'kepsek', 'wakasek', 'wali_kelas', 'guru'];
export const POINT_PROFILE_READERS: Role[] = ['admin', 'kepsek', 'wakasek', 'wali_kelas'];
export const FOLLOWUP_READERS: Role[] = ['admin', 'kepsek', 'wakasek', 'wali_kelas', 'guru_bk'];
export const FOLLOWUP_CLOSERS: Role[] = ['admin', 'wakasek', 'wali_kelas', 'guru_bk'];
export const EARLY_WARNING_READERS: Role[] = FOLLOWUP_READERS;
export const BK_READERS: Role[] = ['guru_bk', 'admin'];
export const BK_WRITERS: Role[] = ['guru_bk'];

export const POINT_KIND_LABELS: Record<PointKind, string> = { violation: 'Pelanggaran', achievement: 'Prestasi' };

export const EARLY_WARNING_LABELS: Record<EarlyWarningKind, string> = {
  consecutive_alpa: 'Alpa berturut-turut',
  repeated_late: 'Terlambat berulang',
  bolos_jam: 'Bolos jam pelajaran',
  pkl_absence: 'Tidak hadir PKL',
};

export const FOLLOW_UP_LABELS: Record<CounselingFollowUp, string> = { none: 'Tanpa tindak lanjut', planned: 'Tindak lanjut direncanakan', done: 'Tindak lanjut selesai' };

/** "+20" for a prestasi, "-5" for a pelanggaran (a real minus sign would be read aloud as "minus", and that is fine). */
export const signedPoints = (points: number): string => (points > 0 ? `+${points}` : `${points}`);

/** The oldest date an entry may be recorded for, given today (YYYY-MM-DD, school clock). */
export function earliestEntryDate(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - POINT_ENTRY_MAX_BACKDATE_DAYS);
  return d.toISOString().slice(0, 10);
}

export type EvidenceCheck = { ok: true; contentType: (typeof POINT_EVIDENCE_TYPES)[number] } | { ok: false; message: string };

/** Checks a chosen file before asking the API for an upload URL, so the person hears about it at once. */
export function checkEvidence(file: { size: number; type: string }): EvidenceCheck {
  const contentType = (POINT_EVIDENCE_TYPES as readonly string[]).includes(file.type) ? (file.type as (typeof POINT_EVIDENCE_TYPES)[number]) : null;
  if (!contentType) return { ok: false, message: 'Bukti harus berupa foto (JPEG, PNG, WebP) atau PDF.' };
  if (file.size <= 0) return { ok: false, message: 'Berkas kosong.' };
  if (file.size > POINT_EVIDENCE_MAX_BYTES) return { ok: false, message: 'Bukti maksimal 5 MB.' };
  return { ok: true, contentType };
}

/** The wording of one point total: "-35 poin pelanggaran, +20 poin prestasi". */
export function totalsLine(violationPoints: number, achievementPoints: number): string {
  return `${signedPoints(violationPoints)} poin pelanggaran, ${signedPoints(achievementPoints)} poin prestasi`;
}

/** The points a form sends for a rule: the person types how many (1..100), the kind gives the sign. */
export function signedForKind(kind: PointKind, amount: number): number {
  const n = Math.abs(Math.trunc(amount));
  return kind === 'violation' ? -n : n;
}

/** The number shown in the "how many points" box when editing a rule. */
export const amountOf = (points: number): number => Math.abs(points);

/** Valid amount of a rule's points as typed (1..100, whole numbers). */
export const isValidAmount = (amount: number): boolean => Number.isInteger(amount) && amount >= 1 && amount <= 100;

export interface Tier {
  minPoints: number;
  label: string;
  active: boolean;
}

/**
 * Where a student stands on the ambang: the highest active tier their pelanggaran points have reached, the next one up
 * and how many points are left to it. The API opens a task when the total reaches a tier's minPoints, so "reached" is >=.
 */
export function tierProgress<T extends Tier>(tiers: readonly T[], violationPoints: number): { used: number; reached: T | null; next: T | null; left: number } {
  const used = Math.abs(violationPoints);
  const active = tiers.filter((t) => t.active).sort((a, b) => a.minPoints - b.minPoints);
  const reached = [...active].reverse().find((t) => t.minPoints <= used) ?? null;
  const next = active.find((t) => t.minPoints > used) ?? null;
  return { used, reached, next, left: next ? next.minPoints - used : 0 };
}

/** "340 KB" or "1,2 MB" for a chosen file (Indonesian decimal comma). */
export function fileSizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(Math.round((bytes / (1024 * 1024)) * 10) / 10).toString().replace('.', ',')} MB`;
}

/** Rules of one kind, grouped by category (A to Z), each group by name; `needle` keeps rules whose name or category contains it. */
export function groupRules<T extends { kind: PointKind; category: string; name: string }>(rules: readonly T[], kind: PointKind, needle = ''): { category: string; rules: T[] }[] {
  const q = needle.trim().toLocaleLowerCase('id');
  const kept = rules.filter((r) => r.kind === kind && (!q || `${r.name} ${r.category}`.toLocaleLowerCase('id').includes(q)));
  const categories = [...new Set(kept.map((r) => r.category))].sort((a, b) => a.localeCompare(b, 'id'));
  return categories.map((category) => ({ category, rules: kept.filter((r) => r.category === category).sort((a, b) => a.name.localeCompare(b.name, 'id')) }));
}
