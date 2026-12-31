'use client';

import { Button, messages } from '@absah/ui';
import { LEVEL_LABELS } from '@/lib/levels';
import { useWorkspace } from '@/lib/workspace';
import { SignOutButton } from './sign-out-button';
import styles from '../shell.module.css';

/** For an account at more than one school with none chosen: the person picks, nothing is picked for them. */
export function SchoolPicker() {
  const { me, selectSchool } = useWorkspace();
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>{messages.schoolPicker.title}</h1>
      <div className={styles.list}>
        {me.schools.map((s) => (
          <Button key={s.id} variant="secondary" onClick={() => selectSchool(s.id)}>
            {s.name} · {LEVEL_LABELS[s.level]}
          </Button>
        ))}
      </div>
      <div className="mt-4">
        <SignOutButton />
      </div>
    </main>
  );
}
