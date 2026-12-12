'use client';

import { GuideView, messages, PageHeader, PageMain } from '@absah/ui';
import Link from 'next/link';
import { useMemo } from 'react';
import { GLOSSARY, staffGuide } from '@/lib/guide';
import { useStaffMenu } from '@/lib/staff-menu';

const t = messages.guide;

/** How to do the daily work, step by step; only the tasks this person's menu offers. */
export default function PanduanPage() {
  const menu = useStaffMenu();
  const sections = useMemo(() => staffGuide(menu), [menu]);
  return (
    <PageMain width="full">
      <PageHeader title={t.title} meta={t.intro} />
      <GuideView sections={sections} glossary={GLOSSARY} linkAs={Link} />
    </PageMain>
  );
}
