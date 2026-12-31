'use client';

import { cx } from '@absah/ui';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export interface LinkTab {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Sibling pages as one row of links; the current one is marked with aria-current. */
export function LinkTabs({ label, links }: { label: string; links: LinkTab[] }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="-mt-1 overflow-x-auto">
      <ul className="m-0 flex w-max list-none gap-1 p-1">
        {links.map(({ href, label: text, icon: Icon }) => {
          const current = path === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? 'page' : undefined}
                className={cx(
                  'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md px-3 text-isi no-underline',
                  current ? 'bg-papan-soft font-semibold text-papan' : 'font-medium text-tinta-muted hover:bg-ubin hover:text-tinta',
                )}
              >
                <Icon aria-hidden strokeWidth={1.75} className="size-4" />
                {text}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
