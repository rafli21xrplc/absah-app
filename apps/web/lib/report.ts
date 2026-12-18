import { CLASS_STREAMS, type ClassStream, type ReportSemesterList, type Role } from '@absah/contracts';

/** Mirror absah-api report policies (the API enforces them). Teachers see only a rombel they are wali of. */
export const RECAP_MANAGERS: Role[] = ['admin', 'operator', 'kepsek', 'wakasek'];
export const RECAP_READERS: Role[] = [...RECAP_MANAGERS, 'wali_kelas', 'guru'];
export const COMPLIANCE_READERS: Role[] = ['admin', 'kepsek', 'wakasek'];

export interface Period {
  from: string;
  to: string;
  /** Set when the period is a semester: exports need one. */
  semesterId: string | null;
}

type Semester = ReportSemesterList['items'][number];

/**
 * The period in the URL (?semester= or ?from=&to=), else the semester that contains today, else today.
 * A semester id the school does not have falls back the same way.
 */
export function periodFrom(params: URLSearchParams, semesters: readonly Semester[], today: string): Period {
  const semester = semesters.find((s) => s.id === params.get('semester'));
  if (semester) return { from: semester.startsOn, to: semester.endsOn, semesterId: semester.id };
  const from = params.get('from');
  const to = params.get('to');
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (from && to && iso.test(from) && iso.test(to) && from <= to) return { from, to, semesterId: null };
  const current = semesters.find((s) => s.startsOn <= today && today <= s.endsOn);
  if (current) return { from: current.startsOn, to: current.endsOn, semesterId: current.id };
  return { from: today, to: today, semesterId: null };
}

/** Query string for links that keep the chosen period. */
export function periodQuery(period: Period): string {
  return period.semesterId ? `semester=${period.semesterId}` : `from=${period.from}&to=${period.to}`;
}

export function semesterLabel(s: Pick<Semester, 'number' | 'academicYear'>): string {
  return `Semester ${s.number === 1 ? 'ganjil' : 'genap'} ${s.academicYear}`;
}

/** 0.9123 -> "91,2%"; null -> "–". */
export function percent(rate: number | null): string {
  if (rate === null) return '–';
  return `${(Math.round(rate * 1000) / 10).toLocaleString('id-ID')}%`;
}

export const STREAM_LABELS: Record<ClassStream, string> = { ipa: 'IPA', ips: 'IPS', bahasa: 'Bahasa', keagamaan: 'Keagamaan' };

/** Jurusan present among the rombel, in catalog order (AKD-11); empty for schools without jurusan. */
export function streamsOf(items: readonly { stream: ClassStream | null }[]): ClassStream[] {
  return CLASS_STREAMS.filter((s) => items.some((i) => i.stream === s));
}

type Counts = Record<'H' | 'T' | 'S' | 'I' | 'A', number>;

/** The rows on screen added up, the same way the API totals one rombel: (H + T) / days, null without any day. */
export function sumRecap(items: readonly { counts: Counts; days: number }[]): { counts: Counts; days: number; presentRate: number | null } {
  const counts: Counts = { H: 0, T: 0, S: 0, I: 0, A: 0 };
  let days = 0;
  for (const item of items) {
    for (const key of Object.keys(counts) as (keyof Counts)[]) counts[key] += item.counts[key];
    days += item.days;
  }
  return { counts, days, presentRate: days === 0 ? null : (counts.H + counts.T) / days };
}

export interface Sort {
  key: string;
  desc: boolean;
}

/** "alpa" / "-alpa" in the address bar; null keeps the order the API sent. */
export function parseSort(value: string | null): Sort | null {
  if (!value) return null;
  return value.startsWith('-') ? { key: value.slice(1), desc: true } : { key: value, desc: false };
}

/** The next click on a column: numbers start with the largest, names with A, a second click turns it, a third clears it. */
export function nextSort(current: Sort | null, key: string, textual: boolean): string | null {
  if (current?.key !== key) return textual ? key : `-${key}`;
  if (current.desc === !textual) return textual ? `-${key}` : key;
  return null;
}

/** Sorted copy; rows without a value (no recorded day) stay at the bottom either way. */
export function sortRows<T>(rows: readonly T[], sort: Sort | null, value: Record<string, (row: T) => string | number | null>): T[] {
  const read = sort ? value[sort.key] : undefined;
  if (!sort || !read) return [...rows];
  return [...rows].sort((a, b) => {
    const x = read(a);
    const y = read(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    const order = typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y), 'id', { numeric: true }) : x - y;
    return sort.desc ? -order : order;
  });
}

const DAY = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** "13 Jul 2026 – 18 Des 2026", or one date. School dates, so no time zone shifts them. */
export function periodText(period: Pick<Period, 'from' | 'to'>): string {
  const day = (iso: string) => DAY.format(new Date(`${iso}T00:00:00Z`));
  return period.from === period.to ? day(period.from) : `${day(period.from)} – ${day(period.to)}`;
}
