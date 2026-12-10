'use client';

import { GuideView, messages, PageMain } from '@absah/ui';
import Link from 'next/link';
import { industryGuide } from '@/lib/guide';

const t = messages.guide;

/** The how-to for an industry supervisor (pembimbing industri). */
export default function DudiPanduanPage() {
  return (
    <PageMain>
      <Link href="/dudi">← Kehadiran</Link>
      <h1 className="m-0 text-h1">{t.title}</h1>
      <p className="m-0 text-body text-tinta-muted">{t.intro}</p>
      <GuideView sections={industryGuide()} linkAs={Link} />
    </PageMain>
  );
}
