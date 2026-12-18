import { KAIH_HABITS, type HabitCode, type HabitDay, type Role } from '@absah/contracts';

/** 7 Kebiasaan Anak Indonesia Hebat, in the order of the ministry's poster. */
export const HABIT_LABELS: Record<HabitCode, string> = {
  bangun_pagi: 'Bangun pagi',
  beribadah: 'Beribadah',
  berolahraga: 'Berolahraga',
  makan_sehat: 'Makan sehat dan bergizi',
  gemar_belajar: 'Gemar belajar',
  bermasyarakat: 'Bermasyarakat',
  tidur_cepat: 'Tidur cepat',
};
export const HABITS = KAIH_HABITS;
/** Column headings where seven habits must fit side by side. */
export const HABIT_SHORT: Record<HabitCode, string> = {
  bangun_pagi: 'Bangun',
  beribadah: 'Ibadah',
  berolahraga: 'Olahraga',
  makan_sehat: 'Makan',
  gemar_belajar: 'Belajar',
  bermasyarakat: 'Masyarakat',
  tidur_cepat: 'Tidur',
};

/** Who opens the weekly summary (the API narrows a guru to the rombel they are wali kelas of). */
export const HABIT_SUMMARY_READERS: Role[] = ['admin', 'operator', 'kepsek', 'wakasek', 'wali_kelas', 'guru'];

/** Ticks of one day as sent by PUT /habits: every habit, unticked = false. */
export const habitsBody = (ticked: ReadonlySet<HabitCode>) => Object.fromEntries(HABITS.map((h) => [h, ticked.has(h)])) as Record<HabitCode, boolean>;

/** Habits ticked on a day (null and false both mean not done). */
export const tickedOf = (day: Pick<HabitDay, 'habits'>) => new Set(HABITS.filter((h) => day.habits[h] === true));

/** The Monday of the week of an ISO date (weeks run Monday to Sunday, like the API). */
export function mondayOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "Sen, 16 Nov" for a day row. */
export const shortDay = (date: string) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

type WeekRow = { daysFilled: number; counts: Record<HabitCode, number> };

/** One line per habit: ticks out of the days that were filled (an unfilled day is not a "no"), most done first. */
export function habitShares(students: readonly WeekRow[]): { habit: HabitCode; ticks: number; share: number | null }[] {
  const filled = students.reduce((s, r) => s + r.daysFilled, 0);
  return HABITS.map((habit) => {
    const ticks = students.reduce((s, r) => s + r.counts[habit], 0);
    return { habit, ticks, share: filled === 0 ? null : ticks / filled };
  }).sort((a, b) => (b.share ?? -1) - (a.share ?? -1));
}

export type HabitView = 'semua' | 'belum' | 'jarang';
export const HABIT_VIEWS: HabitView[] = ['semua', 'belum', 'jarang'];
/** "jarang": filled on fewer than 4 of 7 days but at least one. */
export const inHabitView = (row: { daysFilled: number }, view: HabitView) => (view === 'belum' ? row.daysFilled === 0 : view === 'jarang' ? row.daysFilled > 0 && row.daysFilled < 4 : true);
export const habitViewCounts = (rows: readonly { daysFilled: number }[]): Record<HabitView, number> => ({
  semua: rows.length,
  belum: rows.filter((r) => inHabitView(r, 'belum')).length,
  jarang: rows.filter((r) => inHabitView(r, 'jarang')).length,
});
