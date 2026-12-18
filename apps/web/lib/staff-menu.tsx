'use client';

import { TppkMemberList } from '@absah/contracts';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { useCapabilities, useCapability } from './capabilities';
import { menuContext, type MenuContext } from './nav-menu';
import { isTppkMember } from './tppk';
import { useWorkspace } from './workspace';

/**
 * Whether this person is on the active school's TPPK team: only the API knows (GET /tppk/members). Not asked when the school has no
 * TPPK. While it is loading, and when it fails, the answer is no. The answer belongs to one (account, school): after a switch it is
 * read again and the old one is never used. Never reads the report list (ADR 0001: every read of it is audited).
 */
function useTppkMembership(): boolean {
  const { me, schoolId } = useWorkspace();
  const enabled = useCapability('student.tppk') === true;
  const userId = me.user.id;
  const asked = enabled && schoolId ? `${userId}:${schoolId}` : null;
  const [answer, setAnswer] = useState<{ asked: string; member: boolean } | null>(null);
  useEffect(() => {
    if (!asked || !schoolId) return;
    let alive = true;
    api('/tppk/members', TppkMemberList, { schoolId })
      .then((team) => alive && setAnswer({ asked, member: isTppkMember(team, userId) }))
      .catch(() => alive && setAnswer({ asked, member: false }));
    return () => {
      alive = false;
    };
  }, [asked, schoolId, userId]);
  return asked !== null && answer?.asked === asked && answer.member;
}

const StaffMenuContext = createContext<MenuContext | null>(null);

/** What decides the person's menu. StaffShell builds it once and provides it to its pages with <StaffMenuProvider>. */
export function useLoadStaffMenu(): MenuContext {
  const { roles } = useWorkspace();
  const capabilities = useCapabilities();
  const tppkMember = useTppkMembership();
  return useMemo(() => menuContext(roles, capabilities, { tppkMember }), [roles, capabilities, tppkMember]);
}

export function StaffMenuProvider({ menu, children }: { menu: MenuContext; children: ReactNode }) {
  return <StaffMenuContext value={menu}>{children}</StaffMenuContext>;
}

/** The same menu the side column shows, for a page that lists it (home shortcuts, "Semua halaman", Panduan). */
export function useStaffMenu(): MenuContext {
  const menu = useContext(StaffMenuContext);
  if (!menu) throw new Error('useStaffMenu must be used inside <StaffShell>');
  return menu;
}
