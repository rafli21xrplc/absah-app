'use client';

import { Button } from '@absah/ui';
import { useRouter } from 'next/navigation';
import { useQueueAwareSignOut } from '@/lib/use-sign-out';
import { useWorkspace } from '@/lib/workspace';

/** "Keluar" of the staff area: forgets the chosen school and goes to /masuk. */
export function useSignOut() {
  const router = useRouter();
  const { me, selectSchool } = useWorkspace();
  return useQueueAwareSignOut(me.user.id, () => {
    selectSchool(null);
    router.replace('/masuk');
  });
}

/** The "Keluar" button of the home page. The side menu has its own (useSignOut), so this stays for the pages without it. */
export function SignOutButton() {
  const { ask, dialog } = useSignOut();
  return (
    <>
      <Button variant="secondary" onClick={() => void ask()}>
        Keluar
      </Button>
      {dialog}
    </>
  );
}
