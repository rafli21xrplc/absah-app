'use client';

import type { Role } from '@absah/contracts';
import { EmptyState, PageMain } from '@absah/ui';
import { BarChart3, FilePlus2, ReceiptText, Tags } from 'lucide-react';
import type { ReactNode } from 'react';
import { IfCap } from '@/lib/capabilities';
import { STUDENT_BILLING_MANAGING } from '@/lib/student-billing';
import { useWorkspace } from '@/lib/workspace';
import { LinkTabs, type LinkTab } from '../link-tabs';

const LINKS: (LinkTab & { manage?: boolean })[] = [
  { href: '/tagihan-siswa', label: 'Daftar tagihan', icon: ReceiptText },
  { href: '/tagihan-siswa/rekap', label: 'Rekap pembayaran', icon: BarChart3 },
  { href: '/tagihan-siswa/terbitkan', label: 'Terbitkan tagihan', icon: FilePlus2, manage: true },
  { href: '/tagihan-siswa/jenis', label: 'Jenis tagihan', icon: Tags, manage: true },
];

/** The four Tagihan siswa pages as one row of links; the bendahara moves between them without going back. */
export function BillingNav() {
  const { hasRole } = useWorkspace();
  const manage = hasRole(...STUDENT_BILLING_MANAGING);
  return <LinkTabs label="Tagihan siswa" links={LINKS.filter((l) => manage || !l.manage)} />;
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
