import type { ReactNode } from 'react';
import { cx } from '../cx';

export interface PageSectionProps {
  /** The section's heading (h2). */
  title: string;
  /** A short word after the title ("3 dari 8"). */
  aside?: ReactNode;
  /** Right of the title: a link or one button. */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * A titled part of a page (UIX-01 W1). The page column keeps 24 px between blocks; a part with its own heading adds 8 px of
 * margin on top, so parts sit 32 px apart (24 px on a phone) and the heading is 12 px from what it names.
 */
export function PageSection({ title, aside, action, children, className }: PageSectionProps) {
  return (
    <section className={cx('mt-2 flex min-w-0 flex-col gap-3', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <h2 className="m-0 text-h2 text-tinta">{title}</h2>
          {aside && <span className="text-small text-tinta-muted">{aside}</span>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export interface PageColumnsProps {
  /** The main column. */
  children: ReactNode;
  /** The side column: 288 px from 1024 px, under the main one below that. Only what the API sends. */
  aside: ReactNode;
  /** Where the side column moves next to the main one: 1280 px (default) or 1536 px for a table that needs the whole width. */
  from?: 'xl' | '2xl';
  /** A flat list page (UIX-02 L9): no gaps, the side column is divided from the main one by a line. */
  flat?: boolean;
  className?: string;
}

const COLUMNS = { xl: 'xl:grid-cols-[minmax(0,1fr)_18rem]', '2xl': '2xl:grid-cols-[minmax(0,1fr)_18rem]' } as const;
const DIVIDER = { xl: 'xl:border-l xl:border-t-0', '2xl': '2xl:border-l 2xl:border-t-0' } as const;

/**
 * Main column and side column (UIX-01 W6): from 1280 px the side column is 288 px with 24 px between. Between 1024 and 1279 px the
 * side menu is a 72 px rail and the main column would shrink below its table, so the side column goes under it (24 px apart).
 */
export function PageColumns({ children, aside, from = 'xl', flat = false, className }: PageColumnsProps) {
  if (flat) {
    return (
      <div className={cx('grid grid-cols-1', aside ? COLUMNS[from] : undefined, className)}>
        <div className="flex min-w-0 flex-col">{children}</div>
        {aside && <div className={cx('flex min-w-0 flex-col border-t border-hairline', DIVIDER[from])}>{aside}</div>}
      </div>
    );
  }
  return (
    <div className={cx('grid grid-cols-1 items-start gap-4 lg:gap-6', COLUMNS[from], className)}>
      <div className="flex min-w-0 flex-col gap-4 lg:gap-6">{children}</div>
      <div className="flex min-w-0 flex-col gap-4 lg:gap-6">{aside}</div>
    </div>
  );
}
