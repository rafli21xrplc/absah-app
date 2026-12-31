'use client';

import { LeaveAttachmentLink, LeaveRequest, LeaveRequestList, type LeaveKind } from '@absah/contracts';
import {
  Avatar,
  Badge,
  Banner,
  Button,
  buttonStyles,
  Chip,
  CountList,
  cx,
  DecisionDialog,
  EmptyState,
  ErrorState,
  KpiStrip,
  KpiStripSkeleton,
  ListBody,
  ListHeader,
  ListMain,
  ListSection,
  ListToolbar,
  messages,
  PageColumns,
  Pagination,
  PersonCell,
  RowActions,
  SearchBox,
  SegmentedControl,
  Select,
  SkeletonRows,
  SummaryBlock,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
  usePaged,
  type KpiItem,
  type RowAction,
  type Tone,
} from '@absah/ui';
import { Paperclip, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { loadFailureOf, type LoadFailure } from '@/lib/load-failure';
import {
  agoLabel,
  answerBody,
  answerPath,
  answerSlot,
  dateRangeLabel,
  dateTimeLabel,
  keyForSlot,
  leaveActionKeys,
  LEAVE_KIND_LABELS,
  LEAVE_STAFF,
  LEAVE_STATUS_LABELS,
  settleSlot,
  sortLeaves,
  spanDays,
  todayIn,
  type LeaveActionKey,
  type LeaveAnswer,
} from '@/lib/leave';
import { useWorkspace } from '@/lib/workspace';
import { NoAccessState, OfflineNotice } from '../load-failure';

const t = messages.leavePage;
const PAGE = 25;
const TODAY_PREVIEW = 6;
const TONE: Record<LeaveRequest['status'], Tone> = { pending: 'telat', approved: 'hadir', rejected: 'alpa', cancelled: 'netral' };
const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));

/** The time an izin has waited, for the "Diajukan" column: a minute is the finest the page ticks. */
function useNow(everyMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}

/**
 * Izin siswa: the wali kelas decides parents' requests and can enter one for them (IZN). UIX-02: a flat list page (KPI strip, status
 * tabs, toolbar, table, side summaries). UIX-01 T6: rows are one line of 44 px on a laptop and a lined list on a phone (so Status and Tindakan are never off the edge), every row says
 * who, what, when it was asked, how long it waited, who decided, when and why (createdAt, decidedAt, decisionNote). At most two buttons
 * in the action column; the attachment opens from the paperclip next to the reason. What waits comes first, the longest waiting on top.
 */
export default function IzinPage() {
  const { schoolId, hasRole, me } = useWorkspace();
  const staff = hasRole(...LEAVE_STAFF);
  const timezone = me.schools.find((x) => x.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timezone);
  const now = useNow();
  // null = not chosen yet: open on Menunggu when something waits, otherwise on Semua (an empty first table says nothing).
  const [chosen, setStatus] = useState<StatusFilter | null>(null);
  const [when, setWhen] = useState<When>('');
  const [kind, setKind] = useState<'' | LeaveKind>('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LeaveRequest[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /** The list could not be read: there is nothing to count, so nothing says "0" (B2). Why: refused, no signal, or broken (UI-KEADAAN-01). */
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  /** A decision, cancel or attachment failed: the list stays, the page says what happened. */
  const [actionError, setActionError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** Tolak and Batalkan ask first (a dialog); `error` is what went wrong, shown inside it so it is seen. */
  const [asking, setAsking] = useState<{ leave: LeaveRequest; answer: 'reject' | 'cancel'; error: string | null } | null>(null);
  /** What was just saved, said once in words: the row may have left the list the person is looking at. */
  const [done, setDone] = useState<string | null>(null);
  /** One Idempotency-Key per (izin, answer, note), kept after a lost reply and dropped once the API answered. */
  const keys = useRef(new Map<string, string>());

  const fetchItems = useCallback(() => api('/leave-requests?status=all', LeaveRequestList, { schoolId }).then((r) => r.items), [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    fetchItems()
      .then((r) => {
        setFailure(null);
        setItems(r);
      })
      .catch((err: unknown) => setFailure(loadFailureOf(err)));
  }, [schoolId, fetchItems, attempt]);

  /** Sends one answer. true = saved; false = it failed and the reason is shown (in the dialog when one is open). */
  async function answer(leave: LeaveRequest, kindOfAnswer: LeaveAnswer, note = ''): Promise<boolean> {
    const slot = answerSlot(leave.id, kindOfAnswer, note);
    const idempotencyKey = keyForSlot(keys.current, slot, newIdempotencyKey);
    setBusy(leave.id);
    setActionError(null);
    setDone(null);
    try {
      await api(answerPath(leave.id, kindOfAnswer), LeaveRequest, { method: 'POST', body: answerBody(kindOfAnswer, note), schoolId, idempotencyKey });
      settleSlot(keys.current, slot, true);
      setDone(fill({ approve: t.doneApproved, reject: t.doneRejected, cancel: t.doneCancelled }[kindOfAnswer], { name: leave.student.name }));
      setItems(await fetchItems());
      return true;
    } catch (err) {
      settleSlot(keys.current, slot, err instanceof ApiError);
      const reason = err instanceof ApiError ? err.message : t.saveFailed;
      if (kindOfAnswer === 'approve') setActionError(reason);
      else setAsking((current) => (current?.leave.id === leave.id ? { ...current, error: reason } : current));
      return false;
    } finally {
      setBusy(null);
    }
  }

  /** The answer from the open dialog. A reply that comes late must not close the dialog that has meanwhile opened for another izin. */
  async function answerFromDialog(leave: LeaveRequest, kindOfAnswer: 'reject' | 'cancel', note = '') {
    if (await answer(leave, kindOfAnswer, note)) setAsking((current) => (current?.leave.id === leave.id ? null : current));
  }

  async function openAttachment(leave: LeaveRequest) {
    const tab = window.open('', '_blank');
    try {
      const link = await api(`/leave-requests/${leave.id}/attachment`, LeaveAttachmentLink, { schoolId });
      if (tab) tab.location.href = link.url;
    } catch (err) {
      tab?.close();
      setActionError(err instanceof ApiError ? err.message : t.attachmentFailed);
    }
  }

  /** Setujui and Tolak are both one tap away; Tolak and Batalkan izin ask first. */
  function actionsOf(l: LeaveRequest): RowAction[] {
    const disabled = busy === l.id;
    const make: Record<LeaveActionKey, RowAction> = {
      approve: { key: 'approve', label: t.approve, variant: 'soft', disabled, onSelect: () => void answer(l, 'approve') },
      reject: { key: 'reject', label: t.reject, variant: 'outline', disabled, onSelect: () => setAsking({ leave: l, answer: 'reject', error: null }) },
      cancel: { key: 'cancel', label: t.cancel, variant: 'danger', disabled, onSelect: () => setAsking({ leave: l, answer: 'cancel', error: null }) },
    };
    return leaveActionKeys(l, { staff, meId: me.user.id }).map((k) => make[k]);
  }

  const sorted = sortLeaves(items ?? []);
  const status: StatusFilter = chosen ?? (sorted.some((l) => l.status === 'pending') ? 'pending' : 'all');
  const q = query.trim().toLowerCase();
  const shown = sorted.filter(
    (l) =>
      statusMatch(l, status) &&
      (!kind || l.kind === kind) &&
      (!when || whenOf(l, today) === when) &&
      (!q || l.student.name.toLowerCase().includes(q) || l.student.className.toLowerCase().includes(q)),
  );
  const paged = usePaged(shown, PAGE);
  const retry = () => {
    setFailure(null);
    setAttempt((n) => n + 1);
  };

  // The API refuses this role: say so once and point to a page that opens (no "Coba lagi": the answer would be the same).
  if (failure === 'noAccess') {
    return (
      <ListMain>
        <ListHeader title={t.title} />
        <ListBody>
          <NoAccessState title={messages.loadFailure.noAccessLeave} secondary={{ href: '/hari-ini', label: messages.loadFailure.toToday }} />
        </ListBody>
      </ListMain>
    );
  }
  const count = (f: (l: LeaveRequest) => boolean) => sorted.filter(f).length;
  const inStatus = count((l) => statusMatch(l, status));
  const filtered = Boolean(q || kind || when);

  const onToday = sorted.filter((l) => l.status === 'approved' && whenOf(l, today) === 'today');
  // Requests that count (waiting or approved) per rombel, most first.
  const perClass = [...sorted.filter((l) => l.status === 'pending' || l.status === 'approved').reduce((m, l) => m.set(l.student.className, (m.get(l.student.className) ?? 0) + 1), new Map<string, number>())]
    .sort((x, y) => y[1] - x[1])
    .slice(0, 8)
    .map(([name, n]) => ({ key: name, label: name, value: n, text: t.count.replace('{n}', String(n)) }));

  const rejected = count((l) => l.status === 'rejected');
  const cancelled = count((l) => l.status === 'cancelled');
  const figures: KpiItem[] = [
    {
      key: 'today',
      label: t.statToday,
      value: onToday.length,
      unit: t.students,
      parts: [
        { value: onToday.filter((l) => l.kind === 'sakit').length, label: 'sakit' },
        { value: onToday.filter((l) => l.kind === 'izin').length, label: 'izin' },
      ],
    },
    { key: 'pending', label: t.pending, value: count((l) => l.status === 'pending'), unit: t.requests, note: t.pendingNote },
    { key: 'upcoming', label: t.statUpcoming, value: count((l) => l.status === 'approved' && whenOf(l, today) === 'upcoming'), unit: t.requests, note: t.upcomingNote },
    {
      key: 'closed',
      label: t.statClosed,
      value: rejected + cancelled,
      unit: t.requests,
      parts: [
        { value: rejected, label: 'ditolak' },
        { value: cancelled, label: 'dibatalkan' },
      ],
    },
  ];

  const clearFilters = () => {
    setQuery('');
    setKind('');
    setWhen('');
  };
  const activeFilters = [
    ...(kind ? [{ key: 'kind', name: `${t.kind}: ${LEAVE_KIND_LABELS[kind]}`, clear: () => setKind('') }] : []),
    ...(when ? [{ key: 'when', name: `${t.when}: ${WHEN_LABELS[when]}`, clear: () => setWhen('') }] : []),
    ...(q ? [{ key: 'q', name: `${t.searchShort}: ${query.trim()}`, clear: () => setQuery('') }] : []),
  ];

  /** What is said when nothing is in the list, and the way out of it. */
  const empty = (
    <EmptyState
      bare
      headingLevel="h3"
      kind={filtered ? 'search' : status === 'pending' ? 'done' : 'empty'}
      title={filtered ? t.noMatch : status === 'pending' ? t.emptyPending : t.empty}
      action={
        filtered ? (
          <Button variant="secondary" onClick={clearFilters}>
            {t.clearSearch}
          </Button>
        ) : status === 'pending' ? (
          <Button variant="secondary" onClick={() => setStatus('all')}>
            {t.showAll}
          </Button>
        ) : (
          <Link href="/izin/baru" className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')}>
            {t.new}
          </Link>
        )
      }
    />
  );

  const submitted = (l: LeaveRequest) => (
    <time dateTime={l.createdAt} title={dateTimeLabel(l.createdAt, timezone)}>
      {agoLabel(l.createdAt, now)}
    </time>
  );
  /**
   * Who decided, when, and the note (UIX-01 D6). `who` and `when` go on one line (the name gives way, the time stays); the note is a
   * second line only for the izin that has one, so the rows of the queue stay one line. `full` is the whole text for a title.
   */
  function decision(l: LeaveRequest): { who: string | null; when: string; note: string | null; full: string } | null {
    if (l.status === 'pending') return null;
    const stamp = l.decidedAt ?? l.cancelledAt;
    const when = stamp ? agoLabel(stamp, now) : '';
    const who = l.decidedBy?.name ?? null;
    const note = l.decisionNote ? fill(t.decisionNote, { note: l.decisionNote }) : null;
    const line = who ? fill(t.decisionBy, { name: who, when }) : l.status === 'cancelled' ? fill(t.cancelledWhen, { when }) : t.noDecisionYet;
    const fullWhen = stamp ? ` (${dateTimeLabel(stamp, timezone)})` : '';
    // A cancelled izin with nobody named shows the time alone: the badge beside it already says "Dibatalkan".
    return { who, when: who || (l.status === 'cancelled' && when) ? when : line, note, full: `${line}${fullWhen}${note ? `. ${note}` : ''}` };
  }

  return (
    <ListMain>
      <OfflineNotice failed={failure === 'offline'} hasData={items !== null} onRetry={retry} />
      <ListHeader
        title={t.title}
        actions={
          <Link href="/izin/baru" className={cx(buttonStyles({ variant: 'stabilo' }), 'no-underline')}>
            {t.new}
          </Link>
        }
      />

      {/* The same shape while loading, and nothing while the list failed: a failed list has no numbers, not zeros (B2, S4). */}
      {items ? <KpiStrip label={t.summary} items={figures} /> : !failure && <KpiStripSkeleton count={4} />}

      <PageColumns
        flat
        from="2xl"
        aside={
          items ? (
            <>
              <SummaryBlock title={t.todayTitle} aside={t.count.replace('{n}', String(onToday.length))}>
                {onToday.length === 0 ? (
                  <p className="m-0 text-small text-tinta-muted">{t.todayNone}</p>
                ) : (
                  <ul aria-label={t.todayTitle} className="m-0 flex list-none flex-col p-0">
                    {onToday.slice(0, TODAY_PREVIEW).map((l) => (
                      <li key={l.id} className="flex items-center justify-between gap-2 border-b border-garis py-1 last:border-b-0">
                        <PersonCell name={l.student.name} detail={`${l.student.className} · ${l.endsOn === today ? t.untilToday : t.until.replace('{date}', dateRangeLabel(l.endsOn, l.endsOn))}`} />
                        <Badge tone={l.kind === 'sakit' ? 'sakit' : 'izin'}>{LEAVE_KIND_LABELS[l.kind]}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
                {onToday.length > TODAY_PREVIEW && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatus('approved');
                      setWhen('today');
                    }}
                    className="min-h-11 cursor-pointer self-start border-0 bg-transparent p-0 text-small font-bold text-papan lg:min-h-9"
                  >
                    {t.todayAll.replace('{n}', String(onToday.length))}
                  </button>
                )}
              </SummaryBlock>
              <SummaryBlock title={t.perClassTitle} aside={t.perClassAside}>
                {perClass.length > 0 ? <CountList label={t.perClassTitle} rows={perClass} tone="izin" /> : <p className="m-0 text-small text-tinta-muted">{t.empty}</p>}
              </SummaryBlock>
            </>
          ) : null
        }
      >
        <ListSection title={t.listTitle}>
          {/* Without a list there are no counts. */}
          <SegmentedControl
            variant="underline"
            label={t.show}
            value={status}
            onChange={setStatus}
            options={STATUS_FILTERS.map((f) => ({ value: f, label: f === 'all' ? t.all : LEAVE_STATUS_LABELS[f], ...(items ? { count: count((l) => statusMatch(l, f)) } : {}) }))}
          />
          {/* One row from 1280 px. On a phone: the search, then the two choices side by side (their values name them). */}
          <ListToolbar>
            <SearchBox label={t.search} placeholder={t.searchShort} value={query} onChange={setQuery} className="w-full sm:w-72" />
            <div className="grid w-full grid-cols-2 gap-2 sm:contents">
              <label className="flex min-w-0 items-center gap-2 text-small text-tinta-muted">
                <span className="max-sm:sr-only">{t.kind}</span>
                <Select value={kind} onChange={(e) => setKind(e.target.value as '' | LeaveKind)}>
                  <option value="">{t.allKinds}</option>
                  <option value="sakit">{LEAVE_KIND_LABELS.sakit}</option>
                  <option value="izin">{LEAVE_KIND_LABELS.izin}</option>
                </Select>
              </label>
              <label className="flex min-w-0 items-center gap-2 text-small text-tinta-muted">
                <span className="max-sm:sr-only">{t.when}</span>
                <Select value={when} onChange={(e) => setWhen(e.target.value as When)}>
                  <option value="">{t.whenAll}</option>
                  <option value="today">{t.whenToday}</option>
                  <option value="upcoming">{t.whenUpcoming}</option>
                  <option value="past">{t.whenPast}</option>
                </Select>
              </label>
            </div>
            {items && <span className="text-small tabular-nums text-tinta-muted">{fill(t.countOf, { n: shown.length, m: inStatus })}</span>}
          </ListToolbar>

          {(activeFilters.length > 0 || actionError || done || failure || (!items && !failure)) && (
            <ListBody>
              {activeFilters.length > 0 && (
                <ul aria-label={t.activeFilters} className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
                  {activeFilters.map((f) => (
                    <li key={f.key}>
                      <button
                        type="button"
                        aria-label={fill(t.removeFilter, { name: f.name })}
                        onClick={f.clear}
                        className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border border-garis-kuat bg-kapur-raised px-3 text-small font-semibold text-tinta hover:bg-papan-soft"
                      >
                        {f.name}
                        <X aria-hidden strokeWidth={2} className="size-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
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
          {items && shown.length === 0 && empty}
          {shown.length > 0 && (
            <>
              <div className="hidden xl:block">
                <Table flat caption={t.table} className="w-full table-fixed min-w-160">
                  <TableHead>
                    <TableRow>
                      {/* Widths are content widths (no preflight): each column is 32 px wider with its padding. From 1280 px the table has the content width (about 1030 px); the avatar comes from 1400 px. Names, dates, day counts and times are never cut: they take two 16 px lines, which still fit a 44 px row. Only the reason and the decider's name are cut (with a title). */}
                      <Th className="w-44 min-[1400px]:w-56">{t.colStudent}</Th>
                      <Th className="w-40">{t.colKindDates}</Th>
                      <Th>{t.colReason}</Th>
                      <Th className="w-36 min-[1400px]:w-48">{t.colStatus}</Th>
                      <Th className="w-34">
                        <span className="sr-only">{t.colAction}</span>
                      </Th>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paged.slice.map((l) => {
                      const days = spanDays(l.startsOn, l.endsOn);
                      const d = decision(l);
                      const todayMark = whenOf(l, today) === 'today';
                      return (
                        <TableRow key={l.id} aria-label={`Izin ${l.student.name}`}>
                          <Th scope="row" className="!py-0 font-normal">
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="hidden min-[1400px]:flex"><Avatar name={l.student.name} seed={l.student.enrollmentId} size={24} /></span>
                              <span className="min-w-0 break-words text-isi-strong leading-4">
                                {l.student.name}{' '}
                                <Chip tone="papan" square className="!h-4 !px-1 align-top">
                                  {l.student.className}
                                </Chip>
                              </span>
                            </span>
                          </Th>
                          <Td className="!py-0">
                            <span className="flex items-center gap-2 whitespace-nowrap" title={todayMark ? t.whenTodayShort : undefined}>
                              <Badge tone={l.kind === 'sakit' ? 'sakit' : 'izin'}>{LEAVE_KIND_LABELS[l.kind]}</Badge>
                              <span className="flex flex-col leading-4">
                                <span>{dateRangeLabel(l.startsOn, l.endsOn)}</span>
                                <span className="text-mini text-tinta-muted">{fill(t.days, { n: days })}</span>
                              </span>
                            </span>
                          </Td>
                          <Td>
                            <span className="flex min-w-0 items-center gap-1">
                              {l.hasAttachment && (
                                // 36 px, pulled into the cell padding so it never makes the row higher.
                                <Button
                                  size="40"
                                  variant="ghost"
                                  aria-label={`${t.attachment} ${l.student.name}`}
                                  title={t.attachment}
                                  onClick={() => void openAttachment(l)}
                                  className="-my-1 shrink-0 !px-0 lg:min-w-9"
                                >
                                  <Paperclip aria-hidden strokeWidth={1.75} className="size-4" />
                                </Button>
                              )}
                              <span className="block truncate" title={`${l.reason} (${fill(t.by, { name: l.requestedBy?.name ?? '-' })})`}>
                                {l.reason}
                              </span>
                            </span>
                          </Td>
                          <Td className="!py-0">
                            {d?.note ? (
                              // With a note: the status and when on the first line, then who and the note across the whole column.
                              <span className="flex min-w-0 flex-col py-1 text-small leading-4 text-tinta-muted" title={d.full}>
                                <span className="flex flex-wrap items-center gap-x-2">
                                  <Badge tone={TONE[l.status]}>{LEAVE_STATUS_LABELS[l.status]}</Badge>
                                  <span>{d.when}</span>
                                </span>
                                {d.who && <span className="truncate">{d.who}</span>}
                                <span className="line-clamp-2 text-tinta">{d.note}</span>
                              </span>
                            ) : (
                              <span className="flex min-w-0 items-center gap-2">
                                <Badge tone={TONE[l.status]}>{LEAVE_STATUS_LABELS[l.status]}</Badge>
                                {d ? (
                                  <span className="flex min-w-0 flex-1 flex-col text-small leading-4 text-tinta-muted" title={d.full}>
                                    {d.who && <span className="truncate">{d.who}</span>}
                                    <span>{d.when}</span>
                                  </span>
                                ) : (
                                  <span className="min-w-0 flex-1 text-small leading-4 text-tinta-muted" title={`${fill(t.submittedAgo, { when: agoLabel(l.createdAt, now) })}, ${dateTimeLabel(l.createdAt, timezone)}`}>
                                    {/* Under 1400 px the column is narrow: the time alone ("17 jam lalu"), on two lines if it needs them; the word is in the title. */}
                                    <span className="max-[1399px]:hidden">{fill(t.submittedAgo, { when: agoLabel(l.createdAt, now) })}</span>
                                    <span className="min-[1400px]:hidden">{agoLabel(l.createdAt, now)}</span>
                                  </span>
                                )}
                              </span>
                            )}
                          </Td>
                          <Td className="!pl-2 !py-0">
                            <RowActions name={l.student.name} actions={actionsOf(l)} />
                          </Td>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Phone and narrow laptop (under 1280 px): a full-width list divided by lines. Everything a row says, with its buttons under it and no sideways scrolling. */}
              <ul aria-label={t.table} className="m-0 flex list-none flex-col p-0 xl:hidden">
                {paged.slice.map((l) => {
                  const days = spanDays(l.startsOn, l.endsOn);
                  const d = decision(l);
                  return (
                    <li key={l.id} aria-label={`Izin ${l.student.name}`} className="flex flex-col gap-2 border-b border-hairline px-4 py-3 last:border-b-0 lg:px-6">
                      <div className="flex items-start justify-between gap-2">
                        <PersonCell name={l.student.name} detail={l.student.className} />
                        <Badge tone={TONE[l.status]}>{LEAVE_STATUS_LABELS[l.status]}</Badge>
                      </div>
                      <p className="m-0 flex flex-wrap items-center gap-2 text-isi">
                        <Badge tone={l.kind === 'sakit' ? 'sakit' : 'izin'}>{LEAVE_KIND_LABELS[l.kind]}</Badge>
                        {dateRangeLabel(l.startsOn, l.endsOn)}
                        <span className="text-small text-tinta-muted">
                          {fill(t.days, { n: days })}
                          {whenOf(l, today) === 'today' ? ` · ${t.whenTodayShort}` : ''}
                        </span>
                      </p>
                      <p className="m-0 text-isi">“{l.reason}”</p>
                      <p className="m-0 text-small text-tinta-muted">
                        {fill(t.by, { name: l.requestedBy?.name ?? '-' })} · {submitted(l)}
                      </p>
                      {d && <p className="m-0 text-small text-tinta-muted">{d.full}</p>}
                      {l.hasAttachment && (
                        <Button variant="ghost" aria-label={`${t.attachment} ${l.student.name}`} onClick={() => void openAttachment(l)} className="self-start">
                          <Paperclip aria-hidden strokeWidth={1.75} className="size-4" />
                          {t.attachment}
                        </Button>
                      )}
                      <RowActions name={l.student.name} actions={actionsOf(l)} className="flex-wrap" />
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {items && <Pagination page={paged.page} pageCount={paged.pageCount} total={paged.total} size={PAGE} onPage={paged.setPage} className="px-4 py-3 lg:px-6" />}
        </ListSection>
      </PageColumns>

      {/* Tolak and Batalkan ask first. Tolak takes an optional note (one tap is enough); a failure stays in the dialog with its reason. */}
      <DecisionDialog
        open={asking?.answer === 'reject'}
        onOpenChange={(open) => !open && setAsking(null)}
        title={fill(t.rejectTitle, { name: asking?.leave.student.name ?? '' })}
        description={t.rejectBody}
        subject={asking?.leave.id}
        confirmLabel={t.rejectConfirm}
        cancelLabel={t.keep}
        note={{ label: t.noteLabel, hint: t.noteHint, maxLength: 300 }}
        busy={asking ? busy === asking.leave.id : false}
        error={asking?.answer === 'reject' ? asking.error : null}
        onConfirm={(note) => {
          if (asking) void answerFromDialog(asking.leave, 'reject', note);
        }}
      />
      <DecisionDialog
        open={asking?.answer === 'cancel'}
        onOpenChange={(open) => !open && setAsking(null)}
        title={fill(t.cancelTitle, { name: asking?.leave.student.name ?? '' })}
        description={t.cancelBody}
        subject={asking?.leave.id}
        confirmLabel={t.cancelConfirm}
        cancelLabel={t.keep}
        busy={asking ? busy === asking.leave.id : false}
        error={asking?.answer === 'cancel' ? asking.error : null}
        onConfirm={() => {
          if (asking) void answerFromDialog(asking.leave, 'cancel');
        }}
      />
    </ListMain>
  );
}

type StatusFilter = LeaveRequest['status'] | 'all';
type When = '' | 'today' | 'upcoming' | 'past';
const WHEN_LABELS: Record<Exclude<When, ''>, string> = { today: t.whenToday, upcoming: t.whenUpcoming, past: t.whenPast };
const STATUS_FILTERS: StatusFilter[] = ['pending', 'approved', 'rejected', 'cancelled', 'all'];
const statusMatch = (l: LeaveRequest, f: StatusFilter) => f === 'all' || l.status === f;
/** ISO dates compare as strings; `today` is the school's date. */
const whenOf = (l: LeaveRequest, today: string): Exclude<When, ''> => (l.endsOn < today ? 'past' : l.startsOn > today ? 'upcoming' : 'today');
