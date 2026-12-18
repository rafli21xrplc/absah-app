import type { ScheduleSlot } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { commonTime, periodIssues, subjectLoad, usualTeacher } from './schedule-view';

const slot = (period: number, subject: string, teacher: string | null): ScheduleSlot => ({
  id: `s${period}`,
  ownerType: 'class',
  ownerId: 'c',
  ownerName: 'VII A',
  day: 1,
  period,
  subject: { id: subject, name: subject },
  teacher: teacher ? { id: teacher, name: teacher } : null,
});

describe('schedule view', () => {
  it('takes the time most days share', () => {
    const usual = { number: 1, startsAt: '07:00', endsAt: '07:45' };
    expect(commonTime([{ number: 1, startsAt: '07:30', endsAt: '08:15' }, usual, usual])).toEqual(usual);
    expect(commonTime([])).toBeUndefined();
  });

  it('counts jam per mapel, busiest first, naming each teacher once', () => {
    const slots = [slot(1, 'IPA', 'Bu Ani'), slot(2, 'MTK', null), slot(3, 'MTK', 'Pak Budi'), slot(4, 'MTK', 'Pak Budi')];
    expect(subjectLoad(slots)).toEqual([
      { id: 'MTK', name: 'MTK', hours: 3, teachers: ['Pak Budi'] },
      { id: 'IPA', name: 'IPA', hours: 1, teachers: ['Bu Ani'] },
    ]);
    expect(usualTeacher(slots, 'MTK')).toBe('Pak Budi');
    expect(usualTeacher(slots, 'PJOK')).toBeUndefined();
  });

  it('says which jam end before they start or overlap the one above', () => {
    expect(
      periodIssues([
        { number: 1, startsAt: '07:00', endsAt: '07:45' },
        { number: 2, startsAt: '07:30', endsAt: '08:15' },
        { number: 3, startsAt: '09:00', endsAt: '09:00' },
      ]),
    ).toEqual([null, 'Bertumpuk dengan jam 1.', 'Jam selesai harus setelah jam mulai.']);
  });
});
