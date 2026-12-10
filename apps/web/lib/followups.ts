import type { FollowupStatus, FollowupTask } from '@absah/contracts';

export interface TaskGroup {
  student: FollowupTask['student'];
  /** Heaviest tier first. */
  tasks: FollowupTask[];
  /** The student's pelanggaran points (the biggest the tasks recorded). */
  points: number;
}

/**
 * One group per student for the tasks in `status`. A student who crossed several tiers has several tasks, and the wali kelas
 * handles them in one conversation, so they sit together. Open: the heaviest case first. Done: the latest closed first.
 */
export function groupTasks(tasks: readonly FollowupTask[], status: FollowupStatus): TaskGroup[] {
  const byStudent = new Map<string, TaskGroup>();
  for (const t of tasks) {
    if (t.status !== status) continue;
    const group = byStudent.get(t.student.enrollmentId);
    if (group) {
      group.tasks.push(t);
      group.points = Math.max(group.points, t.totalPoints);
    } else byStudent.set(t.student.enrollmentId, { student: t.student, tasks: [t], points: t.totalPoints });
  }
  const groups = [...byStudent.values()];
  for (const g of groups) g.tasks.sort((a, b) => b.minPoints - a.minPoints || b.createdAt.localeCompare(a.createdAt));
  const closedAt = (g: TaskGroup) => g.tasks.reduce((latest, t) => (t.completedAt && t.completedAt > latest ? t.completedAt : latest), '');
  return groups.sort((a, b) => (status === 'open' ? b.points - a.points : closedAt(b).localeCompare(closedAt(a))) || a.student.name.localeCompare(b.student.name, 'id'));
}

/** Tasks and students in `status`, for the switch and the count line. */
export function countTasks(tasks: readonly FollowupTask[], status: FollowupStatus): { tasks: number; students: number } {
  const own = tasks.filter((t) => t.status === status);
  return { tasks: own.length, students: new Set(own.map((t) => t.student.enrollmentId)).size };
}

/** What a search matches: the student, the rombel, the tier and what it asks. */
export const matchesTask = (g: TaskGroup, needle: string): boolean => {
  const q = needle.trim().toLocaleLowerCase('id');
  if (!q) return true;
  return [g.student.name, g.student.className, ...g.tasks.flatMap((t) => [t.label, t.action])].join(' ').toLocaleLowerCase('id').includes(q);
};
