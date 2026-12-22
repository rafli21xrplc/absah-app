'use client';

import { Correction, CorrectionList } from '@absah/contracts';
import {
  Banner,
  Button,
  buttonStyles,
  cx,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  KpiStrip,
  KpiStripSkeleton,
  ListBody,
  ListHeader,
  ListMain,
  ListSection,
  ListToolbar,
  messages,
  Pagination,
  SearchBox,
  SegmentedControl,
  SkeletonRows,
  Textarea,
  usePaged,
  type KpiItem,
} from '@absah/ui';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { CORRECTION_DECIDERS } from '@/lib/attendance';
import { countStates, groupRequests, mayDecide, oldestPending, pageByRows, searchText, waitSpan, type CorrectionState } from '@/lib/corrections';
import { loadFailureOf, type LoadFailure } from '@/lib/load-failure';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { NoAccessState, OfflineNotice } from '../load-failure';
import { fill, RequestList, RequestTable, type RequestHandlers } from './request-list';

const t = messages.correctionsPage;
const PAGE = 25;
const VIEWS = ['pending', 'approved', 'rejected', 'all'] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = { pending: t.pending, approved: t.approved, rejected: t.rejected, all: t.all };
const count = (n: number) => fill(t.count, { n });

/** Corrections to locked sessions: wakasek and kepsek decide, others follow their own (PRS-05). UIX-02: a flat list page. */
function Koreksi() {
  const { schoolId, me, hasRole } = useWorkspace();
  const userId = me.user.id;
  const decider = hasRole(...CORRECTION_DECIDERS);
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [params, setParams] = useUrlState();
  const view: View = VIEWS.find((v) => v === params.get('tampil')) ?? 'pending';
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Correction[] | null>(null);
  const [busy, setBusy] = useState(false);
  /** The list could not be read: nothing is counted (no zeros), and the page says why. */
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  /** A decision failed: the list stays and says how far it got. */
  const [actionError, setActionError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Correction[] | null>(null);
  const [note, setNote] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [attempt, setAttempt] = useState(0);

  // One list serves the counts and every view: the school's whole queue is small next to a month of sessions.
  const fetchItems = useCallback(() => api('/corrections?status=all', CorrectionList, { schoolId }).then((r) => r.items), [schoolId]);
  const retry = () => {
    setFailure(null);
    setAttempt((n) => n + 1);
  };

  useEffect(() => {
    if (!schoolId) return;
    fetchItems()
      .then((r) => {
        setFailure(null);
        setNow(Date.now());
        setItems(r);
      })
      .catch((err: unknown) => setFailure(loadFailureOf(err)));
  }, [schoolId, fetchItems, attempt]);

  /** One by one: each decision writes attendance, so a failure stops the rest and says how far it got. */
  async function decide(list: Correction[], approve: boolean, text?: string) {
    setBusy(true);
    setActionError(null);
    setDone(null);
    let decided = 0;
    try {
      for (const c of list) {
        await api(`/corrections/${c.id}/decide`, Correction, { method: 'POST', body: { approve, ...(text ? { note: text } : {}) }, schoolId, idempotencyKey: newIdempotencyKey() });
        decided += 1;
      }
      setDone(fill(approve ? t.doneApproved : t.doneRejected, { count: count(decided) }));
    } catch (err) {
      const reason = err instanceof ApiError ? err.message : t.saveFailed;
      setActionError(decided > 0 ? fill(approve ? t.partlyApproved : t.partlyRejected, { count: count(decided), reason }) : reason);
    } finally {
      // Also after a failure: someone else may have decided it meanwhile.
      await fetchItems()
        .then((r) => {
          setNow(Date.now());
          setItems(r);
        })
        .catch(() => undefined);
      setBusy(false);
    }
  }

  const all = items ?? [];
  const counts = countStates(all);
  const needle = query.trim().toLocaleLowerCase('id');
  const inView = all.filter((c) => view === 'all' || c.status === view);
  const shown = inView.filter((c) => !needle || searchText(c).includes(needle));
  const requests = groupRequests(shown, view !== 'pending');
  // Pages of about 25 koreksi (a request is kept whole), so the footer counts what the toolbar counts.
  const paged = usePaged(pageByRows(requests, PAGE), 1);
  const current = paged.slice[0];
  const waitingForMe = decider ? all.filter((c) => mayDecide(c, userId)).length : 0;
  const oldest = oldestPending(all);
  const wait = oldest ? waitSpan(oldest, now) : null;
  const ofAll = fill(t.ofAll, { n: counts.all });
  const meta = !items
    ? undefined
    : decider
      ? waitingForMe > 0
        ? fill(t.metaForYou, { n: waitingForMe })
        : counts.pending > 0
          ? fill(t.metaForOthers, { n: counts.pending })
          : t.metaNone
      : fill(t.metaMine, { n: counts.pending, m: counts.all });

  const figures: KpiItem[] = [
    { key: 'pending', label: t.pending, value: counts.pending, unit: ofAll, ...(decider && waitingForMe > 0 && waitingForMe < counts.pending ? { note: fill(t.waitingForYou, { n: waitingForMe }) } : {}) },
    { key: 'approved', label: t.approved, value: counts.approved, unit: ofAll },
    { key: 'rejected', label: t.rejected, value: counts.rejected, unit: ofAll },
    wait ? { key: 'oldest', label: t.oldest, value: wait.value, unit: wait.unit } : { key: 'oldest', label: t.oldest, value: '—', note: t.oldestNone },
  ];

  const handlers: RequestHandlers = {
    userId,
    decider,
    timezone,
    now,
    busy,
    onApprove: (list) => void decide(list, true),
    onReject: (list) => {
      setNote('');
      setRejecting(list);
    },
  };

  if (failure === 'noAccess') {
    return (
      <ListMain>
        <ListHeader title={decider ? t.title : t.titleMine} />
        <NoAccessState title={t.noAccess} secondary={{ href: '/hari-ini', label: t.openToday }} />
      </ListMain>
    );
  }

  const empty = (
    <EmptyState
      bare
      headingLevel="h3"
      kind={counts.all === 0 ? 'done' : needle ? 'search' : 'done'}
      title={counts.all === 0 ? t.empty : needle ? t.noMatch : view === 'pending' ? t.noneInView : fill(t.noneDecided, { state: VIEW_LABELS[view].toLowerCase() })}
      action={
        counts.all === 0 ? (
          <Link href="/hari-ini" className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')}>
            {t.openToday}
          </Link>
        ) : needle ? (
          <Button variant="secondary" onClick={() => setQuery('')}>
            {t.clearSearch}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setParams({ tampil: 'all' })}>
            {t.showAll}
          </Button>
        )
      }
    >
      {counts.all === 0 ? (decider ? t.emptyDecider : t.emptyMine) : undefined}
    </EmptyState>
  );

  return (
    <ListMain>
      <OfflineNotice failed={failure === 'offline'} hasData={items !== null} onRetry={retry} />
      <ListHeader title={decider ? t.title : t.titleMine} {...(meta ? { meta: <span>{meta}</span> } : {})} />

      {/* The same shape while loading, and nothing while the list failed: a failed list has no numbers, not zeros. */}
      {items ? <KpiStrip label={t.summary} items={figures} /> : !failure && <KpiStripSkeleton count={4} />}

      <ListSection title={t.listTitle}>
        {(items || !failure) && (
          <SegmentedControl
            variant="underline"
            label={t.show}
            value={view}
            onChange={(v) => setParams({ tampil: v === 'pending' ? null : v })}
            options={VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v], ...(items ? { count: v === 'all' ? counts.all : counts[v satisfies CorrectionState] } : {}) }))}
          />
        )}
        {(items || !failure) && (
          <ListToolbar>
            <SearchBox label={t.search} placeholder={t.search} value={query} onChange={setQuery} className="w-full sm:w-80" />
            {items && <span className="text-small tabular-nums text-tinta-muted">{fill(t.countOf, { n: shown.length, m: inView.length })}</span>}
          </ListToolbar>
        )}

        {(actionError || done || failure === 'error' || (!items && !failure)) && (
          <ListBody>
            {actionError && (
              <Banner kind="error" title={t.actionFailed}>
                {actionError}
              </Banner>
            )}
            {done && (
              <p role="status" className="m-0 text-small font-semibold text-papan">
                {done}
              </p>
            )}
            {failure === 'error' && (
              <ErrorState headingLevel="h3" title={t.errorTitle} onRetry={retry}>
                {t.errorBody}
              </ErrorState>
            )}
            {!items && !failure && <SkeletonRows count={4} />}
          </ListBody>
        )}
        {items && requests.length === 0 && empty}
        {requests.length > 0 && (
          <>
            <div className="hidden xl:block">
              <RequestTable requests={current?.requests ?? []} h={handlers} />
            </div>
            <div className="xl:hidden">
              <RequestList requests={current?.requests ?? []} h={handlers} />
            </div>
          </>
        )}
        {items && current && <Pagination page={paged.page} pageCount={paged.pageCount} total={shown.length} size={PAGE} span={current} unit={t.unit} onPage={paged.setPage} className="px-4 py-3 lg:px-6" />}
      </ListSection>

      <Dialog
        open={rejecting !== null}
        onOpenChange={(open) => !open && setRejecting(null)}
        title={t.dialogTitle}
        description={fill(t.dialogBody, { count: count(rejecting?.length ?? 0) })}
        actions={
          <Button
            variant="danger"
            loading={busy}
            onClick={() => {
              const list = rejecting ?? [];
              setRejecting(null);
              void decide(list, false, note.trim());
            }}
          >
            {t.dialogConfirm}
          </Button>
        }
      >
        <Field label={t.noteLabel} optional hint={t.noteHint}>
          <Textarea rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </Dialog>
    </ListMain>
  );
}

export default function KoreksiPage() {
  return (
    <Suspense>
      <Koreksi />
    </Suspense>
  );
}
