'use client';

import { AcceptInvitationResponse, InvitationPreviewResponse } from '@absah/contracts';
import { Button, fill, Input, LoadingState, messages } from '@absah/ui';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, fieldError } from '@/lib/api';
import { currentUser, type CurrentUser } from '@/lib/current-user';
import { ROLE_LABELS } from '@/lib/roles';
import styles from '../../forms.module.css';
import { SignInFirst } from './sign-in-first';

type Preview = InvitationPreviewResponse;

const t = messages.invitation;

/** An email account that already chose a password: only that account, signed in, may accept. */
const hasPassword = (preview: Preview) => preview.loginMethod === 'password' && !preview.needsPassword;

/** Invitation link /undangan#<token>: the token stays in the fragment, then only in memory, and goes out in POST bodies. */
export default function InvitationPage() {
  const [token, setToken] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [accepted, setAccepted] = useState<AcceptInvitationResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [account, setAccount] = useState<CurrentUser | null | undefined>();
  const [otherAccount, setOtherAccount] = useState(false);
  const [codeStage, setCodeStage] = useState(false);

  const read = useRef(false);

  useEffect(() => {
    // Once: a second run (React strict mode in dev) would find the fragment already removed and call the link incomplete.
    if (read.current) return;
    read.current = true;
    const value = window.location.hash.slice(1);
    // Drop the token from the address bar and history once read.
    window.history.replaceState(null, '', window.location.pathname);
    const load = value
      ? api('/invitations/preview', InvitationPreviewResponse, { method: 'POST', body: { token: value } })
      : Promise.reject(new Error(t.incomplete));
    load
      .then((result) => {
        setToken(value);
        setPreview(result);
        if (hasPassword(result)) void currentUser().then(setAccount);
      })
      .catch((err: unknown) => setError(err instanceof ApiError || !value ? (err as Error).message : t.loadFailed));
  }, []);

  function changeAccount(next: CurrentUser | null) {
    setAccount(next);
    setOtherAccount(false);
    setError(null);
    setCodeStage(false);
  }

  async function accept(password?: string) {
    if (!token || !preview) return;
    setBusy(true);
    setError(null);
    setPasswordError(undefined);
    try {
      const body = preview.needsPassword ? { token, password } : { token };
      setAccepted(await api('/invitations/accept', AcceptInvitationResponse, { method: 'POST', body }));
    } catch (err) {
      const message = fieldError(err, 'password');
      if (message) setPasswordError(message);
      else if (err instanceof ApiError && err.status === 401) {
        // The account has a password (by now): sign in first, on this page.
        setPreview({ ...preview, needsPassword: false });
        setAccount(await currentUser());
      } else if (err instanceof ApiError && err.status === 403) {
        setAccount(await currentUser());
        setOtherAccount(true);
      } else setError(err instanceof ApiError ? err.message : t.unreachable);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void accept(String(new FormData(event.currentTarget).get('password') ?? ''));
  }

  if (accepted) {
    return (
      <main className={styles.page}>
        <h1>{t.welcomeTitle}</h1>
        <p>{fill(t.welcomeBody, { school: accepted.schoolName })}</p>
        {accepted.loginMethod !== 'password' ? (
          <p className={styles.hint}>{t.otpHint}</p>
        ) : account ? (
          <Link href="/">{t.openApp}</Link>
        ) : (
          <Link href="/masuk">{t.signInNow}</Link>
        )}
      </main>
    );
  }

  return (
    <main className={styles.page}>
      {/* The two-step code brings its own heading. */}
      <div className={codeStage ? 'hidden' : undefined}>
        <h1>{t.title}</h1>
        {preview && (
          <p>
            {fill(t.hello, { name: preview.name })} <strong>{preview.schoolName}</strong> {t.as} <strong>{ROLE_LABELS[preview.role]}</strong>.
          </p>
        )}
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {!error && !preview && <LoadingState variant="detail" label={t.loading} />}
      {preview && hasPassword(preview) && (
        <SignInFirst account={account} onAccount={changeAccount} otherAccount={otherAccount} codeStage={codeStage} onStage={(stage) => setCodeStage(stage === 'code')} busy={busy} onAccept={() => void accept()} />
      )}
      {preview && !hasPassword(preview) && (
        <form className={styles.form} onSubmit={submit}>
          {preview.needsPassword && (
            <label className={styles.field}>
              <span className={styles.label}>{t.choosePassword}</span>
              <Input name="password" type="password" autoComplete="new-password" minLength={10} required />
              <span className={styles.hint}>{t.passwordHint}</span>
              {passwordError && <span className={styles.error}>{passwordError}</span>}
            </label>
          )}
          <Button variant="stabilo" type="submit" disabled={busy}>
            {t.accept}
          </Button>
        </form>
      )}
    </main>
  );
}
