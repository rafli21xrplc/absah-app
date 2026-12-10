import { describe, expect, it } from 'vitest';
import { dateFrom, dayFlags, lessonLabel, lessonNote, lessonSummary, longDate, shiftDate } from './student-hours';

type Status = 'H' | 'T' | 'S' | 'I' | 'A' | null;
const student = (name: string, ...statuses: [string, Status][]) => ({
  enrollmentId: name,
  studentId: name,
  name,
  daily: null,
  sessions: statuses.map(([sessionId, status]) => ({ sessionId, status })),
});

describe('lessonLabel', () => {
  it('names the period, the subject, and a learning group', () => {
    const owner = { type: 'group' as const, id: 'g', name: 'Fisika A' };
    expect(lessonLabel({ period: { number: 1, startsAt: '07:00', endsAt: '07:45' }, subject: { id: 's', name: 'Fisika' }, owner })).toBe('Jam 1 · Fisika · Fisika A');
    expect(lessonLabel({ period: null, subject: null, owner: { type: 'class', id: 'c', name: 'VII A' } })).toBe('Harian');
  });
});

describe('lessonSummary', () => {
  const students = [student('a', ['x', 'H']), student('b', ['x', 'A']), student('c', ['x', null]), student('d', ['y', 'S'])];

  it('counts only the students who have the lesson', () => {
    expect(lessonSummary(students, 'x')).toEqual({ members: 3, recorded: 2, counts: { H: 1, T: 0, S: 0, I: 0, A: 1 } });
  });

  it('says what went wrong, that all came, or that nobody filled it', () => {
    expect(lessonNote(lessonSummary(students, 'x'), 'locked')).toBe('1 alpa');
    expect(lessonNote(lessonSummary([student('a', ['x', 'H'])], 'x'), 'submitted')).toBe('Semua hadir');
    expect(lessonNote(lessonSummary([student('a', ['x', null])], 'x'), 'open')).toBe('Belum diisi');
    expect(lessonNote(lessonSummary([student('a', ['x', null])], 'x'), 'missed')).toBe('Tidak diisi');
  });
});

describe('dayFlags', () => {
  it('tells alpa for part of the day from alpa all day', () => {
    expect(dayFlags(student('a', ['x', 'H'], ['y', 'A']))).toMatchObject({ partlyAlpa: true, fullyAlpa: false, alpa: true, present: false });
    expect(dayFlags(student('b', ['x', 'A'], ['y', 'A'], ['z', null]))).toMatchObject({ partlyAlpa: false, fullyAlpa: true });
    expect(dayFlags(student('c', ['x', 'T'], ['y', 'H']))).toMatchObject({ present: true, late: true, alpa: false });
    expect(dayFlags(student('d', ['x', 'S'], ['y', 'A']))).toMatchObject({ partlyAlpa: false, fullyAlpa: false, leave: true });
  });

  it('claims nothing while nothing is recorded', () => {
    expect(Object.values(dayFlags(student('a', ['x', null])))).not.toContain(true);
  });
});

describe('dates', () => {
  it('moves across months and years', () => {
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('takes a real date up to today from the address', () => {
    expect(dateFrom('2026-11-26', '2026-12-05')).toBe('2026-11-26');
    for (const bad of [null, 'kemarin', '2026-02-30', '2026-13-01', '2026-12-06']) expect(dateFrom(bad, '2026-12-05')).toBe('2026-12-05');
  });

  it('writes the date in words', () => {
    expect(longDate('2026-11-26')).toBe('Kamis, 26 November 2026');
  });
});
