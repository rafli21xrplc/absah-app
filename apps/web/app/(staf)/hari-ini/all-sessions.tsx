'use client';

import type { SessionSummary } from '@absah/contracts';
import { Avatar, BoardSection, buttonStyles, Chip, CountList, cx, messages, PageColumns, Pagination, SearchBox, SegmentedControl, SessionItem, Table, TableBody, TableHead, TableRow, Td, Th, type ChipTone, type SessionItemVariant } from '@absah/ui';
import { CircleCheck, CircleDashed, CircleDot, Clock, Hourglass, Lock, Smartphone, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';
import { dotted, metaOf, timeOf, titleOf } from './session-text';

const t = messages.today;
const PAGE = 10;

export type RowState = 'now' | 'fill' | 'next' | 'done' | 'missed' | 'locked' | 'waiting';
export type Filter = 'todo' | 'next' | 'done' | 'all';
export const FILTERS: readonly Filter[] = ['todo', 'next', 'done', 'all'];

const STATE: Record<RowState, { label: string; tone: ChipTone; icon: LucideIcon; filter: Exclude<Filter, 'all'> }> = {
  now: { label: t.rowNow, tone: 'papan', icon: CircleDot, filter: 'todo' },
  fill: { label: t.rowFill, tone: 'telat', icon: Clock, filter: 'todo' },
  next: { label: t.rowNext, tone: 'neutral', icon: Hourglass, filter: 'next' },
  done: { label: t.rowDone, tone: 'hadir', icon: CircleCheck, filter: 'done' },
  missed: { label: t.rowMissed, tone: 'alpa', icon: CircleDashed, filter: 'done' },
  locked: { label: t.rowLocked, tone: 'neutral', icon: Lock, filter: 'done' },
  waiting: { label: t.rowWaiting, tone: 'izin', icon: Smartphone, filter: 'done' },
};

export interface AllSessionsView {
  filter: Filter;
  query: string;
  page: number;
}

const FILTER_LABEL: Record<Filter, string> = { todo: t.filterTodo, next: t.filterNext, done: t.filterDone, all: t.filterAll };

/** The rows a view shows, the count per filter and the current page: shared by the laptop table and the phone list. */
function useView(rows: { session: SessionSummary; state: RowState }[], view: AllSessionsView) {
  const q = view.query.trim().toLowerCase();
  const count = (f: Filter) => (f === 'all' ? rows.length : rows.filter((r) => STATE[r.state].filter === f).length);
  const shown = useMemo(
    () =>
      rows.filter(
        (r) =>
          (view.filter === 'all' || STATE[r.state].filter === view.filter) &&
          (!q || [r.session.owner.name, r.session.subject?.name, r.session.teacher?.name].some((v) => v?.toLowerCase().includes(q))),
      ),
    [rows, view.filter, q],
  );
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE));
  const page = Math.min(Math.max(1, view.page), pageCount);
  const slice = shown.slice((page - 1) * PAGE, page * PAGE);
  return { count, shown, pageCount, page, slice };
}

/** Filter and search on ONE row (UIX-01 K4): the filter on the left, the search on the right; they wrap under each other on a phone. */
function Toolbar({ view, onView, count }: { view: AllSessionsView; onView: (patch: Partial<AllSessionsView>) => void; count: (f: Filter) => number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <SegmentedControl label={t.allFilter} value={view.filter} onChange={(f) => onView({ filter: f, page: 1 })} options={FILTERS.map((f) => ({ value: f, label: FILTER_LABEL[f], count: count(f) }))} />
      <SearchBox label={t.allSearch} value={view.query} onChange={(v) => onView({ query: v, page: 1 })} className="w-full sm:w-56" />
    </div>
  );
}

const ITEM_VARIANT: Record<RowState, SessionItemVariant> = { now: 'unfilled', fill: 'unfilled', next: 'next', done: 'done', missed: 'missed', locked: 'locked', waiting: 'waiting' };

/**
 * "Semua sesi" on a phone (B8): the same filter, search and pages of ten as the laptop table, as cards. Before, 101 cards came
 * down in one 11,000 px list and the filter was missing.
 */
export function AllSessionsList({ rows, view, onView }: { rows: { session: SessionSummary; state: RowState }[]; view: AllSessionsView; onView: (patch: Partial<AllSessionsView>) => void }) {
  const { count, shown, pageCount, page, slice } = useView(rows, view);
  return (
    <BoardSection title={t.allTitle} subtitle={t.allSubtitle} count={t.allAside.replace('{n}', String(shown.length))} state="ready">
      <Toolbar view={view} onView={onView} count={count} />
      {shown.length === 0 ? (
        <p className="m-0 text-isi text-tinta-muted">{t.allPhoneEmpty}</p>
      ) : (
        <ul aria-label={t.allTitle} className="m-0 flex list-none flex-col gap-2 p-0">
          {slice.map(({ session: s, state }) => (
            <SessionItem key={s.id} variant={ITEM_VARIANT[state]} time={timeOf(s)} title={titleOf(s)} meta={metaOf(s, true)} href={`/sesi/${s.id}`} linkAs={Link} />
          ))}
        </ul>
      )}
      <Pagination page={page} pageCount={pageCount} total={shown.length} size={PAGE} onPage={(p) => onView({ page: p })} />
    </BoardSection>
  );
}

/**
 * "Semua sesi" on a laptop (PG2, v3 DataTable in V5): toolbar on one row, a table with a sticky head and first column, pages of ten,
 * every row one line of 36 px. Filter, search and page live in the URL (the page passes them in). The state of each row comes from
 * the page's own grouping (groupToday on the server clock), never worked out again here. One row per session: the API has no
 * per-student daily list with jam masuk/pulang yet (TODO(api), docs/ui-v3-audit.md item 7).
 *
 * Status and Tindakan must be in view without scrolling the table sideways, at every laptop width and with a 200-letter subject
 * (UIX-01 V1). Two things make that so: the table has a FIXED layout (the numbers, status and action columns keep their own width, and
 * the two text columns share what is left and cut their text with "…" and a title), and the side column stays under the table until
 * 1536 px, because at 1440 px next to a 288 px column the table would have 773 px for seven columns.
 */
export function AllSessionsTable({ rows, view, onView }: { rows: { session: SessionSummary; state: RowState }[]; view: AllSessionsView; onView: (patch: Partial<AllSessionsView>) => void }) {
  const { count, shown, pageCount, page, slice } = useView(rows, view);

  // Per jam ke-n: how many of its sessions are in (sent, locked, or waiting on a phone). Sessions without a period are "Harian".
  const perPeriod = useMemo(() => {
    const m = new Map<string, { label: string; order: number; done: number; total: number }>();
    for (const r of rows) {
      const key = r.session.period ? String(r.session.period.number) : 'harian';
      const e = m.get(key) ?? { label: r.session.period ? `Jam ${r.session.period.number}` : t.daily, order: r.session.period?.number ?? 99, done: 0, total: 0 };
      e.total += 1;
      if (r.state === 'done' || r.state === 'locked' || r.state === 'waiting') e.done += 1;
      m.set(key, e);
    }
    return [...m.entries()].sort((x, y) => x[1].order - y[1].order).map(([key, e]) => ({ key, label: e.label, value: e.done, of: e.total, text: `${e.done}/${e.total}` }));
  }, [rows]);
  const mostAbsent = useMemo(
    () =>
      rows
        .filter((r) => (r.state === 'done' || r.state === 'locked') && r.session.counts.absent > 0)
        .sort((x, y) => y.session.counts.absent - x.session.counts.absent)
        .slice(0, 6)
        .map(({ session: s }) => ({ key: s.id, label: s.owner.name, detail: s.subject?.name ?? t.daily, value: s.counts.absent, text: t.absentOf.replace('{n}', String(s.counts.absent)) })),
    [rows],
  );

  return (
    <PageColumns
      from="2xl"
      aside={
        <>
          <BoardSection title={t.perPeriodTitle} subtitle={t.perPeriodAside} state="ready">
            <CountList label={t.perPeriodTitle} rows={perPeriod} tone="hadir" />
          </BoardSection>
          <BoardSection title={t.mostAbsentTitle} state={mostAbsent.length > 0 ? 'ready' : 'empty'} emptyText={t.mostAbsentNone}>
            <CountList label={t.mostAbsentTitle} rows={mostAbsent} tone="alpa" />
          </BoardSection>
        </>
      }
    >
      <BoardSection title={t.allTitle} subtitle={t.allSubtitle} count={t.allAside.replace('{n}', String(shown.length))} state="ready">
        <Toolbar view={view} onView={onView} count={count} />
        {shown.length === 0 ? (
          <p className="m-0 text-isi text-tinta-muted">{t.allEmpty}</p>
        ) : (
          <Table bare dense sticky caption={t.allTable} className="min-w-160 table-fixed">
            <colgroup>
              <col />
              <col className="w-38" />
              <col />
              <col className="w-17" />
              <col className="w-25" />
              <col className="w-35" />
              <col className="w-21" />
            </colgroup>
            <TableHead>
              <TableRow>
                <Th>{t.colClassSubject}</Th>
                <Th>{t.colTime}</Th>
                <Th>{t.colTeacher}</Th>
                <Th className="text-right">{t.colPresent}</Th>
                <Th className="text-right">{t.colAbsent}</Th>
                <Th>{t.colStatus}</Th>
                <Th>
                  <span className="sr-only">{t.colAction}</span>
                </Th>
              </TableRow>
            </TableHead>
            <TableBody>
              {slice.map(({ session: s, state }) => {
                const fillable = state === 'now' || state === 'fill';
                const subject = s.subject?.name ?? (s.mode === 'daily' ? t.daily : '–');
                const st = STATE[state];
                return (
                  <TableRow key={s.id}>
                    <Td>
                      <span className="flex min-w-0 items-center gap-2">
                        <Chip tone="papan" square className="min-w-12 shrink-0 justify-center">
                          {s.owner.name}
                        </Chip>
                        <span title={s.topic ? `${subject} · ${t.topicLine.replace('{topic}', s.topic)}` : subject} className="truncate text-isi-strong">
                          {subject}
                          {s.topic && <span className="font-normal text-tinta-muted">{` · ${t.topicLine.replace('{topic}', s.topic)}`}</span>}
                        </span>
                      </span>
                    </Td>
                    <Td className="whitespace-nowrap">
                      <span className="text-isi-strong">{s.period ? `Jam ${s.period.number}` : '–'}</span>
                      {s.period && <span className="text-mini text-tinta-muted">{` · ${dotted(s.period.startsAt)}–${dotted(s.period.endsAt)}`}</span>}
                    </Td>
                    <Td>
                      <span className="flex min-w-0 items-center gap-2">
                        {s.teacher && (
                          <span className="hidden shrink-0 xl:flex">
                            <Avatar name={s.teacher.name} seed={s.teacher.name} size={24} />
                          </span>
                        )}
                        <span title={s.teacher?.name ?? t.noTeacher} className="truncate text-isi">
                          {s.teacher?.name ?? t.noTeacher}
                        </span>
                      </span>
                    </Td>
                    <Td className="whitespace-nowrap text-right text-isi-strong tabular-nums">
                      {state === 'done' || state === 'locked' ? `${s.counts.students - s.counts.absent}/${s.counts.students}` : `–/${s.counts.students}`}
                    </Td>
                    <Td className="whitespace-nowrap text-right text-isi tabular-nums">
                      {(state === 'done' || state === 'locked') && s.counts.absent > 0 ? <span className="font-semibold">{s.counts.absent}</span> : <span className="text-tinta-muted">–</span>}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <Chip tone={st.tone} icon={st.icon}>
                        {st.label}
                      </Chip>
                    </Td>
                    <Td className="!py-0 text-right">
                      <span className="flex justify-end">
                        <Link
                          href={`/sesi/${s.id}`}
                          aria-label={`${fillable ? t.fill : t.view} ${s.owner.name}${s.subject ? ` · ${s.subject.name}` : ''}`}
                          className={cx(buttonStyles({ variant: fillable ? 'soft' : 'outline', size: '36' }), 'whitespace-nowrap no-underline')}
                        >
                          {fillable ? t.fillShort : t.view}
                        </Link>
                      </span>
                    </Td>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        <Pagination page={page} pageCount={pageCount} total={shown.length} size={PAGE} onPage={(p) => onView({ page: p })} />
      </BoardSection>
    </PageColumns>
  );
}
