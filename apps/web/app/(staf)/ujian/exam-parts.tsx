'use client';

import type { Role } from '@absah/contracts';
import { cx, EmptyState, PageMain } from '@absah/ui';
import { DoorOpen, UserCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { IfCap } from '@/lib/capabilities';
import { useWorkspace } from '@/lib/workspace';
import { LinkTabs } from '../link-tabs';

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

/** One exam's two pages (who may sit, the rooms) as a row of tab links. */
export function PeriodTabs({ periodId }: { periodId: string }) {
  const links = [
    { href: `/ujian/${periodId}`, label: 'Boleh ujian', icon: UserCheck },
    { href: `/ujian/${periodId}/ruang`, label: 'Ruang ujian', icon: DoorOpen },
  ];
  return <LinkTabs label="Halaman ujian" links={links} />;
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
