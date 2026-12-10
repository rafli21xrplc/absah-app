import type { CounselingNote } from '@absah/contracts';

export type FollowUpView = 'planned' | 'done' | 'all';
export const FOLLOW_UP_VIEWS: readonly FollowUpView[] = ['planned', 'done', 'all'];

/** A follow-up that was planned for a day before today and is still open. */
export const isOverdue = (n: Pick<CounselingNote, 'followUp' | 'followUpOn'>, today: string): boolean => n.followUp === 'planned' && n.followUpOn !== null && n.followUpOn < today;

/** Whole days from the planned day to today (0 when not overdue). */
export function overdueDays(n: Pick<CounselingNote, 'followUp' | 'followUpOn'>, today: string): number {
  if (!isOverdue(n, today) || !n.followUpOn) return 0;
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${n.followUpOn}T00:00:00Z`)) / 86_400_000);
}

/** Notes waiting for a follow-up, done ones, and all of them, for the switch. */
export function countFollowUps(notes: readonly Pick<CounselingNote, 'followUp'>[]): Record<FollowUpView, number> {
  return { planned: notes.filter((n) => n.followUp === 'planned').length, done: notes.filter((n) => n.followUp === 'done').length, all: notes.length };
}

/**
 * The notes of one view. Waiting follow-ups come by the day they are planned for (the overdue ones first, those without a
 * day last); the other views keep the API's order, newest first.
 */
export function viewNotes(notes: readonly CounselingNote[], view: FollowUpView): CounselingNote[] {
  if (view === 'all') return [...notes];
  const own = notes.filter((n) => n.followUp === view);
  if (view === 'done') return own;
  return own.sort((a, b) => (a.followUpOn ?? '9999-12-31').localeCompare(b.followUpOn ?? '9999-12-31') || b.date.localeCompare(a.date));
}

/** What a search matches: the student, the rombel and the words of the note. */
export function matchesNote(n: CounselingNote, needle: string): boolean {
  const q = needle.trim().toLocaleLowerCase('id');
  return !q || `${n.student.name} ${n.student.className} ${n.note}`.toLocaleLowerCase('id').includes(q);
}
