'use client';

import { Banner, Button, buttonStyles, cx, LoadingState, messages, PasswordField } from '@absah/ui';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AuthError, resetPassword } from '@/lib/auth';
import styles from '../../forms.module.css';

const t = messages.newPassword;
const MIN = 10;
const MAX = 128;

/** undefined: the address is not read yet. null: there is no link to use (any more). */
type Token = string | null | undefined;

const signIn = (variant: 'stabilo' | 'secondary') => (
  <Link className={cx(buttonStyles({ variant, size: '52' }), 'no-underline')} href="/masuk">
    {t.signIn}
  </Link>
);

/** Operator link /sandi-baru#<token>: the token stays in the fragment, then only in memory, and goes out in one POST body. */
export default function NewPasswordPage() {
  const [token, setToken] = useState<Token>();
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [failure, setFailure] = useState<'offline' | 'failed' | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const read = useRef(false);

  useEffect(() => {
    // Once: a second run (React strict mode in dev) would find the fragment already removed.
    if (read.current) return;
    read.current = true;
    setToken(window.location.hash.slice(1) || null);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || busy) return;
    setFieldError(undefined);
    setFailure(null);
    if (password.length < MIN) return setFieldError(t.hint);
    setBusy(true);
    try {
      const result = await resetPassword(token, password);
      if (result === 'short') setFieldError(t.hint);
      else if (result === 'long') setFieldError(t.tooLong);
      else {
        // Either way the link is spent.
        setToken(null);
        setSaved(result === 'saved');
      }
    } catch (err) {
      setFailure(err instanceof AuthError && (err.kind === 'offline' || err.kind === 'unreachable') ? 'offline' : 'failed');
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    return (
      <main className={styles.page}>
        <h1>{t.savedTitle}</h1>
        {signIn('stabilo')}
      </main>
    );
  }

  if (token === null) {
    return (
      <main className={styles.page}>
        <h1>{t.deadTitle}</h1>
        <p>{t.dead}</p>
        <p>{t.deadMaybeSaved}</p>
        {signIn('secondary')}
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <h1>{t.title}</h1>
      {token === undefined ? (
        <LoadingState variant="detail" label={t.loading} />
      ) : (
        <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
          {failure && (
            <Banner kind={failure === 'offline' ? 'offline' : 'error'} title={t.offlineTitle}>
              {failure === 'offline' ? t.offline : t.failed}
            </Banner>
          )}
          <PasswordField
            label={t.field}
            hint={t.hint}
            error={fieldError}
            name="new-password"
            autoComplete="new-password"
            maxLength={MAX}
            value={password}
            readOnly={busy}
            onChange={(e) => {
              setPassword(e.target.value);
              setFieldError(undefined);
            }}
          />
          <Button variant="stabilo" type="submit" size="52" loading={busy}>
            {t.save}
          </Button>
          <p className={styles.hint}>{t.keepOpen}</p>
        </form>
      )}
    </main>
  );
}
