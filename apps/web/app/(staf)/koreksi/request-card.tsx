'use client';

import type { Correction } from '@absah/contracts';
import { Avatar, Button, Card, Chip } from '@absah/ui';
import { ArrowRight, Check, Clock, X } from 'lucide-react';
import Link from 'next/link';
import { ago, mayDecide, momentIn, type CorrectionRequest } from '@/lib/corrections';
import { longDate } from '@/lib/student-hours';
import { Mark } from '../status-mark';

const STATE = {
  pending: { label: 'Menunggu', tone: 'telat', icon: Clock },
  approved: { label: 'Disetujui', tone: 'hadir', icon: Check },
  rejected: { label: 'Ditolak', tone: 'alpa', icon: X },
} as const;

function Row({ c, userId, decider, timezone, busy, onApprove, onReject }: { c: Correction; userId: string; decider: boolean; timezone: string; busy: boolean; onApprove: (items: Correction[]) => void; onReject: (items: Correction[]) => void }) {
  const state = STATE[c.status];
  return (
    <li aria-label={`Koreksi ${c.student.name}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline py-3 first:border-t-0">
      <span className="flex min-w-0 flex-1 basis-60 flex-col gap-2">
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={c.student.name} seed={c.student.enrollmentId} size={30} />
          <span className="flex min-w-0 flex-col">
            <span className="text-small font-semibold">{c.student.name}</span>
            <span className="text-mini text-tinta-muted">{c.student.className}</span>
          </span>
        </span>
        <span className="flex items-center gap-2">
          <Mark status={c.fromStatus} spelled emptyText="Kosong" />
          <ArrowRight aria-label="menjadi" role="img" strokeWidth={1.75} className="size-4 text-tinta-muted" />
          <Mark status={c.toStatus} spelled />
        </span>
      </span>
      {c.status === 'pending' && decider && mayDecide(c, userId) ? (
        <span className="flex shrink-0 gap-2">
          <Button disabled={busy} aria-label={`Setujui koreksi ${c.student.name}`} onClick={() => onApprove([c])}>
            Setujui
          </Button>
          <Button variant="secondary" disabled={busy} aria-label={`Tolak koreksi ${c.student.name}`} onClick={() => onReject([c])}>
            Tolak
          </Button>
        </span>
      ) : (
        <span className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
          <Chip tone={state.tone} icon={state.icon}>
            {state.label}
          </Chip>
          {c.status === 'pending' && decider && <span className="text-mini text-tinta-muted">Diputuskan wakasek atau kepala sekolah lain</span>}
          {c.decidedBy && (
            <span className="text-mini text-tinta-muted">
              oleh {c.decidedBy.name}
              {c.decidedAt ? ` · ${momentIn(c.decidedAt, timezone)}` : ''}
            </span>
          )}
        </span>
      )}
      {c.decisionNote && <p className="m-0 basis-full text-small text-tinta-muted">Catatan: “{c.decisionNote}”</p>}
    </li>
  );
}

/** One request: the lesson, who asked and why, and each student's change with the buttons to decide it. */
export function RequestCard({
  request,
  userId,
  decider,
  timezone,
  now,
  busy,
  onApprove,
  onReject,
}: {
  request: CorrectionRequest;
  userId: string;
  decider: boolean;
  timezone: string;
  now: number;
  busy: boolean;
  onApprove: (items: Correction[]) => void;
  onReject: (items: Correction[]) => void;
}) {
  const { session } = request;
  const open = decider ? request.items.filter((c) => mayDecide(c, userId)) : [];
  const title = [session.subject, session.period ? `Jam ${session.period}` : null].filter(Boolean).join(' · ');
  const id = `koreksi-${request.key.replace(/[^a-z0-9]/gi, '').slice(0, 24)}`;

  return (
    <Card as="section" aria-labelledby={id} className="flex flex-col gap-3">
      <header className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <h2 id={id} className="m-0 flex min-w-0 flex-wrap items-center gap-2 text-body-strong">
            <Chip square tone="papan">
              {session.ownerName}
            </Chip>
            {title}
          </h2>
          <Link className="shrink-0 text-small font-semibold text-papan" href={`/sesi/${session.id}`} aria-label={`Lihat sesi ${session.ownerName} ${title}`}>
            Lihat sesi
          </Link>
        </div>
        <p className="m-0 text-small text-tinta-muted">
          Presensi {longDate(session.schoolDate)} · diajukan oleh {request.requestedBy?.name ?? 'pengguna yang sudah dihapus'}
          <span title={momentIn(request.createdAt, timezone)}> · {ago(request.createdAt, now)}</span>
        </p>
      </header>
      <p className="m-0 rounded-md bg-ubin px-3 py-2 text-body">
        <span className="block text-mini font-semibold text-tinta-muted">Alasan</span>“{request.reason}”
      </p>
      <ul className="m-0 flex list-none flex-col p-0">
        {request.items.map((c) => (
          <Row key={c.id} c={c} userId={userId} decider={decider} timezone={timezone} busy={busy} onApprove={onApprove} onReject={onReject} />
        ))}
      </ul>
      {open.length > 1 && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-hairline pt-3">
          <Button variant="secondary" disabled={busy} onClick={() => onReject(open)}>
            Tolak semua ({open.length})
          </Button>
          <Button disabled={busy} onClick={() => onApprove(open)}>
            Setujui semua ({open.length})
          </Button>
        </div>
      )}
    </Card>
  );
}
