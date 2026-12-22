'use client';

import { Banner, Button, buttonStyles, cx, EmptyState, messages } from '@absah/ui';
import Link from 'next/link';
import { useOnline } from '@/lib/online';

const t = messages.loadFailure;

/**
 * The page's own "no access" state (UI-KEADAAN-01): says the role does not open it and offers only pages every staff member opens.
 * No "Coba lagi": asking again gets the same answer.
 */
export function NoAccessState({ title, secondary }: { title: string; secondary?: { href: string; label: string } }) {
  return (
    <EmptyState
      bare
      kind="noAccess"
      title={title}
      action={
        <Link href="/" className={cx(buttonStyles({ variant: 'primary' }), 'no-underline')}>
          {t.toHome}
        </Link>
      }
      secondaryAction={
        secondary ? (
          <Link href={secondary.href} className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')}>
            {secondary.label}
          </Link>
        ) : undefined
      }
    >
      {t.noAccessBody}
    </EmptyState>
  );
}

/**
 * "Tanpa sinyal" above the page head: shown when the device says it is offline or the list got no answer. What was already loaded
 * stays on screen; `onRetry` is only offered when there is nothing to show yet.
 */
export function OfflineNotice({ failed, hasData, onRetry }: { failed: boolean; hasData: boolean; onRetry?: () => void }) {
  const online = useOnline();
  if (online && !failed) return null;
  return (
    <Banner
      kind="offline"
      className="rounded-none border-x-0 border-t-0"
      action={
        !hasData && onRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            {messages.errorState.retry}
          </Button>
        ) : undefined
      }
    >
      {hasData ? t.offlineKept : t.offlineEmpty}
    </Banner>
  );
}
