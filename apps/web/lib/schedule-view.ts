import type { ScheduleSlot } from '@absah/contracts';

/** Pure helpers of the Jadwal page: what the grid and the jam editor derive from the API's answers. */

export interface PeriodTime {
  number: number;
  startsAt: string;
  endsAt: string;
}

/** The start and end most days share for one jam; the first one wins a tie. */
export function commonTime(periods: PeriodTime[]): PeriodTime | undefined {
  const count = new Map<string, { n: number; p: PeriodTime }>();
  for (const p of periods) {
    const key = `${p.startsAt}-${p.endsAt}`;
    count.set(key, { n: (count.get(key)?.n ?? 0) + 1, p: count.get(key)?.p ?? p });
  }
  return [...count.values()].sort((a, b) => b.n - a.n)[0]?.p;
}

export interface SubjectLoad {
  id: string;
  name: string;
  hours: number;
  teachers: string[];
}

/** Jam per week of every mapel in one rombel's slots, busiest first. */
export function subjectLoad(slots: ScheduleSlot[]): SubjectLoad[] {
  const bySubject = new Map<string, SubjectLoad>();
  for (const s of slots) {
    const row = bySubject.get(s.subject.id) ?? { id: s.subject.id, name: s.subject.name, hours: 0, teachers: [] };
    row.hours += 1;
    if (s.teacher && !row.teachers.includes(s.teacher.name)) row.teachers.push(s.teacher.name);
    bySubject.set(s.subject.id, row);
  }
  return [...bySubject.values()].sort((a, b) => b.hours - a.hours || a.name.localeCompare(b.name, 'id'));
}

/** Who already teaches this mapel in these slots: the likely teacher of its next lesson. */
export function usualTeacher(slots: ScheduleSlot[], subjectId: string): string | undefined {
  return slots.find((s) => s.subject.id === subjectId && s.teacher)?.teacher?.id;
}

/** What is wrong with each row of one day, by index. The API stays the judge; this only says it before saving. */
export function periodIssues(rows: PeriodTime[]): (string | null)[] {
  return rows.map((r, i) => {
    if (r.endsAt <= r.startsAt) return 'Jam selesai harus setelah jam mulai.';
    const previous = rows[i - 1];
    return previous && r.startsAt < previous.endsAt ? `Bertumpuk dengan jam ${previous.number}.` : null;
  });
}

export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
