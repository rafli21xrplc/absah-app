'use client';

import { Button, Input } from '@absah/ui';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AuthError, enableTwoFactor, verifyTotp } from '@/lib/auth';
import styles from '../../../forms.module.css';

type Enrollment = Awaited<ReturnType<typeof enableTwoFactor>>;

/** TOTP enrollment, required for admin and operator before they can act in a school (PLT-01). */
export default function TwoFactorPage() {
  const router = useRouter();
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(event: FormEvent<HTMLFormElement>, action: (data: FormData) => Promise<void>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await action(new FormData(event.currentTarget));
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Tidak bisa terhubung. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <h1>Verifikasi dua langkah</h1>
      {!enrollment ? (
        <form
          className={styles.form}
          onSubmit={(e) => void run(e, async (d) => setEnrollment(await enableTwoFactor(String(d.get('password')))))}
        >
          <p className={styles.hint}>
            Akun admin dan operator memegang data semua siswa, jadi perlu kunci kedua: kode 6 angka dari HP Anda. Pasang dulu aplikasi Google Authenticator atau Authy di HP, lalu isi kata sandi Anda di bawah. Ini cukup dilakukan sekali.
          </p>
          <label className={styles.field}>
            <span className={styles.label}>Kata sandi Anda</span>
            <Input name="password" type="password" autoComplete="current-password" required />
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <Button variant="stabilo" type="submit" disabled={busy}>
            Lanjut
          </Button>
        </form>
      ) : (
        <form
          className={styles.form}
          onSubmit={(e) =>
            void run(e, async (d) => {
              await verifyTotp(String(d.get('code')).replace(/\s/g, ''));
              router.replace('/');
            })
          }
        >
          <p>Tambahkan akun di aplikasi autentikator dengan kunci ini:</p>
          <code className={styles.code} data-testid="totp-secret">
            {enrollment.secret}
          </code>
          <a href={enrollment.uri}>Buka di aplikasi autentikator (di HP ini)</a>
          {enrollment.backupCodes.length > 0 && (
            <>
              <p className={styles.hint}>Simpan kode cadangan ini di tempat aman. Tiap kode hanya bisa dipakai sekali.</p>
              <ul className={styles.backup}>
                {enrollment.backupCodes.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          )}
          <label className={styles.field}>
            <span className={styles.label}>Kode 6 angka dari aplikasi</span>
            <Input name="code" inputMode="numeric" autoComplete="one-time-code" required autoFocus />
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <Button variant="stabilo" type="submit" disabled={busy}>
            Aktifkan
          </Button>
        </form>
      )}
    </main>
  );
}
