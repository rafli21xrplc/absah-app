'use client';

import { GuideView, messages, PageHeader, PageMain } from '@absah/ui';
import Link from 'next/link';
import { useMemo } from 'react';
import { useCapabilities } from '@/lib/capabilities';
import { GLOSSARY, staffGuide } from '@/lib/guide';
import { menuContext } from '@/lib/nav-menu';
import { useWorkspace } from '@/lib/workspace';

const t = messages.guide;

/** How to do the daily work, step by step; only the tasks this person's menu offers. */
export default function PanduanPage() {
  const { roles } = useWorkspace();
  const capabilities = useCapabilities();
  const sections = useMemo(() => staffGuide(menuContext(roles, capabilities)), [roles, capabilities]);
  return (
    <PageMain width="full">
      <PageHeader title={t.title} meta={t.intro} />
      <GuideView sections={sections} glossary={GLOSSARY} linkAs={Link} />
    </PageMain>
  );
}
