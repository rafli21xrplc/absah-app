import { Fragment, type ReactNode } from 'react';
import { cx } from '../../cx';
import { Skeleton } from '../../components/skeleton';
import { FILL, type StatPart, type Tone } from '../dashboard/dashboard-parts';

/**
 * The flat list page of UIX-02 (L4 to L9): one white surface where header, KPI strip, tabs, toolbar, table and side summaries are
 * layers divided by hairlines, with no cards and no space between them. Every layer starts 16 px from the edge on a phone and 24 px
 * from 1024 px, so titles, numbers and table cells line up. Tabs are `SegmentedControl variant="underline"`, the table is
 * `Table flat`, the two columns are `PageColumns flat`.
 */

/** The page's <main>. `data-page="daftar"` tells AppShell to paint the whole phone screen white behind it, too. */
export function ListMain({ children }: { children: ReactNode }) {
  return (
    <main data-page="daftar" className="box-border flex w-full min-w-0 flex-col bg-kapur-raised pb-8 text-tinta">
      {children}
    </main>
  );
}

export interface ListHeaderProps {
  /** The page's one h1. No count in it: the tabs carry the counts. */
  title: string;
  /** The period or date the page already had, next to the title. */
  meta?: ReactNode;
  /** On the right: at most one primary button. They wrap under the title when they do not fit. */
  actions?: ReactNode;
}

/** 56 px header (L4): title, then the period or date, actions at the far end. */
export function ListHeader({ title, meta, actions }: ListHeaderProps) {
  return (
    <header className="box-border flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-hairline px-4 py-1 lg:px-6">
      <h1 className="m-0 text-h2 text-tinta">{title}</h1>
      {/* On a phone each piece wraps on its own, so a short one (the date range) stays beside the title. */}
      {meta && <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-small text-tinta-muted max-sm:contents">{meta}</div>}
      {actions && <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{actions}</div>}
    </header>
  );
}

export interface KpiItem {
  key: string;
  /** Never cut: it wraps. Also names the figure's own section. */
  label: string;
  value: ReactNode;
  /** A word after the number ("sesi", "dari 101 sesi"). */
  unit?: string;
  /** The split ("0 sakit · 1 izin"). */
  parts?: StatPart[];
  note?: ReactNode;
  /** An 8 px square in this colour before the label: the legend of a bar under the strip. Decoration; the word says it. */
  swatch?: Tone;
}

/** Phone: two columns, and with an odd number the first figure takes the whole row (L13). Laptop: one row of equal columns. */
function cellLines(i: number, count: number) {
  const odd = count % 2 === 1;
  const full = odd && i === 0;
  const right = !full && (odd ? i - 1 : i) % 2 === 1;
  const lower = i >= (odd ? 1 : 2);
  return cx('flex min-w-0 border-hairline', full && 'max-lg:col-span-2', right && 'max-lg:border-l', lower && 'max-lg:border-t', i > 0 && 'lg:border-l');
}

const STRIP = 'm-0 grid list-none grid-cols-2 p-0 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none';
const CELL = 'flex min-w-0 flex-1 flex-col px-4 py-2 lg:py-3 xl:px-6';

/**
 * The KPI strip (L5): no cards, shadows or icon chips, columns divided by a line, at most 96 px on a laptop. The number and its
 * unit, split and note are one run of text, so a long note starts beside the number and wraps under it.
 */
export function KpiStrip({ label, items, bar, className }: { label: string; items: KpiItem[]; /** A bar of the same figures, part of the strip (L5a). */ bar?: ReactNode; className?: string }) {
  return (
    <div className={cx('border-b border-hairline', className)}>
      <ul aria-label={label} className={STRIP}>
        {items.map((item, i) => (
          <li key={item.key} className={cellLines(i, items.length)}>
            <section aria-label={item.label} className={cx(CELL, i === 0 && 'lg:pl-6')}>
              <h2 className="m-0 flex items-center gap-2 text-small font-semibold text-tinta-muted">
                {item.swatch && <span aria-hidden className={cx('size-2 shrink-0', FILL[item.swatch])} />}
                <span className="min-w-0">{item.label}</span>
              </h2>
              {/* A div, not a p: a paragraph that is only one big bold number is read as a fake heading (axe p-as-heading). */}
              <div className="text-small text-tinta-muted">
                {/* Real spaces between the pieces: a margin alone would be read as one word. */}
                <span className="mr-1 text-h1 tabular-nums text-tinta">{item.value}</span>{' '}
                {item.unit && <span className="mr-1">{item.unit} </span>}
                {item.parts?.map((p) => (
                  <Fragment key={p.label}>
                    <span className="mr-1 whitespace-nowrap">
                      <b className="font-bold tabular-nums text-tinta">{p.value}</b> {p.label}
                    </span>{' '}
                  </Fragment>
                ))}
                {item.note && <span>{item.note}</span>}
              </div>
            </section>
          </li>
        ))}
      </ul>
      {bar && <div className="px-4 pb-3 lg:px-6">{bar}</div>}
    </div>
  );
}

/** The "memuat" shape of the strip: the same cells, so nothing moves when the numbers arrive. */
export function KpiStripSkeleton({ count }: { count: number }) {
  return (
    <div aria-hidden className="border-b border-hairline">
      <div className={STRIP}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={cellLines(i, count)}>
            <div className={cx(CELL, 'gap-2', i === 0 && 'lg:pl-6')}>
              <Skeleton className="w-24" />
              <Skeleton className="h-6 w-16" />
              <Skeleton className="w-32 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The toolbar above a list (L7): search and labelled filters on the left, the list's own actions on the right, one row from
 * 1280 px. On a phone the search (give it `w-full`) takes its own row and the filters follow.
 */
export function ListToolbar({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="box-border flex min-h-14 flex-wrap items-center gap-2 border-b border-hairline px-4 py-2 lg:px-6">
      {children}
      {actions && <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{actions}</div>}
    </div>
  );
}

/** Messages and states inside a flat page: padded like the other layers. */
export function ListBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('flex flex-col gap-3 px-4 py-3 lg:px-6', className)}>{children}</div>;
}

/**
 * The list itself. Its card title is gone from the screen (L8) but stays an h2 for screen readers. `landmark` names the section
 * as a region; leave it off when the table or list inside already carries the same name.
 */
export function ListSection({ title, landmark = true, children }: { title: string; landmark?: boolean; children: ReactNode }) {
  return (
    <section {...(landmark ? { 'aria-label': title } : {})} className="flex min-w-0 flex-col">
      <h2 className="sr-only">{title}</h2>
      {children}
    </section>
  );
}

/** A side summary (L9): a heading and its list, divided by lines, not a card. */
export function SummaryBlock({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-2 border-b border-hairline px-4 py-4 last:border-b-0 lg:px-6">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h2 className="m-0 text-body-strong">{title}</h2>
        {aside && <span className="text-small text-tinta-muted">{aside}</span>}
      </div>
      {children}
    </section>
  );
}
