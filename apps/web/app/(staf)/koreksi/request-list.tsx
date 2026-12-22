'use client';

import type { Correction } from '@absah/contracts';
import { Button, Chip, messages, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import { ArrowRight, Check, Clock, X } from 'lucide-react';
import Link from 'next/link';
import { ago, mayDecide, momentIn, shortDate, type CorrectionRequest } from '@/lib/corrections';
import { longDate } from '@/lib/student-hours';
import { Mark } from '../status-mark';

const t = messages.correctionsPage;
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));

const STATE = {
  pending: { label: t.pending, tone: 'telat', icon: Clock },
  approved: { label: t.approved, tone: 'hadir', icon: Check },
  rejected: { label: t.rejected, tone: 'alpa', icon: X },
} as const;

export interface RequestHandlers {
  userId: string;
  decider: boolean;
  timezone: string;
  now: number;
  busy: boolean;
  onApprove: (items: Correction[]) => void;
  onReject: (items: Correction[]) => void;
}

/** What changed for one student: the old status, an arrow that says "menjadi", the new one. */
function Change({ c }: { c: Correction }) {
  return (
    <span className="flex items-center gap-2">
      <Mark status={c.fromStatus} spelled emptyText={t.emptyFrom} />
      <ArrowRight aria-label={t.becomes} role="img" strokeWidth={1.75} className="size-4 text-tinta-muted" />
      <Mark status={c.toStatus} spelled />
    </span>
  );
}

/** The decision: the two buttons while it waits for this person, otherwise the state, who decided, when and the note. */
function Decision({ c, h }: { c: Correction; h: RequestHandlers }) {
  const state = STATE[c.status];
  if (c.status === 'pending' && h.decider && mayDecide(c, h.userId)) {
    return (
      <span className="flex shrink-0 gap-2">
        <Button size="44" variant="soft" disabled={h.busy} aria-label={fill(t.approveOne, { name: c.student.name })} onClick={() => h.onApprove([c])}>
          {t.approve}
        </Button>
        <Button size="44" variant="outline" disabled={h.busy} aria-label={fill(t.rejectOne, { name: c.student.name })} onClick={() => h.onReject([c])}>
          {t.reject}
        </Button>
      </span>
    );
  }
  const decided = c.decidedBy ? `${fill(t.decidedBy, { name: c.decidedBy.name })}${c.decidedAt ? ` · ${momentIn(c.decidedAt, h.timezone)}` : ''}` : null;
  const hint = decided ?? (c.status === 'pending' && h.decider ? t.waitingForOthers : null);
  return (
    <span className="flex min-w-0 flex-col items-start gap-1 py-1 xl:gap-0">
      <span className="flex min-w-0 max-w-full items-center gap-2">
        <Chip tone={state.tone} icon={state.icon}>
          {state.label}
        </Chip>
        {hint && (
          <span className="truncate text-mini text-tinta-muted" title={hint}>
            {hint}
          </span>
        )}
      </span>
      {c.decisionNote && (
        <span className="max-w-full truncate text-small text-tinta-muted" title={c.decisionNote}>
          {fill(t.noteIs, { note: c.decisionNote })}
        </span>
      )}
    </span>
  );
}

/** One request, as a line: the lesson, who asked and when, the reason, and "Setujui/Tolak semua" when it has more than one open student. */
function RequestHead({ r, h }: { r: CorrectionRequest; h: RequestHandlers }) {
  const { session } = r;
  const open = openOf(r, h);
  const title = titleOf(r);
  return (
    <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
      <span className="flex min-w-0 flex-1 basis-80 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Chip tone="papan" square>
            {session.ownerName}
          </Chip>
          <span className="text-isi-strong">{title}</span>
          <Link className="text-small font-semibold text-papan" href={`/sesi/${session.id}`} aria-label={fill(t.viewSessionOf, { owner: session.ownerName, title })}>
            {t.viewSession}
          </Link>
        </span>
        <span className="text-small text-tinta-muted">
          {longDate(session.schoolDate)} · {fill(t.askedBy, { name: r.requestedBy?.name ?? t.deletedUser })}
          <span title={momentIn(r.createdAt, h.timezone)}> · {ago(r.createdAt, h.now)}</span>
        </span>
        <span className="line-clamp-2 text-small text-tinta" title={r.reason}>
          {fill(t.reasonIs, { reason: r.reason })}
        </span>
      </span>
      {open.length > 1 && <GroupButtons open={open} h={h} />}
    </span>
  );
}

const rowLabel = (c: Correction) => fill(t.rowLabel, { name: c.student.name });

const titleOf = (r: CorrectionRequest) => [r.session.subject, r.session.period ? `Jam ${r.session.period}` : null].filter(Boolean).join(' · ');
const openOf = (r: CorrectionRequest, h: RequestHandlers) => (h.decider ? r.items.filter((c) => mayDecide(c, h.userId)) : []);

/** The buttons that decide every open student of one request at once. */
function GroupButtons({ open, h }: { open: Correction[]; h: RequestHandlers }) {
  return (
    <span className="flex gap-2">
      <Button size="44" variant="outline" disabled={h.busy} className="lg:min-h-8" onClick={() => h.onReject(open)}>
        {fill(t.rejectAll, { n: open.length })}
      </Button>
      <Button size="44" variant="soft" disabled={h.busy} className="lg:min-h-8" onClick={() => h.onApprove(open)}>
        {fill(t.approveAll, { n: open.length })}
      </Button>
    </span>
  );
}

/**
 * From 1280 px: one 44 px row per student (who, what changed, which lesson and who asked, why, the decision). A request with more
 * than one open student ends with a line holding "Tolak semua / Setujui semua", so the first row is never pushed down by a header.
 * The reason takes the width that is left and shows two lines (the whole text is its title); the list below 1280 px shows it whole.
 * The student's cell holds the rombel and the date of the lesson under the name, so the reason keeps about 200 px at 1280 px.
 */
export function RequestTable({ requests, h }: { requests: CorrectionRequest[]; h: RequestHandlers }) {
  return (
    <Table flat caption={t.table} className="w-full table-fixed">
      <TableHead>
        <TableRow>
          <Th className="w-44 !pr-3">{t.colStudent}</Th>
          <Th className="w-44 !px-3">{t.colChange}</Th>
          <Th className="w-36 !px-3">{t.colSession}</Th>
          <Th className="!px-3">{t.colReason}</Th>
          <Th className="w-44 !pl-3">{t.colDecision}</Th>
        </TableRow>
      </TableHead>
      <TableBody>
        {requests.map((r) => {
          const open = openOf(r, h);
          const title = titleOf(r);
          return (
            <RequestRows key={r.key} r={r} h={h} title={title} footer={open.length > 1 ? { open, text: fill(t.groupHint, { title, n: open.length }) } : null} />
          );
        })}
      </TableBody>
    </Table>
  );
}

function RequestRows({ r, h, title, footer }: { r: CorrectionRequest; h: RequestHandlers; title: string; footer: { open: Correction[]; text: string } | null }) {
  const { session } = r;
  return (
    <>
      {r.items.map((c) => (
        <TableRow key={c.id} aria-label={rowLabel(c)}>
          <Th scope="row" className="!pr-3 !py-0 font-normal">
            <span className="flex min-w-0 flex-col leading-4">
              <span className="truncate text-isi-strong" title={c.student.name}>
                {c.student.name}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 text-mini text-tinta-muted">
                <Chip tone="papan" square className="!h-4 !px-1">
                  {c.student.className}
                </Chip>
                <span className="truncate" title={longDate(session.schoolDate)}>
                  {shortDate(session.schoolDate)}
                </span>
              </span>
            </span>
          </Th>
          <Td className="!px-3 !py-0">
            <Change c={c} />
          </Td>
          <Td className="!px-3 !py-0">
            <span className="flex min-w-0 flex-col leading-4" title={`${session.ownerName} · ${longDate(session.schoolDate)}`}>
              <Link className="truncate text-small font-semibold text-papan" href={`/sesi/${session.id}`} aria-label={fill(t.viewSessionOf, { owner: session.ownerName, title })}>
                {title}
              </Link>
              <span className="truncate text-mini text-tinta-muted" title={momentIn(r.createdAt, h.timezone)}>
                {r.requestedBy?.name ?? t.deletedUser} · {ago(r.createdAt, h.now)}
              </span>
            </span>
          </Td>
          <Td className="!px-3 !py-0">
            <span className="line-clamp-2 text-small leading-4" title={r.reason}>
              {r.reason}
            </span>
          </Td>
          <Td className="!pl-3 !py-0">
            <Decision c={c} h={h} />
          </Td>
        </TableRow>
      ))}
      {footer && (
        <TableRow>
          <Td colSpan={5} className="bg-ubin !py-1">
            <span className="flex items-center justify-between gap-4">
              <span className="min-w-0 truncate text-small text-tinta-muted">{footer.text}</span>
              <GroupButtons open={footer.open} h={h} />
            </span>
          </Td>
        </TableRow>
      )}
    </>
  );
}

/** Phone and narrow laptop: a full-width list divided by lines, the buttons under each student. */
export function RequestList({ requests, h }: { requests: CorrectionRequest[]; h: RequestHandlers }) {
  return (
    <ul aria-label={t.table} className="m-0 flex list-none flex-col p-0">
      {requests.map((r) => (
        <li key={r.key} className="border-b border-hairline last:border-b-0">
          <div className="bg-ubin px-4 lg:px-6">
            <RequestHead r={r} h={h} />
          </div>
          <ul className="m-0 flex list-none flex-col p-0">
            {r.items.map((c) => (
              <li key={c.id} aria-label={rowLabel(c)} className="flex flex-col gap-2 border-t border-hairline px-4 py-3 first:border-t-0 lg:px-6">
                <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <span className="flex items-center gap-2">
                    <span className="text-isi-strong">{c.student.name}</span>
                    <Chip tone="papan" square>
                      {c.student.className}
                    </Chip>
                  </span>
                  <Change c={c} />
                </span>
                <Decision c={c} h={h} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
