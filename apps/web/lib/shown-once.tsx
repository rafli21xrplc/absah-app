'use client';

import { Banner, Button, messages } from '@absah/ui';
import { useState } from 'react';
import { ApiError } from './api';

const t = messages.shownOnce;

/** The request was already done and its secret is not told twice (ADR 0006). An older API replays the answer instead. */
export const isShownOnce = (err: unknown): boolean =>
  err instanceof ApiError && err.status === 409 && (err.body.details as { reason?: unknown } | undefined)?.reason === 'shown_once';

/**
 * For every action that answers with a secret. `take` answers true when the error was "shown once": the list is read again, so
 * what the lost answer made can be seen. The caller has already dropped its Idempotency-Key, so the next try makes a new one.
 */
export function useShownOnce() {
  const [shownOnce, setShownOnce] = useState(false);
  return {
    shownOnce,
    clear: () => setShownOnce(false),
    take(err: unknown, reload: () => void): boolean {
      if (!isShownOnce(err)) return false;
      setShownOnce(true);
      reload();
      return true;
    },
  };
}

/** `remedy` says what to do with the old one. Without `onNew`, the button submits the form around it. */
export function ShownOnceNotice({ remedy, onNew, busy }: { remedy: string; onNew?: () => void; busy: boolean }) {
  return (
    <Banner
      kind="warning"
      title={t.title}
      action={
        <Button variant="secondary" type={onNew ? 'button' : 'submit'} disabled={busy} onClick={onNew}>
          {t.create}
        </Button>
      }
    >
      {t.body} {remedy}
    </Banner>
  );
}
