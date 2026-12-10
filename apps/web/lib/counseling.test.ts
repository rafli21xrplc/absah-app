import type { CounselingNote } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { countFollowUps, isOverdue, matchesNote, overdueDays, viewNotes } from './counseling';

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
function note(n: number, patch: Partial<CounselingNote> = {}): CounselingNote {
  return {
    id: ID(n),
    student: { enrollmentId: ID(900 + n), name: `Siswa ${n}`, className: 'XII TSM 1' },
    date: `2026-11-${String(10 + n).padStart(2, '0')}`,
    note: 'Konsultasi pilihan karier',
    followUp: 'none',
    followUpOn: null,
    followedUpAt: null,
    recordedBy: null,
    ...patch,
  };
}

describe('follow-up helpers', () => {
  const notes = [
    note(1, { followUp: 'planned', followUpOn: '2026-12-10' }),
    note(2, { followUp: 'planned', followUpOn: '2026-12-01' }),
    note(3, { followUp: 'planned', followUpOn: null }),
    note(4, { followUp: 'done', followedUpAt: '2026-12-02T03:00:00.000Z' }),
    note(5),
  ];

  it('counts the three views', () => {
    expect(countFollowUps(notes)).toEqual({ planned: 3, done: 1, all: 5 });
  });

  it('orders waiting follow-ups by their day, overdue first, undated last', () => {
    expect(viewNotes(notes, 'planned').map((n) => n.id)).toEqual([ID(2), ID(1), ID(3)]);
  });

  it('keeps the API order for done and all', () => {
    expect(viewNotes(notes, 'done').map((n) => n.id)).toEqual([ID(4)]);
    expect(viewNotes(notes, 'all')).toHaveLength(5);
  });

  it('says what is overdue and by how many days', () => {
    expect(isOverdue(notes[1]!, '2026-12-06')).toBe(true);
    expect(isOverdue(notes[0]!, '2026-12-06')).toBe(false);
    expect(isOverdue(notes[2]!, '2026-12-06')).toBe(false);
    expect(isOverdue(notes[3]!, '2026-12-06')).toBe(false);
    expect(overdueDays(notes[1]!, '2026-12-06')).toBe(5);
    expect(overdueDays(notes[0]!, '2026-12-06')).toBe(0);
  });

  it('matches student, class and note, ignoring case', () => {
    expect(matchesNote(notes[0]!, 'siswa 1')).toBe(true);
    expect(matchesNote(notes[0]!, 'TSM')).toBe(true);
    expect(matchesNote(notes[0]!, 'karier')).toBe(true);
    expect(matchesNote(notes[0]!, 'zzz')).toBe(false);
    expect(matchesNote(notes[0]!, ' ')).toBe(true);
  });
});
