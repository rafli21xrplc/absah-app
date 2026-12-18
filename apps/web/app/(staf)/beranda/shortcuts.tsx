'use client';

import { messages, PageSection } from '@absah/ui';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { pickShortcuts } from '@/lib/home-view';
import { useMenuPrefs } from '@/lib/menu-prefs';
import { visibleMenu } from '@/lib/nav-menu';
import { useStaffMenu } from '@/lib/staff-menu';
import { useWorkspace } from '@/lib/workspace';

const t = messages.home;

/** What the person may open, as the same menu the side column shows. */
function useMenu() {
  const { me, schoolId } = useWorkspace();
  const menu = useStaffMenu();
  const groups = useMemo(() => visibleMenu(menu), [menu]);
  const [prefs] = useMenuPrefs(me.user.id, schoolId);
  return { groups, prefs };
}

/**
 * "Pintasan" (UIX-01 D3): at most six pages, the ones the person pinned in their menu, else the usual ones for their role. The
 * rest is the menu: the side column on a laptop, and "Semua halaman" under this on a phone (a teacher's phone has no side menu, so
 * this page is the way to every page).
 */
export function Shortcuts() {
  const { groups, prefs } = useMenu();
  const items = pickShortcuts(groups, prefs.pinned);
  if (items.length === 0) return null;
  return (
    <PageSection title={t.shortcuts}>
      <nav aria-label={t.shortcutsNav}>
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 xl:grid-cols-6">
          {items.map((item) => (
            <li key={item.key} className="flex">
              <Link
                href={item.href}
                prefetch={false}
                className="card-surface box-border flex min-h-14 w-full min-w-0 items-center gap-3 rounded-ubin border border-transparent bg-kapur-raised px-4 py-3 text-isi-strong text-tinta no-underline hover:bg-papan-soft"
              >
                <item.icon aria-hidden strokeWidth={1.75} className="size-5 shrink-0 text-papan" />
                <span className="min-w-0 break-words">{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </PageSection>
  );
}

/** Every page the person may open, folded away: on a phone (no side menu for teachers) the way to a page that is not a shortcut. */
export function AllPages() {
  const { groups } = useMenu();
  // The list is drawn only once it is opened: a closed list is not a pile of links hidden on the page.
  const [open, setOpen] = useState(false);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="card-surface box-border rounded-kartu border border-transparent bg-kapur-raised p-4 text-tinta lg:hidden">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-body-strong">
        {t.allPages}
        <span className="text-small font-normal text-tinta-muted">{t.allPagesHint}</span>
      </summary>
      {open && (
        <div className="mt-3 flex flex-col gap-4">
          {groups.map((g) => (
            <section key={g.key} className="flex flex-col gap-1">
              {g.title && <p className="m-0 text-small font-bold uppercase text-tinta-muted">{g.title}</p>}
              <ul className="m-0 flex list-none flex-col p-0">
                {g.items.map((item) => (
                  <li key={item.key}>
                    <Link href={item.href} prefetch={false} className="flex min-h-11 items-center gap-3 rounded-md px-2 text-isi text-tinta no-underline hover:bg-papan-soft">
                      <item.icon aria-hidden strokeWidth={1.75} className="size-5 shrink-0 text-tinta-muted" />
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </details>
  );
}
