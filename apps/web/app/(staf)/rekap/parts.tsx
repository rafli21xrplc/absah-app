'use client';

import { StackBar, StatCard, Th, cx } from '@absah/ui';
import { ArrowDown, ArrowUp, ArrowUpDown, CircleCheck, CircleX, Clock, FileText, Thermometer, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { nextSort, percent, type Sort } from '@/lib/report';

/** A column heading that sorts: the arrow and aria-sort say which way, never colour alone. */
export function SortTh({
  id,
  sort,
  onSort,
  textual = false,
  className,
  children,
}: {
  id: string;
  sort: Sort | null;
  onSort: (next: string | null) => void;
  textual?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const active = sort?.key === id;
  const Icon = !active ? ArrowUpDown : sort.desc ? ArrowDown : ArrowUp;
  return (
    <Th aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'} className={className}>
      <button
        type="button"
        onClick={() => onSort(nextSort(sort, id, textual))}
        className={cx('inline-flex min-h-8 cursor-pointer items-center gap-1 whitespace-nowrap border-0 bg-transparent p-0 font-[inherit] text-small font-semibold hover:text-tinta', active ? 'text-papan' : 'text-tinta-muted')}
      >
        {children}
        <Icon aria-hidden strokeWidth={2} className={cx('size-3', !active && 'opacity-50')} />
      </button>
    </Th>
  );
}

/** A share with a thin bar under it, so rows can be compared at a glance. The number is the information; the bar is decoration. */
export function Rate({ value, inline = false }: { value: number | null; inline?: boolean }) {
  // inline: the number and the bar side by side, one line, so a dense row stays 36 px (UIX-01 K1).
  if (inline) {
    return (
      <span className="flex items-center gap-2">
        <span className="w-14 font-bold tabular-nums">{percent(value)}</span>
        <span aria-hidden className="block h-1 w-16 overflow-hidden rounded-full bg-track">
          {value !== null && <span className="block h-full rounded-full bg-papan" style={{ width: `${value * 100}%` }} />}
        </span>
      </span>
    );
  }
  return (
    <span className="flex w-24 flex-col gap-1">
      <span className="font-bold tabular-nums">{percent(value)}</span>
      <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-track">
        {value !== null && <span className="block h-full rounded-full bg-papan" style={{ width: `${value * 100}%` }} />}
      </span>
    </span>
  );
}

/** A count that is quiet when nothing happened. */
export function Count({ value, tone }: { value: number; tone?: 'alpa' }) {
  return <span className={cx('tabular-nums', value === 0 ? 'text-tinta-muted' : tone === 'alpa' ? 'font-bold text-alpa' : undefined)}>{value}</span>;
}

export interface Figure {
  label: string;
  value: ReactNode;
  note?: string;
  tone?: 'papan' | 'telat' | 'izin' | 'sakit' | 'alpa';
}

/** The icon of a tone: a figure that is not "hadir" always has its own symbol next to its word (never colour alone). */
const TONE_ICON: Record<NonNullable<Figure['tone']>, LucideIcon> = { papan: CircleCheck, telat: Clock, izin: FileText, sakit: Thermometer, alpa: CircleX };

/** The numbers of a page as a row of StatCards (UIX-01 K3: one KPI component, at most five in a row). */
export function Figures({ label, figures }: { label: string; figures: Figure[] }) {
  return (
    <div role="group" aria-label={label} className={cx('grid grid-cols-2 gap-4 lg:gap-6', figures.length === 4 ? 'xl:grid-cols-4' : 'md:grid-cols-3 xl:grid-cols-5')}>
      {figures.map((f, i) => (
        <StatCard
          key={f.label}
          title={f.label}
          tone={f.tone ?? 'netral'}
          {...(f.tone ? { icon: TONE_ICON[f.tone] } : {})}
          value={f.value}
          {...(f.note ? { note: f.note } : {})}
          className={cx(i === 0 && figures.length % 2 === 1 && 'col-span-2 md:col-span-1')}
        />
      ))}
    </div>
  );
}

const number = (n: number) => n.toLocaleString('id-ID');

interface Total {
  counts: Record<'H' | 'T' | 'S' | 'I' | 'A', number>;
  days: number;
  presentRate: number | null;
}

/** The five figures of a total: the share present, then each other status, each against all recorded student-days. */
export function summaryFigures({ counts, days, presentRate }: Total) {
  const of = days === 0 ? 'belum ada hari tercatat' : `dari ${number(days)} hari-siswa`;
  return [
    { label: 'Kehadiran', value: percent(presentRate), note: days === 0 ? of : `${number(counts.H + counts.T)} dari ${number(days)}`, tone: 'papan' as const, segment: 'hadir' as const },
    { label: 'Terlambat', value: number(counts.T), note: of, tone: 'telat' as const, segment: 'telat' as const },
    { label: 'Sakit', value: number(counts.S), note: of, tone: 'sakit' as const, segment: 'sakit' as const },
    { label: 'Izin', value: number(counts.I), note: of, tone: 'izin' as const, segment: 'izin' as const },
    { label: 'Alpa', value: number(counts.A), note: of, tone: 'alpa' as const, segment: 'alpa' as const },
  ];
}

/** The same figures as one bar. Nothing to draw when no day is recorded. */
export function CompositionBar({ counts }: { counts: Total['counts'] }) {
  return (
    <StackBar
      label="Komposisi kehadiran"
      parts={[
        { label: 'Tepat waktu', value: counts.H, tone: 'hadir' },
        { label: 'Terlambat', value: counts.T, tone: 'telat' },
        { label: 'Sakit', value: counts.S, tone: 'sakit' },
        { label: 'Izin', value: counts.I, tone: 'izin' },
        { label: 'Alpa', value: counts.A, tone: 'alpa' },
      ]}
    />
  );
}

/** Attendance of the rows on screen, as cards (the rombel and teacher pages). */
export function AttendanceSummary({ total }: { total: Total }) {
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <Figures label="Ringkasan kehadiran" figures={summaryFigures(total)} />
      {total.days > 0 && <CompositionBar counts={total.counts} />}
    </div>
  );
}

/** A search box of a fixed width in a toolbar (the field itself fills its parent). */
export function ToolbarSearch({ children }: { children: ReactNode }) {
  return <div className="w-64 max-w-full">{children}</div>;
}
