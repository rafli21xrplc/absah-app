'use client';

import type { Role } from '@absah/contracts';
import { cx, EmptyState, PageMain } from '@absah/ui';
import { BarChart3, FilePlus2, ReceiptText, Tags, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { IfCap } from '@/lib/capabilities';
import { STUDENT_BILLING_MANAGING } from '@/lib/student-billing';
import { useWorkspace } from '@/lib/workspace';

const LINKS: { href: string; label: string; icon: LucideIcon; manage?: boolean }[] = [
  { href: '/tagihan-siswa', label: 'Daftar tagihan', icon: ReceiptText },
  { href: '/tagihan-siswa/rekap', label: 'Rekap pembayaran', icon: BarChart3 },
  { href: '/tagihan-siswa/terbitkan', label: 'Terbitkan tagihan', icon: FilePlus2, manage: true },
  { href: '/tagihan-siswa/jenis', label: 'Jenis tagihan', icon: Tags, manage: true },
];

/** The four Tagihan siswa pages as one row of links; the bendahara moves between them without going back. */
export function BillingNav() {
  const path = usePathname();
  const { hasRole } = useWorkspace();
  const manage = hasRole(...STUDENT_BILLING_MANAGING);
  return (
    <nav aria-label="Tagihan siswa" className="-mt-1 overflow-x-auto">
      <ul className="m-0 flex w-max list-none gap-1 rounded-kontrol bg-track p-1">
        {LINKS.filter((l) => manage || !l.manage).map(({ href, label, icon: Icon }) => {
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

/** Capability and role gate shared by the four pages: a plain explanation instead of an empty page. */
export function BillingGate({ roles, who, children }: { roles: Role[]; who: string; children: ReactNode }) {
  const { hasRole } = useWorkspace();
  return (
    <IfCap
      name="student.billing"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Tagihan siswa belum diaktifkan.">
            Admin sekolah bisa menyalakannya di pengaturan fitur.
          </EmptyState>
        </PageMain>
      }
    >
      {hasRole(...roles) ? (
        children
      ) : (
        <PageMain>
          <EmptyState kind="empty" title={`Halaman ini untuk ${who}.`} />
        </PageMain>
      )}
    </IfCap>
  );
}
