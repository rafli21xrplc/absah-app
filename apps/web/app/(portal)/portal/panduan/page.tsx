'use client';

import { GuideView, messages, PageMain } from '@absah/ui';
import Link from 'next/link';
import { useCapabilities } from '@/lib/capabilities';
import { portalGuide } from '@/lib/guide';
import { useWorkspace } from '@/lib/workspace';

const t = messages.guide;

/** The portal how-to for a parent or a student. */
export default function PortalPanduanPage() {
  const { hasRole } = useWorkspace();
  const capabilities = useCapabilities();
  const sections = portalGuide({
    parent: hasRole('orang_tua'),
    on: (key) => (key === 'habits.kaih' ? (capabilities[key] ?? 'off') !== 'off' : capabilities[key] === true),
  });
  return (
    <PageMain>
      <Link href="/portal">← Beranda</Link>
      <h1 className="m-0 text-h1">{t.title}</h1>
      <p className="m-0 text-body text-tinta-muted">{t.intro}</p>
      <GuideView sections={sections} linkAs={Link} />
    </PageMain>
  );
}
