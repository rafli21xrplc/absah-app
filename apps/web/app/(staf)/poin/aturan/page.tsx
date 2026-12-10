'use client';

import { DataHeader, EmptyState, PageMain, SegmentedControl } from '@absah/ui';
import Link from 'next/link';
import { Suspense, useCallback, useState } from 'react';
import { IfCap } from '@/lib/capabilities';
import { FOLLOWUP_READERS, POINT_MANAGERS, POINT_RULE_READERS } from '@/lib/ksw';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { Rules } from './rules';
import { Thresholds } from './thresholds';

type Part = 'aturan' | 'ambang';

/**
 * Aturan poin and ambang (KSW-01, KSW-03). Rules are read by those who record points, tiers by those who follow up
 * (the API's two lists differ: a guru reads only the rules, a guru BK only the tiers); admin and wakasek write.
 * A rule or tier is switched off, never deleted, because entries and tasks cite it.
 */
function Aturan() {
  const { schoolId, hasRole } = useWorkspace();
  const manage = hasRole(...POINT_MANAGERS);
  const parts: Part[] = [...(hasRole(...POINT_RULE_READERS) ? (['aturan'] as const) : []), ...(hasRole(...FOLLOWUP_READERS) ? (['ambang'] as const) : [])];
  const [params, setParams] = useUrlState();
  const asked = params.get('bagian');
  const part: Part | undefined = parts.find((p) => p === asked) ?? parts[0];
  // Each part reports how many it has, so the switch can say so before the other one is opened.
  const [counts, setCounts] = useState<Record<Part, number | undefined>>({ aturan: undefined, ambang: undefined });
  const countRules = useCallback((n: number) => setCounts((c) => (c.aturan === n ? c : { ...c, aturan: n })), []);
  const countTiers = useCallback((n: number) => setCounts((c) => (c.ambang === n ? c : { ...c, ambang: n })), []);

  return (
    <>
      <div className="flex flex-col gap-2">
        <Link className="self-start text-small font-semibold text-tinta-muted no-underline hover:text-papan" href="/poin">
          ← Poin kesiswaan
        </Link>
        <DataHeader
          title="Aturan poin dan ambang"
          subtitle={manage ? 'Atur apa yang bisa dicatat guru, dan kapan poin pelanggaran memicu tindak lanjut.' : 'Yang dipakai guru saat mencatat poin, dan kapan poin pelanggaran memicu tindak lanjut.'}
        />
      </div>
      {!part ? (
        <EmptyState kind="noAccess" title="Peran Anda tidak membuka aturan poin." />
      ) : (
        <>
          {parts.length > 1 && (
            <SegmentedControl
              label="Bagian"
              value={part}
              onChange={(v) => setParams({ bagian: v === 'aturan' ? null : v })}
              options={[
                { value: 'aturan', label: 'Aturan poin', count: counts.aturan },
                { value: 'ambang', label: 'Ambang', count: counts.ambang },
              ]}
            />
          )}
          {/* Both stay mounted so each count is known before its part is opened; only the open one is shown. */}
          {parts.includes('aturan') && (
            <div hidden={part !== 'aturan'}>
              <Rules schoolId={schoolId} manage={manage} onCount={countRules} />
            </div>
          )}
          {parts.includes('ambang') && (
            <div hidden={part !== 'ambang'}>
              <Thresholds schoolId={schoolId} manage={manage} onCount={countTiers} />
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function AturanPage() {
  return (
    <IfCap
      name="student.points"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Poin kesiswaan belum diaktifkan." />
        </PageMain>
      }
    >
      <PageMain width="full">
        <Suspense>
          <Aturan />
        </Suspense>
      </PageMain>
    </IfCap>
  );
}
