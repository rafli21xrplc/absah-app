import type { AttendanceStatus, ClassStudentHours } from '@absah/contracts';

type Lesson = ClassStudentHours['sessions'][number];
type Student = ClassStudentHours['students'][number];

/** "Jam 3 · Fisika · Kelompok Fisika A" (the group's name only when it is not the rombel's own lesson). */
export function lessonLabel(s: Pick<Lesson, 'period' | 'subject' | 'owner'>): string {
  const parts = [s.period ? `Jam ${s.period.number}` : 'Harian', s.subject?.name];
  if (s.owner.type === 'group') parts.push(s.owner.name);
  return parts.filter(Boolean).join(' · ');
}

export interface LessonSummary {
  /** Students who have this lesson. */
  members: number;
  /** Members with a recorded status. */
  recorded: number;
  counts: Record<AttendanceStatus, number>;
}

export function lessonSummary(students: readonly Student[], sessionId: string): LessonSummary {
  const summary: LessonSummary = { members: 0, recorded: 0, counts: { H: 0, T: 0, S: 0, I: 0, A: 0 } };
  for (const student of students) {
    const mine = student.sessions.find((x) => x.sessionId === sessionId);
    if (!mine) continue;
    summary.members += 1;
    if (!mine.status) continue;
    summary.recorded += 1;
    summary.counts[mine.status] += 1;
  }
  return summary;
}

/** The line under a lesson's heading: what went wrong, else that all is well, else that nobody filled it. */
export function lessonNote(summary: LessonSummary, status: Lesson['status']): string {
  if (summary.recorded === 0) return status === 'open' ? 'Belum diisi' : 'Tidak diisi';
  const { A, S, I, T } = summary.counts;
  const parts = [A && `${A} alpa`, S && `${S} sakit`, I && `${I} izin`, T && `${T} telat`].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Semua hadir';
}

export interface DayFlags {
  /** Present (H or T) in every recorded lesson, with at least one recorded. */
  present: boolean;
  /** Alpa in some lessons but present in others: the pattern a wali kelas looks for. */
  partlyAlpa: boolean;
  /** Alpa in every recorded lesson. */
  fullyAlpa: boolean;
  alpa: boolean;
  leave: boolean;
  late: boolean;
}

export function dayFlags(student: Pick<Student, 'sessions'>): DayFlags {
  const statuses = student.sessions.flatMap((s) => (s.status ? [s.status] : []));
  const here = statuses.some((s) => s === 'H' || s === 'T');
  const alpa = statuses.includes('A');
  return {
    present: statuses.length > 0 && statuses.every((s) => s === 'H' || s === 'T'),
    partlyAlpa: alpa && here,
    fullyAlpa: statuses.length > 0 && statuses.every((s) => s === 'A'),
    alpa,
    leave: statuses.includes('S') || statuses.includes('I'),
    late: statuses.includes('T'),
  };
}

/** A school date moved by whole days. School dates carry no time zone, so UTC arithmetic is exact. */
export function shiftDate(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The date in the address (?tanggal=) when it is a real date not after today, else today. */
export function dateFrom(value: string | null, today: string): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) return today;
  return shiftDate(value, 0) === value && value <= today ? value : today;
}

const LONG = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "Kamis, 26 November 2026". */
export function longDate(iso: string): string {
  return LONG.format(new Date(`${iso}T00:00:00Z`));
}
