import { TriangleAlert, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { messages } from '../../messages/id';
import { cx } from '../cx';
import { CARD_SURFACE, PROSE_WIDTH } from './card-shell';
import { Button } from './button';
import { STATE_ICON } from './state-shell';

export interface ErrorStateProps {
  /** error = it did not work; offline = no signal and nothing is lost (the "tanpa sinyal" state). */
  kind?: 'error' | 'offline';
  /** The state in a few words, e.g. "Presensi belum terkirim". */
  title: string;
  /** What happened and what is safe, in plain words, no codes. */
  children?: ReactNode;
  /** Shows a "Coba lagi" button. */
  onRetry?: () => void;
  retryLabel?: string;
  /** Items waiting to be sent: shows "Menunggu · n". */
  pending?: number;
  /** Heading level of the title, to fit the page outline (h1 when the state is the whole page). */
  headingLevel?: 'h1' | 'h2' | 'h3';
  className?: string;
}

/** The "galat" and "tanpa sinyal" states of a list or form. An error is announced at once, offline politely. */
export function ErrorState({ kind = 'error', title, children, onRetry, retryLabel = messages.errorState.retry, pending, headingLevel: Heading = 'h2', className }: ErrorStateProps) {
  return (
    <section role={kind === 'error' ? 'alert' : 'status'} className={cx(CARD_SURFACE, 'flex flex-col items-center gap-3 px-6 py-10 text-center', className)}>
      <span aria-hidden className={cx(STATE_ICON, kind === 'error' ? 'bg-alpa-soft text-alpa' : 'bg-telat-soft text-telat')}>
        {kind === 'error' ? <TriangleAlert strokeWidth={1.75} className="size-6" /> : <WifiOff strokeWidth={1.75} className="size-6" />}
      </span>
      <div className="flex min-w-0 max-w-full flex-col items-center gap-3">
        <Heading className="m-0 text-body-strong">{title}</Heading>
        {children && <p className={cx('m-0 text-body text-tinta-muted', PROSE_WIDTH)}>{children}</p>}
        {pending !== undefined && pending > 0 && (
          <span className="rounded-full bg-telat-soft px-2 py-1 text-small font-semibold text-telat">
            {messages.errorState.pending} · {pending}
          </span>
        )}
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
      </div>
    </section>
  );
}
