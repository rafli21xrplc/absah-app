'use client';

import { Card, StackBar, Th, cx } from '@absah/ui';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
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
export function Rate({ value }: { value: number | null }) {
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

const TONE = { papan: 'text-papan', telat: 'text-telat', izin: 'text-izin', sakit: 'text-sakit', alpa: 'text-alpa' };

export function Figures({ label, figures }: { label: string; figures: Figure[] }) {
  return (
    <div role="group" aria-label={label} className={cx('grid grid-cols-2 gap-3', figures.length === 4 ? 'xl:grid-cols-4' : 'md:grid-cols-3 xl:grid-cols-5')}>
      {figures.map((f, i) => (
        <Card key={f.label} className={cx('flex flex-col gap-1', i === 0 && figures.length % 2 === 1 && 'col-span-2 md:col-span-1')}>
          <span className="text-small font-semibold text-tinta-muted">{f.label}</span>
          <strong className={cx('text-h1 tabular-nums', f.tone ? TONE[f.tone] : undefined)}>{f.value}</strong>
          {f.note && <span className="text-mini text-tinta-muted">{f.note}</span>}
        </Card>
      ))}
    </div>
  );
}

const number = (n: number) => n.toLocaleString('id-ID');

/** Attendance of the rows on screen: the share present, then each other status, each against all recorded student-days. */
export function AttendanceSummary({ total }: { total: { counts: Record<'H' | 'T' | 'S' | 'I' | 'A', number>; days: number; presentRate: number | null } }) {
  const { counts, days } = total;
  const of = days === 0 ? 'belum ada hari tercatat' : `dari ${number(days)} hari-siswa`;
  return (
    <div className="flex flex-col gap-3">
      <Figures
        label="Ringkasan kehadiran"
        figures={[
          { label: 'Kehadiran', value: percent(total.presentRate), note: days === 0 ? of : `${number(counts.H + counts.T)} ${of}`, tone: 'papan' },
          { label: 'Terlambat', value: number(counts.T), note: of, tone: 'telat' },
          { label: 'Sakit', value: number(counts.S), note: of, tone: 'sakit' },
          { label: 'Izin', value: number(counts.I), note: of, tone: 'izin' },
          { label: 'Alpa', value: number(counts.A), note: of, tone: 'alpa' },
        ]}
      />
      {days > 0 && (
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
      )}
    </div>
  );
}

/** A search box of a fixed width in a toolbar (the field itself fills its parent). */
export function ToolbarSearch({ children }: { children: ReactNode }) {
  return <div className="w-64 max-w-full">{children}</div>;
}
