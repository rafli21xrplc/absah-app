import { Plus } from 'lucide-react';
import { Fragment } from 'react';
import { tintClasses } from '../../components/avatar';
import { cx } from '../../cx';

export interface WeekGridCell {
  /** Lesson time, "07.45–08.30". Not shown again when it is the row's time; screen readers always get it. */
  time: string;
  /** What is in the slot; empty slot when missing. */
  subject?: string;
  teacher?: string;
  /** Stable ID of the subject: lessons of one mapel share a colour. Colour only helps the eye, the name is always written. */
  seed?: string;
  /** Names the button, e.g. "Senin jam 1: Matematika". Required: the cell is a button. */
  label: string;
  /** This cell is the one being edited. */
  selected?: boolean;
}

export interface WeekGridRow {
  number: number;
  /** The time most days share for this jam, shown once beside its number. */
  time?: string;
  /** A line above this row, e.g. "Istirahat 09.15–09.30". */
  breakBefore?: string;
  /** One entry per day, in the order of `days`. null = this day has no such jam (a shorter Friday). */
  cells: (WeekGridCell | null)[];
}

export interface WeekGridProps {
  /** Names the table, e.g. "Jadwal mingguan". */
  label: string;
  days: string[];
  rows: WeekGridRow[];
  /** Read-only roles see the lessons but cannot open a cell. */
  disabled?: boolean;
  /** The column of today, marked with "Hari ini". */
  todayIndex?: number;
  onPick: (dayIndex: number, number: number) => void;
}

const CELL = 'box-border flex h-full min-h-14 w-full flex-col justify-center gap-0.5 rounded-ubin border px-2 py-1.5 text-left font-[inherit] text-small';

/**
 * The scroller is `relative`: the sr-only names inside the cells are absolutely positioned, and without a positioned ancestor
 * they escape its clipping and stretch the whole page sideways (a table 880 px wide made a phone page scroll by 439 px).
 * The week of one rombel: days across, jam down. A lesson cell is filled with its mapel's colour; an empty one is dashed AND says
 * "kosong" in its name, so empty never depends on the border alone. The chosen cell is outlined heavier and carries aria-pressed.
 */
export function WeekGrid({ label, days, rows, disabled = false, todayIndex, onPick }: WeekGridProps) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="card-surface relative overflow-x-auto rounded-kartu border border-transparent bg-kapur-raised p-2">
      <table className="w-full min-w-220 table-fixed border-collapse text-left text-tinta">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 w-24 bg-kapur-raised px-2 py-2 text-left text-small font-semibold text-tinta-muted">
              Jam
            </th>
            {days.map((d, i) => (
              <th key={d} scope="col" className={cx('px-2 py-2 text-left text-small font-semibold', i === todayIndex ? 'text-papan' : 'text-tinta-muted')}>
                {d}
                {i === todayIndex && <span className="ml-2 rounded-full bg-papan-soft px-2 text-mini">Hari ini</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <Fragment key={r.number}>
              {r.breakBefore && (
                <tr>
                  <td colSpan={days.length + 1} className="p-1">
                    <div className="rounded-ubin bg-ubin px-3 py-1 text-center text-mini font-semibold text-tinta-muted">{r.breakBefore}</div>
                  </td>
                </tr>
              )}
              <tr className="border-t border-hairline">
                <th scope="row" className="sticky left-0 z-10 bg-kapur-raised px-2 py-1 text-left align-middle">
                  <span className="block text-body-strong">{r.number}</span>
                  {r.time && <span className="block whitespace-nowrap text-mini font-medium text-tinta-muted">{r.time}</span>}
                </th>
                {r.cells.map((c, i) => (
                  // h-px lets the button fill the height of the tallest cell in the row.
                  <td key={days[i]} className="h-px p-1 align-top">
                    {c && (
                      <button
                        type="button"
                        disabled={disabled}
                        aria-pressed={c.selected ?? false}
                        title={c.subject ? [c.subject, c.teacher].filter(Boolean).join(' · ') : undefined}
                        onClick={() => onPick(i, r.number)}
                        className={cx(
                          CELL,
                          'group',
                          disabled ? 'cursor-default' : 'cursor-pointer hover:border-papan',
                          c.subject ? cx('border-transparent', tintClasses(c.seed ?? c.subject)) : 'items-center border-dashed border-batas-lembut bg-transparent text-tinta-muted',
                          c.selected && 'border-2 border-papan',
                        )}
                      >
                        {/* Day and jam first, then what is on screen: the name keeps the visible text (WCAG 2.5.3). */}
                        <span className="sr-only">{`${c.label}, `}</span>
                        <span className={c.time === r.time ? 'sr-only' : 'whitespace-nowrap text-mini'}>{c.time}</span>
                        {c.subject ? (
                          <span className="line-clamp-2 font-bold">{c.subject}</span>
                        ) : disabled ? (
                          <span>—</span>
                        ) : (
                          <Plus aria-hidden strokeWidth={2} className="size-4 opacity-60 group-hover:text-papan group-hover:opacity-100" />
                        )}
                        {c.teacher && <span className="line-clamp-1 text-mini font-medium">{c.teacher}</span>}
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
