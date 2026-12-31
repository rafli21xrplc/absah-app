'use client';

import { LeaveRequestList, TodayResponse, TppkMemberList } from '@absah/contracts';
import { BoardSection, buttonStyles, Chip, cx, ErrorState, IconChip, ListCardList, ListCardRow, messages, SkeletonRows } from '@absah/ui';
import { CalendarCheck, CircleCheck, CircleDashed, Clock, FileText, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { api } from '@/lib/api';
import { ALL_SESSIONS_VIEWERS } from '@/lib/attendance';
import { homeNow, mineToday, needsView, oldestPending, schoolToday, tppkRows } from '@/lib/home-view';
import { useCapability } from '@/lib/capabilities';
import { agoLabel, LEAVE_STAFF } from '@/lib/leave';
import { useServerClock } from '@/lib/server-clock';
import { useWorkspace } from '@/lib/workspace';

const t = messages.home;
const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
const dotted = (hhmm: string) => hhmm.replace(':', '.');

type Load<T> = { status: 'loading' } | { status: 'off' } | { status: 'ok'; data: T } | { status: 'error' };

/** One answer of the API for the home page: off (the person may not ask), loading, ok or error. A failure stays this source's own. */
function useLoad<S extends z.ZodType>(
  enabled: boolean,
  path: string,
  schema: S,
  schoolId: string | null,
  attempt: number,
  onResponse?: (res: Response) => void,
): Load<z.infer<S>> {
  const [state, setState] = useState<Load<z.infer<S>>>({ status: 'loading' });
  useEffect(() => {
    if (!enabled || !schoolId) return;
    let alive = true;
    api(path, schema, { schoolId, ...(onResponse ? { onResponse } : {}) })
      .then((data) => alive && setState({ status: 'ok', data }))
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, [enabled, path, schema, schoolId, attempt, onResponse]);
  return enabled ? state : { status: 'off' };
}

/** `stabilo` only for the one thing to do now; every other row stays soft. */
const link = (href: string, label: string, aria: string, variant: 'soft' | 'stabilo' = 'soft') => (
  <Link href={href} aria-label={aria} className={cx(buttonStyles({ variant, size: '40' }), 'whitespace-nowrap no-underline max-lg:min-h-11')}>
    {label}
  </Link>
);

/**
 * "Perlu tindakan" (UIX-01 D3): what is waiting for this person, by role, in one card: the session to fill (or the next one), the
 * sessions of the whole school still open for those who watch it, the izin waiting for those who decide, a TPPK team that is too
 * small for its admin. Every row has one action; a source that fails says so and can be tried again without hiding the others.
 */
export function NeedsAction() {
  const { schoolId, hasRole, isAdmin, me } = useWorkspace();
  const timezone = me.schools.find((x) => x.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [attempt, setAttempt] = useState(0);
  // Which session is "now" is decided by the SERVER's clock (the Date header of the answers), like /hari-ini: a phone whose clock is
  // off must not name another session than the page this row leads to (UIX-01 A2).
  const { deviceMs, offsetMs, onResponse } = useServerClock();
  const canSeeAll = hasRole(...ALL_SESSIONS_VIEWERS);
  const decidesLeave = hasRole(...LEAVE_STAFF);

  const mine = useLoad(true, '/attendance/today?scope=mine', TodayResponse, schoolId, attempt, onResponse);
  const school = useLoad(canSeeAll, '/attendance/today?scope=all', TodayResponse, schoolId, attempt, onResponse);
  const leave = useLoad(decidesLeave, '/leave-requests?status=pending', LeaveRequestList, schoolId, attempt);
  // Only a school with TPPK has a team to ask about; a failure here is not shown (the other rows matter more).
  const tppkOn = useCapability('student.tppk') === true;
  const team = useLoad(tppkOn, '/tppk/members', TppkMemberList, schoolId, attempt);
  // TODO(contract): docs/adr/0001-jumlah-laporan-tppk-tanpa-audit.md. The count of new reports will come from `viewer` in this same
  // answer. The home page never reads the report list: the API audits every read of it.

  const now = homeNow(deviceMs, offsetMs, timezone);
  const nowMinutes = now.minutes;
  const rows = useMemo(() => {
    const out: ReactNode[] = [];
    if (mine.status === 'ok') {
      const sessions = mine.data.sessions;
      const day = mineToday(sessions, nowMinutes);
      const next = day.primary;
      if (next) {
        const s = next.session;
        const name = s.subject ? `${s.owner.name} · ${s.subject.name}` : s.owner.name;
        const when = s.period ? `${fill(t.periodN, { n: s.period.number })} · ${dotted(s.period.startsAt)}–${dotted(s.period.endsAt)}` : messages.today.daily;
        out.push(
          <ListCardRow
            key="mine"
            lead={<IconChip icon={next.kind === 'fill' ? Clock : CalendarCheck} tone={next.kind === 'fill' ? 'telat' : 'papan'} />}
            title={name}
            tags={next.kind === 'fill' ? <Chip tone="telat" icon={Clock}>{t.unfilled}</Chip> : <Chip tone="papan">{t.next}</Chip>}
            detail={next.kind === 'fill' ? fill(t.nextDetail, { when, n: s.counts.students }) : `${fill(t.startsAt, { time: s.period ? dotted(s.period.startsAt) : '' })} · ${fill(t.nextDetail, { when, n: s.counts.students })}`}
            end={link(`/sesi/${s.id}`, next.kind === 'fill' ? t.fill : messages.today.view, `${next.kind === 'fill' ? t.fill : messages.today.view} ${name}`, next.kind === 'fill' ? 'stabilo' : 'soft')}
          />,
        );
      }
      // A session nobody filled is never "done" and never counted as present: say it, and lead to where a correction is asked (V2).
      if (day.missed.length > 0) {
        const only = day.missed.length === 1 ? day.missed[0] : undefined;
        const onlyName = only ? (only.subject ? `${only.owner.name} · ${only.subject.name}` : only.owner.name) : '';
        out.push(
          <ListCardRow
            key="mine-missed"
            lead={<IconChip icon={CircleDashed} tone="alpa" />}
            title={fill(t.mineMissed, { n: day.missed.length })}
            tags={<Chip tone="alpa" icon={CircleDashed}>{messages.today.rowMissed}</Chip>}
            detail={t.mineMissedDetail}
            end={only ? link(`/sesi/${only.id}`, messages.today.view, `${messages.today.view} ${onlyName}`) : link('/hari-ini', t.mineMissedSee, t.mineMissedSee)}
          />,
        );
      }
      if (!next && day.missed.length === 0) {
        if (day.allFilled) {
          out.push(
            <ListCardRow
              key="mine"
              lead={<IconChip icon={CircleCheck} tone="papan" />}
              title={t.allMineDone}
              detail={fill(t.allMineDoneDetail, { n: day.total })}
              end={link('/hari-ini', t.openToday, t.openToday)}
            />,
          );
        } else if (day.total === 0 && !canSeeAll) {
          out.push(
            <ListCardRow key="mine" lead={<IconChip icon={CalendarCheck} tone="izin" />} title={t.noTeach} detail={t.noTeachDetail} end={link('/hari-ini', t.openToday, t.openToday)} />,
          );
        }
      }
    }
    if (school.status === 'ok') {
      // The same grouping as /hari-ini: "perlu diisi" here is the figure of that page, and sessions that have not started are no alarm (V4).
      const { needFill, notStarted, missed, total } = schoolToday(school.data.sessions, nowMinutes);
      if (needFill + missed > 0) {
        const detail = [fill(t.schoolOpenDetail, { total }), notStarted > 0 ? fill(t.schoolNotStarted, { n: notStarted }) : '', missed > 0 && needFill > 0 ? fill(t.schoolMissed, { n: missed }) : '']
          .filter(Boolean)
          .join(' · ');
        out.push(
          <ListCardRow
            key="school"
            lead={<IconChip icon={Clock} tone="telat" />}
            title={needFill > 0 ? fill(t.schoolOpen, { n: needFill }) : fill(t.schoolMissedOnly, { n: missed })}
            detail={detail}
            end={link(needFill > 0 ? '/hari-ini?lingkup=semua' : '/hari-ini?lingkup=semua&status=done', t.schoolSee, t.schoolSee)}
          />,
        );
      }
    }
    if (leave.status === 'ok' && leave.data.items.some((l) => l.status === 'pending')) {
      const waiting = leave.data.items.filter((l) => l.status === 'pending');
      const oldest = oldestPending(waiting);
      out.push(
        <ListCardRow
          key="leave"
          lead={<IconChip icon={FileText} tone="izin" />}
          title={fill(t.leaveWaiting, { n: waiting.length })}
          {...(oldest ? { detail: fill(t.leaveOldest, { when: agoLabel(oldest.createdAt, now.ms) }) } : {})}
          end={link('/izin', t.leaveReview, t.leaveReview)}
        />,
      );
    }
    for (const row of tppkRows({ enabled: tppkOn, isAdmin, team: team.status === 'ok' ? team.data : null })) {
      out.push(
        <ListCardRow
          key="tppk-team"
          lead={<IconChip icon={ShieldAlert} tone="alpa" />}
          title={row.empty ? t.tppkNone : fill(t.tppkTeam, { n: row.minimum })}
          detail={row.empty ? t.tppkNoneDetail : fill(t.tppkTeamDetail, { n: row.minimum })}
          end={link('/tppk/tim', t.tppkTeamAction, t.tppkTeamAction)}
        />,
      );
    }
    return out;
  }, [mine, school, leave, team, tppkOn, nowMinutes, now.ms, canSeeAll, isAdmin]);

  const sources = [mine, school, leave].filter((s) => s.status !== 'off');
  // The TPPK team counts for "loading" too (so its row does not pop in after the others), but its failure is not shown.
  const loading = [...sources, team].some((s) => s.status === 'loading');
  const failed = sources.filter((s) => s.status === 'error').length;
  const retry = () => setAttempt((n) => n + 1);

  // The rows appear together, once every source has answered: rows that arrive one by one push the shortcuts down again and again (S4).
  const view = needsView({ loading, rows: rows.length, failed });
  return (
    <BoardSection title={t.needTitle} subtitle={t.needSubtitle} state="ready">
      {view === 'loading' ? (
        <div className="min-h-36">
          <SkeletonRows count={2} />
        </div>
      ) : view === 'rows' ? (
        <div className="min-h-36">
          <ListCardList label={t.needTitle}>{rows}</ListCardList>
        </div>
      ) : view === 'error' ? (
        <ErrorState headingLevel="h3" title={t.needErrorAll} onRetry={retry} retryLabel={t.reload} className="min-h-36">
          {t.needErrorBody}
        </ErrorState>
      ) : (
        <div className="flex min-h-36 flex-col items-start justify-center gap-2">
          <p className="m-0 flex items-center gap-2 text-isi-strong text-tinta">
            <CircleCheck aria-hidden strokeWidth={1.75} className="size-5 text-hadir" />
            {t.needEmpty}
          </p>
          <p className="m-0 text-small text-tinta-muted">{t.needEmptyBody}</p>
          <Link href="/hari-ini" className={cx(buttonStyles({ variant: 'soft', size: '40' }), 'no-underline max-lg:min-h-11')}>
            {t.openToday}
          </Link>
        </div>
      )}
      {view === 'rows' && failed > 0 && (
        <p role="status" className="m-0 flex flex-wrap items-center gap-2 text-small text-tinta-muted">
          {t.needError}. {t.needErrorBody}
          <button type="button" onClick={retry} className="cursor-pointer border-0 bg-transparent p-0 text-small font-bold text-papan">
            {t.reload}
          </button>
        </p>
      )}
    </BoardSection>
  );
}
