import { SUBSTITUTE_ROLES, SUBSTITUTION_ASSIGNERS, SUBSTITUTION_VIEWERS, TEACHER_CHECKIN_ROLES, TEACHER_LEAVE_DECIDERS, TEACHER_REPORT_READERS } from '@absah/contracts';
import type { LeaveStatus, Role, TeacherDayStatus, TeacherLeaveKind } from '@absah/contracts';

/** Role lists come from the contracts, the same constants the API's policies are built from. */
export const TEACHER_CHECKIN: Role[] = [...TEACHER_CHECKIN_ROLES];
export const TEACHER_LEAVE_DECIDING: Role[] = [...TEACHER_LEAVE_DECIDERS];
export const SUBSTITUTION_READING: Role[] = [...SUBSTITUTION_VIEWERS];
export const SUBSTITUTION_ASSIGNING: Role[] = [...SUBSTITUTION_ASSIGNERS];
export const TEACHER_REPORT_READING: Role[] = [...TEACHER_REPORT_READERS];
export const SUBSTITUTE_ROLE_LIST: Role[] = [...SUBSTITUTE_ROLES];

export const TEACHER_LEAVE_KIND_LABELS: Record<TeacherLeaveKind, string> = { sakit: 'Sakit', izin: 'Izin', dinas: 'Dinas luar' };

export const TEACHER_DAY_LABELS: Record<TeacherDayStatus, string> = {
  present: 'Hadir',
  late: 'Terlambat',
  sakit: 'Sakit',
  izin: 'Izin',
  dinas: 'Dinas luar',
  none: 'Tanpa catatan',
};

/** "07.05" for an instant on the school's clock (the school wall clock writes hours and minutes with a dot). */
export function clockLabel(iso: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const value = (type: 'hour' | 'minute') => parts.find((p) => p.type === type)?.value ?? '00';
  return `${value('hour')}.${value('minute')}`;
}

/** "07.00" for a "HH:MM" school start. */
export const startLabel = (hhmm: string): string => hhmm.slice(0, 5).replace(':', '.');

/** What the teacher reads after checking in. */
export function checkInSummary(attendance: { checkedInAt: string; checkedOutAt: string | null; late: boolean }, schoolStart: string, timezone: string): string {
  const inAt = `Masuk pukul ${clockLabel(attendance.checkedInAt, timezone)}`;
  const status = attendance.late ? `terlambat (sekolah mulai ${startLabel(schoolStart)})` : 'tepat waktu';
  const out = attendance.checkedOutAt ? ` · Pulang pukul ${clockLabel(attendance.checkedOutAt, timezone)}` : '';
  return `${inAt}, ${status}${out}`;
}

/** An izin can be withdrawn while pending, or approved and not over (mirrors the API). */
export const mayCancelTeacherLeave = (leave: { status: LeaveStatus; endsOn: string }, today: string): boolean => (leave.status === 'pending' || leave.status === 'approved') && leave.endsOn >= today;

/** Problems with the form before it is sent, as the message to show, or null. */
export function teacherLeaveProblem(input: { startsOn: string; endsOn: string; reason: string }): string | null {
  if (!input.startsOn || !input.endsOn) return 'Isi tanggal mulai dan selesai.';
  if (input.endsOn < input.startsOn) return 'Tanggal selesai sebelum tanggal mulai.';
  if (!input.reason.trim()) return 'Tulis alasannya.';
  return null;
}

/** "Jam ke-1 (07.00–07.40)" for a lesson, "Sesi harian" for a daily session. */
export function sessionTimeLabel(period: { number: number; startsAt: string; endsAt: string } | null): string {
  return period ? `Jam ke-${period.number} (${startLabel(period.startsAt)}–${startLabel(period.endsAt)})` : 'Sesi harian';
}

/** Why a candidate is a good pick, in the order the list is sorted by. */
export function candidateNotes(c: { checkedIn: boolean; sameSubject: boolean; substitutionsThisMonth: number }): string {
  const notes = [c.checkedIn ? 'Sudah absen' : 'Belum absen', ...(c.sameSubject ? ['Mapel sama'] : []), c.substitutionsThisMonth === 0 ? 'Belum mengganti bulan ini' : `${c.substitutionsThisMonth}× mengganti bulan ini`];
  return notes.join(' · ');
}

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** "November 2026" for "2026-11". */
export function monthLabel(month: string): string {
  const [year, m] = month.split('-');
  return `${MONTHS[Number(m) - 1] ?? month} ${year}`;
}

/** The month before or after "YYYY-MM" (December rolls into January of the next year). */
export function shiftMonth(month: string, by: 1 | -1): string {
  const [year, m] = month.split('-').map(Number) as [number, number];
  const index = year * 12 + (m - 1) + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** "62,5%" (Indonesian decimal comma), or a dash when the month has no school days yet. */
export const rateLabel = (rate: number | null): string => (rate === null ? '–' : `${String(rate).replace('.', ',')}%`);

/** Days on approved izin in one number (sakit + izin + dinas). */
export const leaveDays = (leave: { sakit: number; izin: number; dinas: number }): number => leave.sakit + leave.izin + leave.dinas;

/** "Sakit 1 · Izin 2" for the kinds that happened; "–" when none did. */
export function leaveText(leave: { sakit: number; izin: number; dinas: number }): string {
  const parts = [leave.sakit && `Sakit ${leave.sakit}`, leave.izin && `Izin ${leave.izin}`, leave.dinas && `Dinas ${leave.dinas}`].filter(Boolean);
  return parts.length ? parts.join(' · ') : '–';
}

/** Teacher-days a report counts: every teacher for every school day so far. */
export const teacherDays = (report: { schoolDays: number; items: readonly unknown[] }): number => report.schoolDays * report.items.length;

/** The report's rate is a percent with one decimal (62.5); the bars and the shared `percent` take 0..1. */
export const rateShare = (rate: number | null): number | null => (rate === null ? null : rate / 100);

/** "6 Des 2026" for a school date, whatever the device's time zone. */
export function dayLabel(date: string): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}

/** Calendar days an izin covers, both ends counted (6 Des – 8 Des = 3). */
export function leaveSpanDays(startsOn: string, endsOn: string): number {
  return Math.round((Date.parse(`${endsOn}T00:00:00Z`) - Date.parse(`${startsOn}T00:00:00Z`)) / 86_400_000) + 1;
}

/** When an izin happens, against today on the school's calendar: "Hari ini", "Berlangsung", "Besok", "3 hari lagi", or null once over. */
export function leaveTiming(leave: { startsOn: string; endsOn: string }, today: string): string | null {
  if (leave.endsOn < today) return null;
  if (leave.startsOn <= today) return leave.startsOn === leave.endsOn ? 'Hari ini' : 'Sedang berlangsung';
  const ahead = leaveSpanDays(today, leave.startsOn) - 1;
  return ahead === 1 ? 'Besok' : `${ahead} hari lagi`;
}

/** The queue for a decider: the earliest start first (the most urgent), the one asked first on a tie. */
export function waitingFirst<T extends { startsOn: string; createdAt: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.startsOn.localeCompare(b.startsOn) || a.createdAt.localeCompare(b.createdAt));
}

/** A teacher's own izin: still to come or running (pending, or approved and not over) vs the rest; each newest-first except the active, soonest-first. */
export function splitMyLeaves<T extends { status: LeaveStatus; startsOn: string; endsOn: string }>(items: readonly T[], today: string): { active: T[]; history: T[] } {
  const active = items.filter((l) => mayCancelTeacherLeave(l, today)).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const history = items.filter((l) => !mayCancelTeacherLeave(l, today)).sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  return { active, history };
}

interface SubstitutionRow {
  status: 'needed' | 'assigned';
  session: { id: string; period: { number: number } | null; owner: { name: string } };
}

/** The day's sessions in lesson order (daily sessions first), the rombel's name on a tie. */
export function orderSubstitutions<T extends SubstitutionRow>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => (a.session.period?.number ?? 0) - (b.session.period?.number ?? 0) || a.session.owner.name.localeCompare(b.session.owner.name, 'id'));
}

export type SubstitutionView = 'semua' | 'belum' | 'sudah';

export function substitutionCounts(items: readonly Pick<SubstitutionRow, 'status'>[]): Record<SubstitutionView, number> {
  const belum = items.filter((i) => i.status === 'needed').length;
  return { semua: items.length, belum, sudah: items.length - belum };
}

/** Short facts about a candidate, each with the tone it is shown in; the same facts as candidateNotes. */
export function candidateFacts(c: { checkedIn: boolean; sameSubject: boolean; substitutionsThisMonth: number }): { label: string; tone: 'hadir' | 'papan' | 'neutral' | 'telat' }[] {
  return [
    c.checkedIn ? { label: 'Sudah absen', tone: 'hadir' } : { label: 'Belum absen', tone: 'telat' },
    ...(c.sameSubject ? [{ label: 'Mapel sama', tone: 'papan' as const }] : []),
    { label: c.substitutionsThisMonth === 0 ? 'Belum mengganti bulan ini' : `${c.substitutionsThisMonth}× mengganti bulan ini`, tone: 'neutral' },
  ];
}

/** Time at school between check-in and check-out (or now), "7 jam 20 menit"; under a minute is "kurang dari 1 menit". */
export function workedLabel(fromIso: string, toIso: string): string {
  const minutes = Math.max(0, Math.floor((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60_000));
  if (minutes === 0) return 'kurang dari 1 menit';
  if (minutes < 60) return `${minutes} menit`;
  const rest = minutes % 60;
  return rest === 0 ? `${Math.floor(minutes / 60)} jam` : `${Math.floor(minutes / 60)} jam ${rest} menit`;
}
