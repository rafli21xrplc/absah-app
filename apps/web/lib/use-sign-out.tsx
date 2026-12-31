'use client';

import { Button, Dialog, messages } from '@absah/ui';
import { useState } from 'react';
import { signOut } from './auth';
import { offlineStore } from './offline-queue';

const t = messages.offline;

/**
 * Signing out, for any page. Presensi that wait on the phone are not lost (the queue stays, keyed by user, and goes out when the
 * same user signs in again), but the person is told how many are still not at the school before the account closes. `after`
 * says where the page goes next.
 */
export function useQueueAwareSignOut(userId: string | undefined, after: () => void) {
  const [waiting, setWaiting] = useState<number | null>(null);

  async function leave() {
    await signOut();
    void offlineStore().clearCached(); // rosters kept for offline use do not stay on the phone
    setWaiting(null);
    after();
  }

  async function ask() {
    const n = userId ? (await offlineStore().queue(userId)).length : 0;
    if (n === 0) return leave();
    setWaiting(n);
  }

  const dialog = (
    <Dialog
      open={waiting !== null}
      onOpenChange={(open) => !open && setWaiting(null)}
      alert
      title={t.signOutTitle}
      description={t.signOutBody.replace('{n}', String(waiting ?? 0))}
      cancelLabel={t.signOutStay}
      actions={
        <Button variant="primary" onClick={() => void leave()}>
          {t.signOutGo}
        </Button>
      }
    />
  );
  return { ask, dialog };
}
