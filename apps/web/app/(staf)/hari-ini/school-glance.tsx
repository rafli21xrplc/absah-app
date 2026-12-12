'use client';

import { TodayResponse } from '@absah/contracts';
import { PageSection, percentText, SkeletonRows, StatCard, messages } from '@absah/ui';
import { CircleCheck, ClipboardList, Clock, Hourglass } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { groupToday } from '@/lib/session-clock';

const t = messages.today;

/**
 * V11: what a leader (admin, kepsek, wakasek, piket) sees on "Sesi saya" when they teach nothing today: the school's own
 * day in four cards, from the same /attendance/today?scope=all as "Semua sesi". Silent when it cannot be read: the empty
 * state above already says where to go.
 */
export function SchoolGlance({ schoolId, nowMinutes }: { schoolId: string; nowMinutes: number }) {
  const [data, setData] = useState<TodayResponse | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    api('/attendance/today?scope=all', TodayResponse, { schoolId })
      .then((d) => alive && setData(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [schoolId]);
  const groups = useMemo(() => (data ? groupToday(data.sessions, nowMinutes) : null), [data, nowMinutes]);
  if (failed) return null;
  if (!data || !groups) return <SkeletonRows count={2} />;
  const total = data.sessions.length;
  const done = groups.done.filter((s) => s.status !== 'missed').length;
  const missed = groups.done.length - done;
  const toFill = groups.current.length + groups.unfilled.length;
  return (
    <PageSection title={t.glanceTitle} aside={total === 0 ? t.glanceNoSessions : t.glanceSub}>
      {total > 0 && (
        <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:gap-6 xl:grid-cols-4">
          <li className="flex">
            <StatCard className="flex-1" title={t.statDone} tone="papan" icon={CircleCheck} value={String(done)} unit={t.statOf.replace('{n}', String(total))} note={t.statShare.replace('{pct}', percentText(done / total))} />
          </li>
          <li className="flex">
            <StatCard className="flex-1" title={t.statToFill} tone="telat" icon={Clock} value={String(toFill)} unit={t.sessionsUnit} note={missed > 0 ? t.glanceMissed.replace('{n}', String(missed)) : t.statToFillNote} />
          </li>
          <li className="flex">
            <StatCard
              className="flex-1"
              title={t.statNext}
              tone="izin"
              icon={Hourglass}
              value={String(groups.next.length)}
              unit={t.sessionsUnit}
              note={groups.next[0]?.period ? t.statNextAt.replace('{time}', groups.next[0].period.startsAt.replace(':', '.')) : t.statNoNext}
            />
          </li>
          <li className="flex">
            <StatCard className="flex-1" title={t.statTotal} tone="netral" icon={ClipboardList} value={String(total)} unit={t.sessionsUnit} note={t.statAbsent.replace('{n}', String(groups.done.reduce((n, x) => n + x.counts.absent, 0)))} />
          </li>
        </ul>
      )}
    </PageSection>
  );
}
