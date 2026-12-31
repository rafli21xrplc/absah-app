import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cx } from '../cx';
import { CARD_SURFACE, TABLE_INSET } from './card-shell';

export interface TableProps {
  /** Names the table for screen readers (a real <caption>, not shown). Required. */
  caption: string;
  children: ReactNode;
  /** On the <table>, e.g. a minimum width so a wide table scrolls instead of squeezing. */
  className?: string;
  /** Inside a card that already has the border and shadow (DataCard): no second card around the table. */
  bare?: boolean;
  /**
   * Rows 48 px instead of 60 (two lines of text): for long lists of one-line rows. A cell may hold 40 px of content, so a
   * small button (36 on a laptop) or two short lines still fit.
   */
  dense?: boolean;
  /**
   * v3 DataTable: the head stays on top and the first column stays at the left while the table scrolls inside its own box
   * (at most the screen's height), so long text is never cut off and the names stay in view.
   */
  sticky?: boolean;
  /**
   * The table of a flat list page (UIX-02 L8): no card around it, edge cells on the page's 24 px margin, rows 44 px, small
   * muted heads that stay at the top of the screen while the page scrolls. From 1024 px the box does not scroll on its own,
   * so the columns must fit (fixed widths or truncation).
   */
  flat?: boolean;
}

// One string per row layout, so a height or a head style is changed in one place.
/** v4: rows are at least 60 px (two lines: name and detail). */
const ROWS = '[&_td]:box-border [&_td]:h-15 [&_tbody_th]:box-border [&_tbody_th]:h-15';
const DENSE =
  '[&_td]:box-border [&_td]:h-12 [&_td]:py-1 [&_th]:py-2 [&_tbody_th]:box-border [&_tbody_th]:h-12 [&_tbody_th]:py-1 [&_thead_th]:whitespace-nowrap';
const FLAT =
  'lg:overflow-visible [&_td]:box-border [&_td]:h-11 [&_td]:py-1 [&_tbody_th]:box-border [&_tbody_th]:h-11 [&_tbody_th]:py-1 [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-20 [&_thead_th]:whitespace-nowrap [&_thead_th]:bg-kapur-raised [&_thead_th]:py-2 [&_tr>*:first-child]:pl-4 [&_tr>*:last-child]:pr-4 lg:[&_tr>*:first-child]:pl-6 lg:[&_tr>*:last-child]:pr-6';
const STICKY =
  'max-h-[calc(100dvh-10rem)] overflow-y-auto [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-20 [&_thead_th]:bg-kapur-raised [&_tbody_tr:hover>*:first-child]:!bg-papan-tipis [&_tbody_tr>*:first-child]:sticky [&_tbody_tr>*:first-child]:left-0 [&_tbody_tr>*:first-child]:z-10 [&_tbody_tr>*:first-child]:bg-kapur-raised [&_thead_th:first-child]:left-0 [&_thead_th:first-child]:z-30';

/**
 * A real <table> in a rounded card. The wrapper scrolls sideways when the table is wider than the screen, so it is a named
 * region that can take focus (keyboard users can scroll it).
 */
export function Table({ caption, children, className, bare = false, dense = false, sticky = false, flat = false }: TableProps) {
  return (
    <div role="region" aria-label={caption} tabIndex={0} className={cx(
        'relative overflow-x-auto',
        bare || flat ? (flat ? '' : 'rounded-ubin') : CARD_SURFACE,
        // The card's own inset, so a hovered row does not run into its round corners. Not on a sticky table: its first column
        // would show what scrolls underneath beside it.
        !bare && !flat && !sticky && TABLE_INSET,
        !dense && !flat && ROWS,
        flat && FLAT,
        dense && DENSE,
        sticky && STICKY,
      )}>
      <table className={cx('w-full border-separate border-spacing-0 text-left text-body text-tinta', className)}>
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function TableHead({ children }: { children: ReactNode }) {
  return <thead>{children}</thead>;
}

export function TableBody({ children }: { children: ReactNode }) {
  return <tbody className="[&>tr:last-child>*]:border-b-0">{children}</tbody>;
}

export function TableRow({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  // Painted on the cells, not the row, so the two ends can be round. A head row is not tinted.
  return (
    <tr
      className={cx(
        '[tbody>&:hover>*]:border-b-transparent [tbody>&:hover>*]:bg-papan-tipis [tbody>&:hover>*:first-child]:rounded-l-ubin [tbody>&:hover>*:last-child]:rounded-r-ubin',
        className,
      )}
      {...props}
    />
  );
}

/** scope="col" (default) for a column heading, scope="row" for the first cell of a row (e.g. the student's name). */
export function Th({ scope = 'col', className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope={scope}
      className={cx('border-b border-hairline px-4 text-left', scope === 'row' ? 'py-2 text-isi-strong' : 'py-3 text-small font-medium text-tinta-muted', className)}
      {...props}
    />
  );
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cx('border-b border-hairline px-4 py-2 align-middle text-isi', className)} {...props} />;
}
