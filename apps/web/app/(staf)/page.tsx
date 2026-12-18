'use client';

import { SchoolSetupResponse } from '@absah/contracts';
import { Button, PageMain } from '@absah/ui';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { api } from '@/lib/api';
import { LEVEL_LABELS } from '@/lib/levels';
import { useWorkspace } from '@/lib/workspace';
import styles from '../shell.module.css';
import { AllPages, Shortcuts } from './beranda/shortcuts';
import { NeedsAction } from './beranda/needs-action';
import { ChangelogNotice } from './changelog-notice';
import { SignOutButton } from './sign-out-button';

export default function StafHome() {
  const router = useRouter();
  const { me, schoolId, isAdmin, selectSchool } = useWorkspace();
  const school = me.schools.find((s) => s.id === schoolId);

  // A new school's admin lands in the setup wizard until it is finished.
  useEffect(() => {
    if (!schoolId || !isAdmin) return;
    api('/school/setup', SchoolSetupResponse, { schoolId })
      .then((setup) => {
        if (!setup.completedAt) router.replace('/setup');
      })
      .catch(() => undefined);
  }, [schoolId, isAdmin, router]);

  if (me.schools.length === 0) {
    return (
      <main className={styles.main}>
        <h1 className={styles.title}>Belum ada sekolah</h1>
        <p>Akun Anda belum terdaftar di sekolah mana pun. Minta tautan undangan dari admin sekolah.</p>
      </main>
    );
  }

  if (!school) {
    return (
      <main className={styles.main}>
        <h1 className={styles.title}>Pilih sekolah</h1>
        <div className={styles.list}>
          {me.schools.map((s) => (
            <Button key={s.id} variant="secondary" onClick={() => selectSchool(s.id)}>
              {s.name} · {LEVEL_LABELS[s.level]}
            </Button>
          ))}
        </div>
      </main>
    );
  }

  return (
    <PageMain width="xl">
      <header className="flex flex-col gap-1">
        <p className="m-0 text-small text-tinta-muted">
          {school.name} · {LEVEL_LABELS[school.level]}
        </p>
        <h1 className="m-0 text-h1">Halo, {me.user.name}</h1>
      </header>
      <NeedsAction />
      <Shortcuts />
      <ChangelogNotice />
      <AllPages />
      <div className="flex flex-wrap gap-2">
        {me.schools.length > 1 && (
          <Button variant="secondary" onClick={() => selectSchool(null)}>
            Ganti sekolah
          </Button>
        )}
        <SignOutButton />
      </div>
    </PageMain>
  );
}
