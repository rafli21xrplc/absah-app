'use client';

import { CardDeviceKeys, LeaveRequestList, MyCards, PortalAttendance } from '@absah/contracts';
import { Banner, Button, Card, CountsRow, EmptyState, ErrorState, LinkRow, PageMain, SegmentedControl, SkeletonRows, PortalStatusChip, messages, type StatusCode } from '@absah/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { signOut } from '@/lib/auth';
import { IfCap, useCapability } from '@/lib/capabilities';
import { loadKeys, storeKeys } from '@/lib/card';
import { timeIn } from '@/lib/gate';
import { dateRangeLabel, LEAVE_KIND_LABELS, LEAVE_STATUS_LABELS } from '@/lib/leave';
import { isTransient } from '@/lib/offline-queue';
import { HISTORY_RANGES, parentSchools, type HistoryRange } from '@/lib/portal-children';
import { useWorkspace } from '@/lib/workspace';
import { CardQr } from '../card-qr';
import { useChildren } from './children';

const t = messages.portal;
const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));

const dayLabel = (date: string) => new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${date}T00:00:00Z`));

/** PWA siswa (ORT-02; U7a): today, the dynamic card, and the history. Also serves parents' children. */
export default function PortalHome() {
  const router = useRouter();
  const { me, schoolId, hasRole, selectSchool } = useWorkspace();
  const kaih = useCapability('habits.kaih');
  const { selected, status: childrenStatus, children: kids, partial, offline, reload } = useChildren();
  // With no active school yet (or one that would not load) a chosen child is enough: the history is asked of the child's school.
  const parent = hasRole('orang_tua') || (schoolId === null && selected !== null);
  const allowed = parent || hasRole('siswa');
  const viewSchool = parent ? (selected?.schoolId ?? schoolId) : schoolId;
  const timezone = me.schools.find((s) => s.id === viewSchool)?.timezone ?? 'Asia/Jakarta';
  const [range, setRange] = useState<{ days: HistoryRange; tappedFor: string | null }>({ days: HISTORY_RANGES[0], tappedFor: null });
  const [attempt, setAttempt] = useState(0);
  // The last answer of the API, tagged with the request it answers. Waiting is never stored: it means "no answer for
  // the current request yet", and the effect below runs for every new request, so a skeleton always has one under way.
  const [answer, setAnswer] = useState<{ request: string; failed: 'error' | 'offline' | null; loaded: { child: string; days: HistoryRange; res: PortalAttendance } | null }>({ request: '', failed: null, loaded: null });
  // A callback ref runs when the failure appears: on a short screen it can land just below the fold.
  const reveal = useCallback((el: HTMLDivElement | null) => el?.scrollIntoView({ block: 'nearest' }), []);

  // A parent sees one child at a time (picked at the top, any school); a siswa sees themselves.
  const studentId = parent ? selected?.studentId : undefined;
  const child = parent ? (selected?.key ?? '') : (schoolId ?? '');
  const { days } = range;
  // Another child starts over: the range stays, what was tapped for the previous child does not.
  if (range.tappedFor !== null && range.tappedFor !== child) setRange({ days, tappedFor: null });
  const request = `${child}|${days}|${attempt}`;
  const settled = answer.request === request;
  const failure = settled ? answer.failed : null;
  // What is on screen belongs to one child, so a slow answer is never shown under another child's name.
  const data = answer.loaded?.child === child ? answer.loaded : null;
  const inHistory = data !== null || range.tappedFor === child;
  const pending = !settled && inHistory && data?.days !== days;
  useEffect(() => {
    if (!viewSchool || !allowed) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ days: String(days) });
    if (studentId) query.set('studentId', studentId);
    api(`/portal/attendance?${query.toString()}`, PortalAttendance, { schoolId: viewSchool, signal: controller.signal })
      .then((res) => {
        // A replaced request must not overwrite the answer of the one that replaced it.
        if (!controller.signal.aborted) setAnswer({ request, failed: null, loaded: { child, days, res } });
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setAnswer((a) => ({ request, failed: isTransient(err) ? 'offline' : 'error', loaded: a.loaded }));
      });
    return () => controller.abort();
  }, [viewSchool, allowed, child, studentId, days, request]);

  function retry() {
    setAttempt((n) => n + 1);
  }

  function pickRange(value: HistoryRange) {
    // The range already chosen: after a failure the tap asks again, otherwise there is nothing to do.
    if (value === days && !failure) return;
    if (value === days) retry();
    setRange({ days: value, tappedFor: child });
  }

  const notice =
    failure === 'offline' ? (
      <OfflineNotice onRetry={retry} />
    ) : failure === 'error' ? (
      <ErrorState title={t.loadFailed} onRetry={retry}>
        {t.loadFailedBody}
      </ErrorState>
    ) : null;

  const firstName = me.user.name.split(/\s+/)[0] ?? '';

  async function leave() {
    await signOut();
    router.replace('/masuk/hp');
  }

  const gateCards = (school: string) => (
    <IfCap name="gate.enabled">
      <Cards schoolId={school} only={parent ? selected?.studentId : undefined} />
    </IfCap>
  );
  const schoolChoice = (
    <div className="flex flex-col gap-2">
      {me.schools.map((s) => (
        <Button key={s.id} variant="secondary" onClick={() => selectSchool(s.id)}>
          {s.name}
        </Button>
      ))}
    </div>
  );
  const moduleLinks = (
    <nav aria-label="Menu portal" className="flex flex-col gap-2">
      <LinkRow linkAs={Link} href="/portal/panduan" title={messages.guide.title} detail={t.linkGuideBody} />
      {kaih && kaih !== 'off' && <LinkRow linkAs={Link} href="/portal/kebiasaan" title={t.linkHabits} detail={t.linkHabitsBody} />}
      {hasRole('siswa') && (
        <IfCap name="pkl.enabled">
          <LinkRow linkAs={Link} href="/portal/pkl" title={t.linkPkl} detail={t.linkPklBody} />
        </IfCap>
      )}
      <IfCap name="religious.memorization">
        <LinkRow linkAs={Link} href="/portal/hafalan" title={t.linkMemorization} detail={t.linkMemorizationBody} />
      </IfCap>
      <IfCap name="exam.enabled">
        <LinkRow linkAs={Link} href="/portal/ujian" title={t.linkExam} detail={t.linkExamBody} />
      </IfCap>
      <IfCap name="student.billing">
        <LinkRow linkAs={Link} href="/portal/tagihan" title={t.linkBilling} detail={t.linkBillingBody} />
      </IfCap>
      {hasRole('orang_tua') && <LinkRow linkAs={Link} href="/portal/preferensi" title={t.linkPrefs} detail={t.linkPrefsBody} />}
      {hasRole('orang_tua') && (
        <IfCap name="gate.pickup">
          <LinkRow linkAs={Link} href="/portal/penjemput" title={t.linkPickup} detail={t.linkPickupBody} />
        </IfCap>
      )}
      {hasRole('orang_tua') && (
        <IfCap name="portal.liaison">
          <LinkRow linkAs={Link} href="/portal/penghubung" title={t.linkLiaison} detail={t.linkLiaisonBody} />
        </IfCap>
      )}
    </nav>
  );

  // A parent whose child list is still on its way, or came back empty: there is no child to ask about.
  const waitingForChildren = parentSchools(me).length > 0 && !hasRole('siswa') && (!schoolId || !allowed || parent);
  if (waitingForChildren && childrenStatus === 'loading') return <SkeletonRows count={3} />;
  if (waitingForChildren && kids.length === 0) {
    return (
      <PageMain>
        <h1 className="m-0 text-h1">{fill(t.hello, { name: firstName })}</h1>
        {!partial && <EmptyState title={t.noChildren} />}
        {partial && offline && <OfflineNotice onRetry={reload} />}
        {partial && !offline && (
          <ErrorState title={t.loadFailed} onRetry={reload}>
            {t.loadFailedBody}
          </ErrorState>
        )}
        {/* A failed load takes nothing else away: the card works from the phone and the other pages load on their own. */}
        {/* No school remembered yet: without one there are no links, so the choice is offered. */}
        {partial && !schoolId && (
          <>
            <h2 className="m-0 text-h2">{t.chooseSchool}</h2>
            {schoolChoice}
          </>
        )}
        {partial && schoolId && allowed && (
          <>
            {gateCards(schoolId)}
            {moduleLinks}
          </>
        )}
        <Button variant="secondary" onClick={() => void leave()}>
          {t.signOut}
        </Button>
      </PageMain>
    );
  }
  if (!schoolId && !selected) {
    return (
      <PageMain>
        <h1 className="m-0 text-h1">{t.chooseSchool}</h1>
        {schoolChoice}
      </PageMain>
    );
  }
  if (!allowed) {
    return (
      <PageMain>
        <p className="m-0 text-body">{t.forbidden}</p>
        {hasRole('pembimbing_industri') ? <Link href="/dudi">{t.toIndustry}</Link> : <Link href="/">{t.toStaff}</Link>}
      </PageMain>
    );
  }

  return (
    <PageMain>
      <header className="flex flex-col gap-1">
        <p className="m-0 text-small text-tinta-muted">{me.schools.find((s) => s.id === viewSchool)?.name}</p>
        <h1 className="m-0 text-h1">{fill(t.hello, { name: firstName })}</h1>
      </header>
      {!inHistory && notice}
      {!inHistory && !failure && <SkeletonRows count={3} />}
      {data?.res.items.map((s) => (
        <Card as="section" key={s.studentId} aria-label={fill(t.attendanceOf, { name: s.name })} className="flex flex-col gap-3">
          <h2 className="m-0 text-h2">
            {s.name} · {s.className}
          </h2>
          <p className="m-0 flex flex-wrap items-center gap-2 text-body">
            {t.today}: <PortalStatusChip code={s.today.status as StatusCode | null} empty={t.notRecorded} />
            {s.today.arrivedAt && <span className="text-tinta-muted"> · {fill(t.arrived, { time: timeIn(timezone, s.today.arrivedAt) })}</span>}
          </p>
        </Card>
      ))}
      {schoolId && gateCards(schoolId)}
      <Card className="flex flex-col gap-3">
        <h2 className="m-0 text-h2">{t.history}</h2>
        <SegmentedControl
          label={t.range}
          value={String(days) as `${HistoryRange}`}
          onChange={(v) => pickRange(Number(v) as HistoryRange)}
          options={HISTORY_RANGES.map((r) => ({ value: String(r) as `${HistoryRange}`, label: fill(t.rangeDays, { n: r }) }))}
        />
        {inHistory && notice && (
          <div ref={reveal} className="flex flex-col gap-2">
            {notice}
            {data && <p className="m-0 text-small text-tinta-muted">{fill(t.stillShowing, { n: data.days })}</p>}
          </div>
        )}
        {pending && <SkeletonRows count={2} />}
        {data?.res.items.map((s) => (
          <div key={s.studentId} className="flex flex-col gap-3">
            {/* While another range is on its way the old figures step aside, so they are not read as the new ones. */}
            {!pending && (
              <>
                <CountsRow label={fill(t.countsOf, { n: data.days })} counts={s.counts} />
                {s.days.length === 0 ? (
                  <p className="m-0 text-body text-tinta-muted">{fill(t.noRecap, { n: data.days })}</p>
                ) : (
                  <ul aria-label={t.history} className="m-0 flex list-none flex-col gap-1 p-0">
                    {s.days.map((d) => (
                      <li key={d.date} className="flex min-h-11 items-center justify-between gap-3 border-b border-garis py-1 last:border-b-0">
                        <span>{dayLabel(d.date)}</span>
                        <PortalStatusChip code={d.status as StatusCode} />
                      </li>
                    ))}
                  </ul>
                )}
                <p className="m-0 text-small text-tinta-muted">{t.onlyRecorded}</p>
              </>
            )}
            {parent && viewSchool && <ChildLeave schoolId={viewSchool} enrollmentId={s.enrollmentId} />}
          </div>
        ))}
      </Card>
      {moduleLinks}
      <Button variant="secondary" onClick={() => void leave()}>
        {t.signOut}
      </Button>
    </PageMain>
  );
}

function OfflineNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <Banner
      kind="offline"
      action={
        <Button variant="secondary" onClick={onRetry}>
          {t.retry}
        </Button>
      }
    >
      {t.offlineBody}
    </Banner>
  );
}

/** Cards this account holds; each is bound to this phone once and then works offline for a week. */
function Cards({ schoolId, only }: { schoolId: string; only?: string }) {
  const [cards, setCards] = useState<MyCards['items']>([]);
  useEffect(() => {
    api('/cards/mine', MyCards, { schoolId })
      .then((c) => setCards(c.items))
      .catch(() => setCards([]));
  }, [schoolId]);
  return (
    <>
      {cards
        .filter((c) => !only || c.studentId === only)
        .map((c) => (
          <StudentCard key={c.studentId} schoolId={schoolId} studentId={c.studentId} name={c.name.split(/\s+/)[0] ?? c.name} />
        ))}
    </>
  );
}

function StudentCard({ schoolId, studentId, name }: { schoolId: string; studentId: string; name: string }) {
  const storageKey = `absah.card.${studentId}`;
  const [keys, setKeys] = useState<CardDeviceKeys | null>(() => loadKeys(storageKey));
  const [lost, setLost] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fresh day keys while online; a 404 means another phone took the card over.
  useEffect(() => {
    const stored = loadKeys(storageKey);
    if (!stored) return;
    api(`/cards/devices/${stored.deviceId}/keys`, CardDeviceKeys, { schoolId })
      .then((k) => {
        storeKeys(storageKey, k);
        setKeys(k);
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 404) {
          storeKeys(storageKey, null);
          setKeys(null);
          setLost(true);
        }
      });
  }, [schoolId, storageKey]);

  async function activate() {
    setBusy(true);
    setError(null);
    try {
      const k = await api('/cards/devices', CardDeviceKeys, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body: { studentId, label: 'Aplikasi Absah' } });
      storeKeys(storageKey, k);
      setKeys(k);
      setLost(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.cardFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" aria-labelledby={`kartu-${studentId}`} className="flex flex-col gap-3">
      <h2 id={`kartu-${studentId}`} className="m-0 text-h2">
        {fill(t.cardTitle, { name })}
      </h2>
      {keys ? (
        <CardQr keys={keys} name={name} />
      ) : (
        <>
          <p className="m-0 text-body text-tinta-muted">
            {lost ? t.cardLost : t.cardInactive} {t.cardNote}
          </p>
          <Button variant="stabilo" loading={busy} onClick={() => void activate()}>
            {t.cardActivate}
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="m-0 text-body text-alpa">
          {error}
        </p>
      )}
    </Card>
  );
}

/** The child's izin, newest first (parents can already read their children's requests, ORT-05). */
function ChildLeave({ schoolId, enrollmentId }: { schoolId: string; enrollmentId: string }) {
  const [items, setItems] = useState<LeaveRequestList['items'] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    api('/leave-requests?status=all', LeaveRequestList, { schoolId })
      .then((res) => setItems(res.items.filter((l) => l.student.enrollmentId === enrollmentId).slice(0, 10)))
      .catch(() => setFailed(true));
  }, [schoolId, enrollmentId, attempt]);
  if (failed) {
    const again = () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    };
    return (
      <ErrorState headingLevel="h3" title={t.leaveFailed} onRetry={again}>
        {t.loadFailedBody}
      </ErrorState>
    );
  }
  if (!items || items.length === 0) return null;
  return (
    <>
      <h3 className="m-0 text-body-strong">{t.leaveTitle}</h3>
      <ul aria-label={t.leaveList} className="m-0 flex list-none flex-col gap-1 p-0">
        {items.map((l) => (
          <li key={l.id} className="flex min-h-11 items-center justify-between gap-3 border-b border-garis py-1 last:border-b-0">
            <span>
              {LEAVE_KIND_LABELS[l.kind]} · {dateRangeLabel(l.startsOn, l.endsOn)}
            </span>
            <span className="text-body-strong">{LEAVE_STATUS_LABELS[l.status]}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
