'use client';

import { SessionDetail, TodayResponse, type SessionSummary } from '@absah/contracts';
import { Banner, Button, buttonStyles, cx, EmptyState, ErrorState, GreetingHeader, KpiStrip, KpiStripSkeleton, ListBody, ListHeader, ListMain, PageMain, percentText, SegmentedControl, SessionGroup, SessionHero, SessionItem, SkeletonRows, StatCard, messages } from '@absah/ui';
import { CircleCheck, ClipboardList, Clock, Hourglass } from 'lucide-react';
import { SchoolGlance } from './school-glance';
import { metaOf, timeOf, titleOf } from './session-text';
import { AllSessionsList, AllSessionsTable, FILTERS, type AllSessionsView, type Filter, type RowState } from './all-sessions';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { loadFailureOf, type LoadFailure } from '@/lib/load-failure';
import { ALL_SESSIONS_VIEWERS } from '@/lib/attendance';
import { isTransient, offlineStore, QUEUE_CHANGED_EVENT, savedLabel, sessionCacheKey, todayCacheKey } from '@/lib/offline-queue';
import { clockOffset, greetingName, greetingPart, groupToday, minutesOfDay } from '@/lib/session-clock';
import { SESSIONS_SYNCED_EVENT } from '@/lib/sync-sessions';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { NoAccessState, OfflineNotice } from '../load-failure';

const t = messages.today;

const longDate = (date: string) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

const GREETING = { morning: t.greetingMorning, noon: t.greetingNoon, afternoon: t.greetingAfternoon, night: t.greetingNight } as const;

export default function HariIniPage() {
  return (
    <Suspense fallback={<SkeletonRows count={3} />}>
      <HariIniView />
    </Suspense>
  );
}

/**
 * Hari ini / Presensi kelas: what to fill now, what comes next, what is done (PRS-01). The one big action is the session in
 * progress. "Semua sesi" is a flat list page (UIX-02): header, KPI strip on a laptop, tabs, table. "Sesi saya" keeps its cards and only
 * takes the one-line page head on a laptop.
 * Scope, filter, search and page live in the URL.
 */
function HariIniView() {
  const { schoolId, hasRole, me } = useWorkspace();
  const timezone = me.schools.find((x) => x.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const canSeeAll = hasRole(...ALL_SESSIONS_VIEWERS);
  const [params, setParams] = useUrlState();
  const scope: 'mine' | 'all' = canSeeAll && params.get('lingkup') === 'semua' ? 'all' : 'mine';
  const setScope = (v: 'mine' | 'all') => setParams({ lingkup: v === 'all' ? 'semua' : null, status: null, q: null, hal: null });
  const rawFilter = params.get('status');
  const view: AllSessionsView = {
    filter: FILTERS.includes(rawFilter as Filter) ? (rawFilter as Filter) : 'todo',
    query: params.get('q') ?? '',
    page: Number(params.get('hal')) || 1,
  };
  const onView = (patch: Partial<AllSessionsView>) =>
    setParams({
      ...(patch.filter !== undefined ? { status: patch.filter === 'todo' ? null : patch.filter } : {}),
      ...(patch.query !== undefined ? { q: patch.query } : {}),
      ...(patch.page !== undefined ? { hal: patch.page > 1 ? String(patch.page) : null } : {}),
    });
  const [data, setData] = useState<TodayResponse | null>(null);
  /** Why the list could not be read and no copy was on the phone: refused, no signal, or broken (UI-KEADAAN-01). */
  const [error, setError] = useState<LoadFailure | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** Set while the list comes from the phone's copy (no signal). */
  const [copyFrom, setCopyFrom] = useState<string | null>(null);
  /** Server time minus the phone's clock, from the Date header of the last answer. */
  const [offset, setOffset] = useState(0);
  const [tick, setTick] = useState(() => Date.now());
  /** Sessions this teacher filled without signal that are still on the phone: they say "Menunggu dikirim" until they are at the school. */
  const [waitingIds, setWaitingIds] = useState<ReadonlySet<string>>(new Set());
  const userId = me.user.id;

  useEffect(() => {
    const read = () => void offlineStore().queue(userId).then((q) => setWaitingIds(new Set(q.map((i) => i.sessionId))));
    read();
    window.addEventListener(QUEUE_CHANGED_EVENT, read);
    return () => window.removeEventListener(QUEUE_CHANGED_EVENT, read);
  }, [userId]);

  // A lesson starts and ends on the minute, so look at the clock again every 30 seconds.
  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!schoolId) return;
    const store = offlineStore();
    const load = () =>
      api(`/attendance/today?scope=${scope}`, TodayResponse, {
        schoolId,
        // TODO(contract): the API sends no server time. The Date header of this very answer stands in until TodayResponse has `serverNow`.
        onResponse: (res) => {
          const o = clockOffset(res.headers.get('date'), Date.now());
          if (o !== null) setOffset(o);
        },
      })
        .then((d) => {
          setData(d);
          setCopyFrom(null);
          setError(null);
          setTick(Date.now());
          void store.keep(todayCacheKey(schoolId, scope), d);
          // Keep the sessions the user can still fill on the phone, so they open and can be filled without signal (PRS-08).
          for (const s of d.sessions.filter((x) => x.status === 'open' && x.canFill).slice(0, 12)) {
            // Warm the page shell too (the service worker keeps it), so the screen opens without signal.
            void fetch(`/sesi/${s.id}`, { headers: { 'x-absah-warm': '1' } }).catch(() => undefined);
            void api(`/sessions/${s.id}`, SessionDetail, { schoolId })
              .then((detail) => store.keep(sessionCacheKey(schoolId, s.id), detail))
              .catch(() => undefined);
          }
        })
        .catch(async (err: unknown) => {
          const copy = isTransient(err) ? await store.cached(todayCacheKey(schoolId, scope)) : null;
          const parsed = TodayResponse.safeParse(copy?.value);
          if (copy && parsed.success) {
            setData(parsed.data);
            setCopyFrom(savedLabel(copy.savedAt, timezone));
          } else setError(loadFailureOf(err));
        });
    void load();
    window.addEventListener(SESSIONS_SYNCED_EVENT, load);
    return () => window.removeEventListener(SESSIONS_SYNCED_EVENT, load);
  }, [schoolId, scope, timezone, attempt]);

  const nowMinutes = minutesOfDay(new Date(tick + offset), timezone);
  const waiting = useMemo(() => data?.sessions.filter((s) => waitingIds.has(s.id)) ?? [], [data, waitingIds]);
  const groups = useMemo(() => (data ? groupToday(data.sessions.filter((s) => !waitingIds.has(s.id)), nowMinutes) : null), [data, nowMinutes, waitingIds]);

  const showHero = scope === 'mine';
  const hero = showHero ? groups?.current[0] : undefined;
  const inProgress = showHero ? [] : (groups?.current ?? []);
  const toFill = [...(showHero ? (groups?.current.slice(1) ?? []) : []), ...(groups?.unfilled ?? [])];
  const link = (s: SessionSummary) => `/sesi/${s.id}`;
  const showTeacher = scope === 'all';
  const empty = data?.sessions.length === 0;
  const doneCount = groups?.done.filter((s) => s.status !== 'missed').length ?? 0;
  const missedCount = groups?.done.filter((s) => s.status === 'missed').length ?? 0;
  const fillCount = (hero ? 1 : 0) + inProgress.length + toFill.length;
  const nextGroup =
    groups && groups.next.length > 0 ? (
      <SessionGroup title={t.next}>
        {groups.next.map((s) => (
          <SessionItem key={s.id} variant="next" time={timeOf(s)} title={titleOf(s)} meta={metaOf(s, showTeacher)} href={link(s)} linkAs={Link} />
        ))}
      </SessionGroup>
    ) : null;
  const doneGroup =
    groups && groups.done.length > 0 ? (
      <SessionGroup title={t.done}>
        {groups.done.map((s) => (
          <SessionItem
            key={s.id}
            variant={s.status === 'missed' ? 'missed' : s.status === 'locked' ? 'locked' : 'done'}
            time={timeOf(s)}
            title={titleOf(s)}
            meta={metaOf(s, showTeacher)}
            href={link(s)}
            linkAs={Link}
          />
        ))}
      </SessionGroup>
    ) : null;
  const mainEmpty = waiting.length === 0 && !hero && inProgress.length === 0 && toFill.length === 0;
  const total = data?.sessions.length ?? 0;
  const allRows = useMemo<{ session: SessionSummary; state: RowState }[]>(
    () =>
      groups
        ? [
            ...waiting.map((session) => ({ session, state: 'waiting' as const })),
            ...groups.current.map((session) => ({ session, state: 'now' as const })),
            ...groups.unfilled.map((session) => ({ session, state: 'fill' as const })),
            ...groups.next.map((session) => ({ session, state: 'next' as const })),
            ...groups.done.map((session) => ({ session, state: session.status === 'missed' ? ('missed' as const) : session.status === 'locked' ? ('locked' as const) : ('done' as const) })),
          ]
        : [],
    [groups, waiting],
  );
  const table = scope === 'all';
  const filled = doneCount + waiting.length;
  const figures = groups
    ? [
        { key: 'done', label: t.statDone, tone: 'papan' as const, icon: CircleCheck, value: String(filled), unit: t.statOf.replace('{n}', String(total)), note: total > 0 ? t.statShare.replace('{pct}', percentText(filled / total)) : t.statNoNext },
        { key: 'fill', label: t.statToFill, tone: 'telat' as const, icon: Clock, value: String(fillCount), unit: t.sessionsUnit, note: missedCount > 0 ? t.statMissed.replace('{n}', String(missedCount)) : t.statToFillNote },
        { key: 'next', label: t.statNext, tone: 'izin' as const, icon: Hourglass, value: String(groups.next.length), unit: t.sessionsUnit, note: groups.next[0]?.period ? t.statNextAt.replace('{time}', groups.next[0].period.startsAt.replace(':', '.')) : t.statNoNext },
        {
          key: 'total',
          label: t.statTotal,
          tone: 'netral' as const,
          icon: ClipboardList,
          value: String(total),
          unit: t.sessionsUnit,
          note: waiting.length > 0 ? t.statWaiting.replace('{n}', String(waiting.length)) : t.statAbsent.replace('{n}', String(groups.done.reduce((n, x) => n + x.counts.absent, 0))),
        },
      ]
    : [];
  const scopeControl = canSeeAll ? (
    <div>
      <SegmentedControl
        label={t.scope}
        value={scope}
        onChange={setScope}
        options={[
          { value: 'mine', label: t.scopeMine },
          { value: 'all', label: t.scopeAll },
        ]}
      />
    </div>
  ) : null;

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };
  // The phone's copy has its own banner (with the time); without a copy the plain "Tanpa sinyal" goes above the page head.
  const offlineBanner = copyFrom ? <Banner kind="offline">{t.offline.replace('{time}', copyFrom)}</Banner> : null;
  const signal = copyFrom ? null : <OfflineNotice failed={error === 'offline'} hasData={data !== null} onRetry={retry} />;
  const failure = error === 'error' ? (
    <ErrorState title={t.errorTitle} onRetry={retry}>
      {t.errorBody}
    </ErrorState>
  ) : null;

  if (error === 'noAccess') {
    return (
      <ListMain>
        <ListHeader title={t.pageTitle} />
        <ListBody>
          <NoAccessState title={messages.loadFailure.noAccessToday} />
        </ListBody>
      </ListMain>
    );
  }

  if (table) {
    return (
      <ListMain>
        {signal}
        {offlineBanner && <ListBody>{offlineBanner}</ListBody>}
        <ListHeader title={t.pageTitle} meta={data ? <time>{longDate(data.schoolDate)}</time> : null} actions={scopeControl} />
        {failure && <ListBody>{failure}</ListBody>}
        {!data && !error && (
          <>
            <div className="hidden lg:block">
              <KpiStripSkeleton count={4} />
            </div>
            <ListBody>
              <SkeletonRows count={3} />
            </ListBody>
          </>
        )}
        {empty && (
          <ListBody>
            <EmptyState bare kind="offDay" title={t.emptyAll} tips={[t.tipSessions]}>
              {t.emptyAllBody}
            </EmptyState>
          </ListBody>
        )}
        {groups && !empty && (
          <>
            {/* No figures on a phone: this page had none there (L13). */}
            <KpiStrip label={t.summary} items={figures} className="hidden lg:block" />
            <div className="hidden lg:block">
              <AllSessionsTable rows={allRows} view={view} onView={onView} />
            </div>
            <div className="lg:hidden">
              <AllSessionsList rows={allRows} view={view} onView={onView} />
            </div>
          </>
        )}
      </ListMain>
    );
  }

  return (
    <PageMain width="xl">
      {signal}
      {/* The teacher's screen on a phone is unchanged. From 1024 px only the head takes the one-line form of the other pages. */}
      <div className="flex flex-wrap items-end justify-between gap-3 lg:-mx-8 lg:-mt-6 lg:box-border lg:min-h-14 lg:items-center lg:border-b lg:border-hairline lg:px-8 lg:py-1">
        <GreetingHeader bar date={data ? longDate(data.schoolDate) : ''} greeting={`${GREETING[greetingPart(nowMinutes)]}, ${greetingName(me.user.name)}`} />
        {scopeControl}
      </div>
      {offlineBanner}
      {failure}
      {!data && !error && <SkeletonRows count={3} />}
      {/* V11: nothing to teach today is not a dead end. A leader gets the way to every session and the school's day at a
          glance; a teacher gets where the schedule comes from and the pages they still use today. */}
      {empty && scope === 'mine' && (
        <EmptyState
          kind="offDay"
          title={t.noTeachTitle}
          action={
            canSeeAll ? (
              <Button onClick={() => setScope('all')}>{t.seeAllSessions}</Button>
            ) : (
              <Link href="/izin" className={cx(buttonStyles({ variant: 'primary' }), 'no-underline')}>
                {t.openLeave}
              </Link>
            )
          }
          secondaryAction={
            <Link href={canSeeAll ? '/rekap' : '/jurnal'} className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')}>
              {canSeeAll ? t.openRecap : t.openJournal}
            </Link>
          }
          tips={canSeeAll ? [t.tipSessions] : [t.tipSchedule, t.tipSubstitute]}
        >
          {canSeeAll ? t.noTeachManagerBody : t.noTeachTeacherBody}
        </EmptyState>
      )}
      {empty && scope === 'mine' && canSeeAll && schoolId && <SchoolGlance schoolId={schoolId} nowMinutes={nowMinutes} />}
      {data && !empty && groups && (
        // Laptop only: on a phone the teacher's screen stays one decision (the card in progress).
        <ul aria-label={t.summary} className="m-0 hidden list-none grid-cols-2 gap-6 p-0 lg:grid xl:grid-cols-4">
          {figures.map((f) => (
            <li key={f.key} className="flex">
              <StatCard className="flex-1" title={f.label} tone={f.tone} icon={f.icon} value={f.value} unit={f.unit} note={f.note} />
            </li>
          ))}
        </ul>
      )}
      {/* The teacher's own day: what to do now on the left, what comes and what is done on the right (3 to 2). When nothing is
          left to do, the two lists share the width instead of leaving the left empty. 24 px between columns (W6). */}
      <div className={cx('grid grid-cols-1 items-start gap-4 lg:gap-6', mainEmpty ? 'lg:grid-cols-2' : 'lg:grid-cols-[3fr_2fr]')}>
        {!mainEmpty && (
          <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
            {waiting.length > 0 && (
              <SessionGroup title={t.waitingGroup}>
                {waiting.map((s) => (
                  <SessionItem key={s.id} variant="waiting" time={timeOf(s)} title={titleOf(s)} meta={metaOf(s, showTeacher)} href={link(s)} linkAs={Link} />
                ))}
              </SessionGroup>
            )}
            {hero && <SessionHero time={timeOf(hero)} title={titleOf(hero)} meta={metaOf(hero, false)} href={link(hero)} actionLabel={`${t.fill} ${titleOf(hero)}`} linkAs={Link} />}
            {inProgress.length > 0 && (
              <SessionGroup title={t.current}>
                {inProgress.map((s) => (
                  <SessionItem key={s.id} variant="unfilled" time={timeOf(s)} title={titleOf(s)} meta={metaOf(s, showTeacher)} href={link(s)} linkAs={Link} />
                ))}
              </SessionGroup>
            )}
            {toFill.length > 0 && (
              <SessionGroup title={t.unfilled}>
                {toFill.map((s) => (
                  <SessionItem key={s.id} variant="unfilled" time={timeOf(s)} title={titleOf(s)} meta={metaOf(s, showTeacher)} href={link(s)} linkAs={Link} />
                ))}
              </SessionGroup>
            )}
          </div>
        )}
        {mainEmpty ? (
          <>
            {nextGroup}
            {doneGroup}
          </>
        ) : (
          <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
            {nextGroup}
            {doneGroup}
          </div>
        )}
      </div>
    </PageMain>
  );
}
