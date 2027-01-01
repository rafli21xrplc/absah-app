'use client';

import { Banner, Button, fill, LoadingState, messages } from '@absah/ui';
import { useState } from 'react';
import { currentUser, type CurrentUser } from '@/lib/current-user';
import { useQueueAwareSignOut } from '@/lib/use-sign-out';
import { forgetSchool } from '@/lib/workspace';
import { StaffForm } from '../masuk/staff-form';

const t = messages.invitation;

export interface SignInFirstProps {
  /** undefined while the browser is asked who is signed in; null when nobody is. */
  account: CurrentUser | null | undefined;
  onAccount: (account: CurrentUser | null) => void;
  /** The API said this account is not the invited one. */
  otherAccount: boolean;
  onStage: (stage: 'start' | 'code') => void;
  /** The two-step code is on screen; it has its own heading and needs no introduction. */
  codeStage: boolean;
  busy: boolean;
  onAccept: () => void;
}

/**
 * The invitation of an account that already has a password: it is accepted only by that account. Signing in happens right here,
 * so the link's token never leaves the page's memory.
 */
export function SignInFirst({ account, onAccount, otherAccount, codeStage, onStage, busy, onAccept }: SignInFirstProps) {
  const [signOutFailed, setSignOutFailed] = useState(false);
  const { ask, dialog } = useQueueAwareSignOut(account?.id, () => {
    forgetSchool();
    onAccount(null);
  });
  const leave = () => {
    setSignOutFailed(false);
    ask().catch(() => setSignOutFailed(true));
  };

  if (account === undefined) return <LoadingState variant="detail" label={t.checking} />;

  if (account === null) {
    return (
      <div className="flex flex-col gap-4">
        {!codeStage && <Banner title={t.signInFirstTitle}>{t.signInFirstBody}</Banner>}
        <StaffForm onSignedIn={() => void currentUser().then(onAccount)} onStage={onStage} />
        <p className="m-0 text-small text-tinta-muted">{t.keepOpen}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 [overflow-wrap:anywhere]">{fill(t.signedInAs, { email: account.email })}</p>
      {otherAccount && (
        <Banner kind="warning" title={t.otherTitle}>
          {t.otherBody}
        </Banner>
      )}
      {signOutFailed && (
        <Banner kind="error" title={t.title}>
          {t.unreachable}
        </Banner>
      )}
      {otherAccount ? (
        <Button variant="stabilo" size="52" onClick={leave}>
          {t.switchAccount}
        </Button>
      ) : (
        <>
          <Button variant="stabilo" size="52" loading={busy} onClick={onAccept} autoFocus>
            {t.accept}
          </Button>
          <Button variant="ghost" onClick={leave}>
            {t.notYou}
          </Button>
        </>
      )}
      {dialog}
    </div>
  );
}
