import type { LeaveKind, LeaveStatus, Role } from '@absah/contracts';

export const LEAVE_KIND_LABELS: Record<LeaveKind, string> = { sakit: 'Sakit', izin: 'Izin' };
export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
};
/**
 * Staff who can enter and decide izin. The API checks the wali kelas of each student, and in a small
 * school the admin is often a wali kelas too, so the admin role is included.
 */
export const LEAVE_STAFF: Role[] = ['guru', 'wali_kelas', 'wakasek', 'kepsek', 'admin'];

/** YYYY-MM-DD in the school timezone (CLAUDE.md rule 6). */
export const todayIn = (timezone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());

export function dateRangeLabel(startsOn: string, endsOn: string): string {
  const fmt = (d: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  return startsOn === endsOn ? fmt(startsOn) : `${fmt(startsOn)} – ${fmt(endsOn)}`;
}

/** Reasons a wali kelas hears most on the phone, per kind; one tap fills the field (still editable). */
export const COMMON_LEAVE_REASONS: Record<LeaveKind, string[]> = {
  sakit: ['Demam', 'Batuk dan pilek', 'Sakit perut', 'Kontrol ke dokter'],
  izin: ['Acara keluarga', 'Ada keluarga yang meninggal', 'Mengurus dokumen', 'Keperluan keluarga'],
};

/** Plain date math on ISO dates (no timezone involved). */
export function shiftDay(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Days in an inclusive range, 1 for a single day. */
export const spanDays = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;

/** Quick choices for the dates: today, tomorrow, today and tomorrow, three days from today. */
export function quickRanges(today: string): { label: string; from: string; to: string }[] {
  return [
    { label: 'Hari ini', from: today, to: today },
    { label: 'Besok', from: shiftDay(today, 1), to: shiftDay(today, 1) },
    { label: '2 hari', from: today, to: shiftDay(today, 1) },
    { label: '3 hari', from: today, to: shiftDay(today, 2) },
  ];
}
