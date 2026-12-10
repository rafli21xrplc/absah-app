'use client';

import type { Role } from '@absah/contracts';
import { cx, EmptyState, PageMain } from '@absah/ui';
import { DoorOpen, UserCheck } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { IfCap } from '@/lib/capabilities';
import { useWorkspace } from '@/lib/workspace';

/** Capability and role gate shared by the exam pages: a plain explanation instead of an empty page. */
export function ExamGate({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { hasRole } = useWorkspace();
  return (
    <IfCap
      name="exam.enabled"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Ujian belum diaktifkan.">
            Admin sekolah bisa menyalakannya di pengaturan fitur.
          </EmptyState>
        </PageMain>
      }
    >
      {!roles || hasRole(...roles) ? (
        children
      ) : (
        <PageMain>
          <EmptyState kind="empty" title="Halaman ini untuk pimpinan sekolah dan wali kelas." />
        </PageMain>
      )}
    </IfCap>
  );
}

/** One exam's two pages (who may sit, the rooms) as a pill row of links. */
export function PeriodTabs({ periodId }: { periodId: string }) {
  const path = usePathname();
  const links = [
    { href: `/ujian/${periodId}`, label: 'Boleh ujian', icon: UserCheck },
    { href: `/ujian/${periodId}/ruang`, label: 'Ruang ujian', icon: DoorOpen },
  ];
  return (
    <nav aria-label="Halaman ujian" className="-mt-1 overflow-x-auto">
      <ul className="m-0 flex w-max list-none gap-1 rounded-kontrol bg-track p-1">
        {links.map(({ href, label, icon: Icon }) => {
          const current = path === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? 'page' : undefined}
                className={cx(
                  'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md border px-3 text-small font-semibold no-underline lg:min-h-8',
                  current ? 'border-batas-lembut bg-kapur-raised text-papan shadow-aksi' : 'border-transparent text-tinta-muted hover:bg-kapur-raised/60 hover:text-tinta',
                )}
              >
                <Icon aria-hidden strokeWidth={1.75} className="size-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** A checkbox drawn as a card with a title and one line under it (the exam rule toggles). */
export function ToggleCard({ checked, onChange, title, hint, children }: { checked: boolean; onChange: (checked: boolean) => void; title: string; hint: string; children?: ReactNode }) {
  return (
    <div className={cx('box-border flex flex-col gap-3 rounded-md border p-4', checked ? 'border-papan bg-papan-tipis' : 'border-garis bg-kapur-raised')}>
      <label className="flex cursor-pointer items-start gap-3 [&>input]:mt-1 [&>input]:size-4 [&>input]:shrink-0 [&>input]:accent-papan">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="flex flex-col gap-1">
          <span className="text-isi-strong">{title}</span>
          <span className="text-small text-tinta-muted">{hint}</span>
        </span>
      </label>
      {checked && children && <div className="flex flex-col gap-3 pl-7">{children}</div>}
    </div>
  );
}
