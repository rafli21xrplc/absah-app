'use client';

import { GateToday, type Arrival } from '@absah/contracts';
import {
  Avatar,
  Banner,
  Button,
  buttonStyles,
  cx,
  EmptyState,
  ErrorState,
  IconButton,
  KpiStrip,
  KpiStripSkeleton,
  ListBody,
  ListHeader,
  ListMain,
  ListSection,
  ListToolbar,
  messages,
  PageColumns,
  SearchBox,
  SegmentedControl,
  Select,
  SkeletonRows,
  SummaryBlock,
  type KpiItem,
} from '@absah/ui';
import { LayoutGrid, RefreshCw, ScanLine } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { ARRIVAL_RECORDERS, classNamesOf, inMissingView, KIOSK_MANAGERS, lateLabel, matchesStudent, minutesLate, missingCounts, MISSING_VIEWS, timeIn, type MissingView } from '@/lib/gate';
import { loadFailureOf, type LoadFailure } from '@/lib/load-failure';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { NoAccessState, OfflineNotice } from '../load-failure';
import { ManualArrival, fill } from './manual-arrival';
import { MissingList } from './missing-list';

type Student = GateToday['notArrived'][number];
const t = messages.gatePage;
const VIEW_LABELS: Record<MissingView, string> = { dicari: t.viewChase, izin: t.viewExcused, semua: t.viewAll };
/** Piket keep this open in the morning: the lists refresh by themselves while the tab is visible. */
const REFRESH_MS = 30_000;
const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');

/** Piket at the gate: who is late, who is not in yet, and manual arrivals with a reason (GRB-05/06). UIX-02: a flat list page. */
function Gerbang() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const recorder = hasRole(...ARRIVAL_RECORDERS);
  const [params, setParams] = useUrlState();
  const view: MissingView = MISSING_VIEWS.find((v) => v === params.get('tampil')) ?? 'dicari';
  const rombel = params.get('rombel') ?? '';
  // Names stay in the page, never in the address.
  const [query, setQuery] = useState('');
  const [today, setToday] = useState<{ data: GateToday; at: number } | null>(null);
  /** The last read failed: with data on screen they stay (and say they may be old), without data there is nothing to count. */
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  const [open, setOpen] = useState<Student | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!schoolId) return;
    let alive = true;
    const fetchNow = () => {
      setLoading(true);
      api('/gate/today', GateToday, { schoolId })
        .then((data) => {
          if (!alive) return;
          setToday({ data, at: Date.now() });
          setFailure(null);
        })
        .catch((err: unknown) => alive && setFailure(loadFailureOf(err)))
        .finally(() => alive && setLoading(false));
    };
    fetchNow();
    const timer = setInterval(() => document.visibilityState === 'visible' && fetchNow(), REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [schoolId, reloads]);

  const recorded = (arrival: Arrival) => {
    setOpen(null);
    setNotice(fill(t.recorded, { name: arrival.name, time: timeIn(timezone, arrival.arrivedAt), late: arrival.outcome === 'late' ? t.recordedLate : '' }));
    setReloads((n) => n + 1);
  };
  const retry = () => {
    setFailure(null);
    setReloads((n) => n + 1);
  };

  const data = today?.data ?? null;
  const missing = data?.notArrived ?? [];
  const counts = missingCounts(missing);
  const classes = classNamesOf(missing);
  const needle = query.trim();
  const rows = missing.filter((s) => inMissingView(s, view) && (!rombel || s.className === rombel) && matchesStudent(s, query));
  const inView = missing.filter((s) => inMissingView(s, view));
  const lateAfter = data?.lateAfter.replace(':', '.') ?? '';

  const actions = (
    <>
      <Link className={linkButton} href="/gerbang/papan">
        <LayoutGrid aria-hidden strokeWidth={1.75} className="size-4" /> {t.board}
      </Link>
      {hasRole(...KIOSK_MANAGERS) && (
        <Link className={linkButton} href="/gerbang/kios">
          <ScanLine aria-hidden strokeWidth={1.75} className="size-4" /> {t.kiosks}
        </Link>
      )}
    </>
  );

  if (failure === 'noAccess') {
    return (
      <ListMain>
        <ListHeader title={t.title} />
        <NoAccessState title={t.noAccess} />
      </ListMain>
    );
  }

  const figures: KpiItem[] = data
    ? [
        { key: 'arrived', label: t.arrived, value: data.counts.arrived, unit: fill(t.arrivedUnit, { n: data.counts.students }), note: fill(t.onTime, { n: data.counts.arrived - data.counts.late }) },
        { key: 'late', label: t.late, value: data.counts.late, unit: t.students, note: fill(t.lateNote, { time: lateAfter }) },
        {
          key: 'missing',
          label: t.missing,
          value: data.counts.notArrived,
          unit: t.students,
          parts: [
            { label: t.toChase, value: counts.dicari },
            { label: t.excused, value: counts.izin },
          ],
        },
      ]
    : [];

  const empty = (
    <EmptyState
      bare
      headingLevel="h3"
      kind={missing.length === 0 ? 'done' : needle || rombel ? 'search' : 'done'}
      title={missing.length === 0 ? t.allIn : needle || rombel ? t.noMatch : view === 'dicari' ? t.onlyExcused : t.noneExcused}
      action={
        missing.length === 0 ? undefined : needle || rombel ? (
          <Button
            variant="secondary"
            onClick={() => {
              setQuery('');
              setParams({ rombel: null });
            }}
          >
            {t.clearSearch}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setParams({ tampil: 'semua' })}>
            {t.showAll}
          </Button>
        )
      }
    />
  );

  return (
    <ListMain>
      <OfflineNotice failed={failure === 'offline'} hasData={data !== null} onRetry={retry} />
      <ListHeader
        title={t.title}
        meta={
          <>
            <span>{data ? `${t.today} · ${fill(t.lateRule, { time: lateAfter })}` : t.today}</span>
            {today && (
              <span className="flex items-center gap-2" title={t.auto}>
                {fill(t.updated, { time: timeIn(timezone, new Date(today.at).toISOString()) })}
                <IconButton variant="secondary" className="lg:size-8" label={t.reload} disabled={loading} onClick={() => setReloads((n) => n + 1)} icon={<RefreshCw strokeWidth={1.75} className="size-4" />} />
              </span>
            )}
          </>
        }
        actions={actions}
      />

      {/* The same shape while loading, and nothing while the read failed: no data has no numbers, not zeros. */}
      {data ? <KpiStrip label={t.summary} items={figures} /> : !failure && <KpiStripSkeleton count={3} />}

      <PageColumns
        flat
        aside={
          data ? (
            <SummaryBlock title={t.lateTitle} aside={fill(t.countOf, { n: data.late.length, m: data.counts.arrived })}>
              {data.late.length === 0 ? (
                <p className="m-0 text-small text-tinta-muted">{t.lateNone}</p>
              ) : (
                <ul aria-label={t.lateTitle} className="m-0 flex list-none flex-col p-0">
                  {data.late.map((a) => (
                    <li key={a.enrollmentId} aria-label={fill(t.lateRowLabel, { name: a.name })} className="flex items-start gap-3 border-b border-hairline py-2 last:border-b-0">
                      <Avatar name={a.name} seed={a.enrollmentId} size={30} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-semibold">{a.name}</span>
                        <span className="text-small text-tinta-muted">
                          {a.className} · {a.method === 'manual' ? fill(t.lateBy, { reason: a.reason ?? '' }) : t.lateCard}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end text-small tabular-nums">
                        <span className="font-semibold">{timeIn(timezone, a.arrivedAt)}</span>
                        <span className="text-tinta-muted">+{lateLabel(minutesLate(timezone, a.arrivedAt, data.lateAfter))}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </SummaryBlock>
          ) : null
        }
      >
        <ListSection title={t.listTitle}>
          {(data || !failure) && (
            <SegmentedControl
              variant="underline"
              label={t.show}
              value={view}
              onChange={(v) => setParams({ tampil: v === 'dicari' ? null : v })}
              options={MISSING_VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v], ...(data ? { count: counts[v] } : {}) }))}
            />
          )}
          {(data || !failure) && (
            <ListToolbar>
              <SearchBox label={t.searchLabel} placeholder={t.search} value={query} onChange={setQuery} className="w-full sm:w-72" />
              {classes.length > 1 && (
                <label className="flex min-w-0 items-center gap-2 text-small text-tinta-muted">
                  <span className="max-sm:sr-only">{t.classLabel}</span>
                  <Select value={rombel} onChange={(e) => setParams({ rombel: e.target.value || null })}>
                    <option value="">{t.allClasses}</option>
                    {classes.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
              {data && <span className="text-small tabular-nums text-tinta-muted">{fill(t.countOf, { n: rows.length, m: inView.length })}</span>}
            </ListToolbar>
          )}

          {(notice || failure === 'error' || (!data && !failure)) && (
            <ListBody>
              {notice && (
                <Banner kind="info" title={t.saved}>
                  {notice}
                </Banner>
              )}
              {failure === 'error' && data && <Banner kind="error">{t.staleError}</Banner>}
              {failure === 'error' && !data && (
                <ErrorState headingLevel="h3" title={t.errorTitle} onRetry={retry}>
                  {t.errorBody}
                </ErrorState>
              )}
              {!data && !failure && <SkeletonRows count={4} />}
            </ListBody>
          )}
          {data && rows.length === 0 && empty}
          {rows.length > 0 && <MissingList rows={rows} recorder={recorder} onRecord={setOpen} />}
        </ListSection>
      </PageColumns>
      {open && <ManualArrival schoolId={schoolId} student={open} onDone={recorded} onCancel={() => setOpen(null)} />}
    </ListMain>
  );
}

export default function GerbangPage() {
  return (
    <IfCap
      name="gate.enabled"
      fallback={
        <ListMain>
          <EmptyState kind="empty" title={t.off} />
        </ListMain>
      }
    >
      <Suspense>
        <Gerbang />
      </Suspense>
    </IfCap>
  );
}
