import { describe, expect, it } from 'vitest';
import { addDays, habitShares, habitsBody, habitViewCounts, HABIT_LABELS, HABITS, inHabitView, mondayOf, tickedOf } from './habits';

describe('habits', () => {
  it('labels all seven habits', () => {
    expect(HABITS).toHaveLength(7);
    for (const h of HABITS) expect(HABIT_LABELS[h]).toBeTruthy();
  });

  it('sends every habit, unticked as false, and reads ticks back', () => {
    const body = habitsBody(new Set(['bangun_pagi', 'tidur_cepat']));
    expect(Object.keys(body)).toHaveLength(7);
    expect(body).toMatchObject({ bangun_pagi: true, tidur_cepat: true, beribadah: false });
    const habits = { ...body, beribadah: null };
    expect([...tickedOf({ habits })]).toEqual(['bangun_pagi', 'tidur_cepat']);
  });

  it('finds the Monday of a week and moves by days', () => {
    expect(mondayOf('2026-11-18')).toBe('2026-11-16'); // Wednesday
    expect(mondayOf('2026-11-22')).toBe('2026-11-16'); // Sunday
    expect(mondayOf('2026-11-16')).toBe('2026-11-16');
    expect(addDays('2026-11-16', -7)).toBe('2026-11-09');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('weekly summary', () => {
  const counts = (n: number) => Object.fromEntries(HABITS.map((h) => [h, n])) as Record<(typeof HABITS)[number], number>;
  const rows = [
    { daysFilled: 0, counts: counts(0) },
    { daysFilled: 2, counts: { ...counts(1), beribadah: 2 } },
    { daysFilled: 6, counts: { ...counts(3), beribadah: 6 } },
  ];
  it('shares are ticks over filled days, most done first', () => {
    const shares = habitShares(rows);
    expect(shares[0]).toEqual({ habit: 'beribadah', ticks: 8, share: 1 });
    expect(shares[1]?.share).toBe(0.5);
    expect(habitShares([{ daysFilled: 0, counts: counts(0) }])[0]?.share).toBeNull();
  });
  it('splits who has not filled and who filled rarely', () => {
    expect(habitViewCounts(rows)).toEqual({ semua: 3, belum: 1, jarang: 1 });
    expect(inHabitView(rows[2]!, 'jarang')).toBe(false);
  });
});
