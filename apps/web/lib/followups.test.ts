import type { FollowupTask } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { countTasks, groupTasks, matchesTask } from './followups';

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
function task(n: number, student: number, name: string, minPoints: number, patch: Partial<FollowupTask> = {}): FollowupTask {
  return {
    id: ID(n),
    student: { enrollmentId: ID(900 + student), name, className: 'XII TSM 1' },
    label: `Tingkat ${minPoints}`,
    action: 'Panggil orang tua',
    minPoints,
    totalPoints: minPoints + 10,
    status: 'open',
    createdAt: `2026-11-${String(10 + n).padStart(2, '0')}T02:00:00.000Z`,
    completedAt: null,
    completedBy: null,
    note: null,
    ...patch,
  };
}

describe('groupTasks', () => {
  const tasks = [task(1, 1, 'Rizky', 25), task(2, 1, 'Rizky', 50), task(3, 2, 'Putra', 100), task(4, 3, 'Adi', 25), task(5, 4, 'Dewi', 25, { status: 'done', completedAt: '2026-11-20T02:00:00.000Z' }), task(6, 5, 'Eko', 25, { status: 'done', completedAt: '2026-11-22T02:00:00.000Z' })];

  it('puts a student with several tiers in one group, heaviest tier first', () => {
    const rizky = groupTasks(tasks, 'open').find((g) => g.student.name === 'Rizky');
    expect(rizky?.tasks.map((t) => t.minPoints)).toEqual([50, 25]);
    expect(rizky?.points).toBe(60);
  });

  it('lists the heaviest case first, then by name', () => {
    expect(groupTasks(tasks, 'open').map((g) => g.student.name)).toEqual(['Putra', 'Rizky', 'Adi']);
  });

  it('lists the latest closed first in the done view and ignores the other status', () => {
    expect(groupTasks(tasks, 'done').map((g) => g.student.name)).toEqual(['Eko', 'Dewi']);
  });
});

describe('countTasks', () => {
  it('counts tasks and distinct students', () => {
    const tasks = [task(1, 1, 'Rizky', 25), task(2, 1, 'Rizky', 50), task(3, 2, 'Putra', 100), task(4, 3, 'Dewi', 25, { status: 'done' })];
    expect(countTasks(tasks, 'open')).toEqual({ tasks: 3, students: 2 });
    expect(countTasks(tasks, 'done')).toEqual({ tasks: 1, students: 1 });
  });
});

describe('matchesTask', () => {
  const [group] = groupTasks([task(1, 1, 'Rizky Permata', 25)], 'open');
  it('matches name, class, tier and action, ignoring case', () => {
    expect(matchesTask(group!, 'rizky')).toBe(true);
    expect(matchesTask(group!, 'tsm')).toBe(true);
    expect(matchesTask(group!, 'tingkat 25')).toBe(true);
    expect(matchesTask(group!, 'PANGGIL')).toBe(true);
    expect(matchesTask(group!, 'zzz')).toBe(false);
    expect(matchesTask(group!, '  ')).toBe(true);
  });
});
