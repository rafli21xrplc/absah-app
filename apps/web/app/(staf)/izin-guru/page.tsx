'use client';

import { TEACHER_LEAVE_KINDS, TeacherLeave, TeacherLeaveList, type TeacherLeaveKind } from '@absah/contracts';
import { Avatar, Banner, Button, Card, Chip, DataHeader, DateInput, Dialog, EmptyState, Field, LoadingState, PageMain, SegmentedControl, Textarea } from '@absah/ui';
import { Suspense, useEffect, useRef, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { dateRangeLabel, LEAVE_STATUS_LABELS, todayIn } from '@/lib/leave';
import { leaveSpanDays, leaveTiming, mayCancelTeacherLeave, splitMyLeaves, TEACHER_CHECKIN, TEACHER_LEAVE_DECIDING, TEACHER_LEAVE_KIND_LABELS, teacherLeaveProblem, waitingFirst } from '@/lib/teacher';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';

const KIND_TONE = { sakit: 'sakit', izin: 'izin', dinas: 'papan' } as const satisfies Record<TeacherLeaveKind, 'sakit' | 'izin' | 'papan'>;
const STATUS_TONE = { pending: 'telat', approved: 'hadir', rejected: 'alpa', cancelled: 'neutral' } as const satisfies Record<TeacherLeave['status'], 'telat' | 'hadir' | 'alpa' | 'neutral'>;
const messageOf = (err: unknown) => (err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu kirim lagi.');

/** "6 Des – 8 Des · 3 hari" */
const spanLabel = (l: { startsOn: string; endsOn: string }) => {
  const days = leaveSpanDays(l.startsOn, l.endsOn);
  return `${dateRangeLabel(l.startsOn, l.endsOn)}${days > 1 ? ` · ${days} hari` : ''}`;
};

/** Izin guru (GRU-02): a teacher asks and withdraws; the wakasek (or kepsek, admin) decides, never on their own izin. */
function IzinGuru() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timezone);
  const teaches = hasRole(...TEACHER_CHECKIN);
  const decides = hasRole(...TEACHER_LEAVE_DECIDING);
  const [params, setParams] = useUrlState();
  const [mine, setMine] = useState<TeacherLeave[] | null>(null);
  const [waiting, setWaiting] = useState<TeacherLeave[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const [asking, setAsking] = useState(0);
  const [rejecting, setRejecting] = useState<TeacherLeave | null>(null);
  const [withdrawing, setWithdrawing] = useState<TeacherLeave | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const load = () => setReloads((n) => n + 1);

  useEffect(() => {
    if (!schoolId) return;
    if (teaches) {
      api('/teacher-leaves?status=all&mine=true', TeacherLeaveList, { schoolId })
        .then((r) => setMine(r.items))
        .catch(() => setError('Tidak bisa memuat izin Anda.'));
    }
    if (decides) {
      api('/teacher-leaves?status=pending', TeacherLeaveList, { schoolId })
        .then((r) => setWaiting(r.items.filter((l) => l.teacher.id !== me.user.id)))
        .catch(() => setError('Tidak bisa memuat izin yang menunggu.'));
    }
  }, [schoolId, teaches, decides, me.user.id, reloads]);

  async function act(leave: TeacherLeave, path: 'decide' | 'cancel', body: object, done: string): Promise<boolean> {
    setError(null);
    setNotice(null);
    setBusy(leave.id);
    try {
      await api(`/teacher-leaves/${leave.id}/${path}`, TeacherLeave, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body });
      setNotice(done);
      return true;
    } catch (err) {
      setError(messageOf(err));
      return false;
    } finally {
      setBusy(null);
      load();
    }
  }

  const queue = waitingFirst(waiting ?? []);
  const { active, history } = splitMyLeaves(mine ?? [], today);
  const asked = params.get('tampil');
  const view = asked === 'riwayat' || asked === 'berjalan' ? asked : active.length === 0 && history.length > 0 ? 'riwayat' : 'berjalan';
  const shown = view === 'riwayat' ? history : active;
  const loading = (teaches && !mine) || (decides && !waiting);

  return (
    <PageMain width="full">
      <DataHeader
        title="Izin guru"
        subtitle={decides ? 'Putuskan izin guru yang menunggu' + (teaches ? ', atau ajukan izin Anda sendiri.' : '.') : 'Ajukan izin sakit, izin, atau dinas luar. Wakasek yang memutuskan.'}
        actions={
          teaches ? (
            <Button variant="stabilo" onClick={() => setAsking((n) => n + 1)}>
              Ajukan izin
            </Button>
          ) : undefined
        }
      />
      {error && <Banner kind="error">{error}</Banner>}
      {notice && (
        <Banner kind="info" title="Tersimpan">
          {notice}
        </Banner>
      )}
      {loading && !error && <LoadingState variant="cards" />}

      {decides && waiting && (
        <section className="flex flex-col gap-3" aria-labelledby="menunggu">
          <h2 id="menunggu" className="m-0 text-judul-kecil">
            Menunggu keputusan{queue.length > 0 ? ` (${queue.length})` : ''}
          </h2>
          {queue.length === 0 ? (
            <EmptyState kind="done" title="Tidak ada izin guru yang menunggu." />
          ) : (
            <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0 xl:grid-cols-2 2xl:grid-cols-3">
              {queue.map((l) => (
                <Card as="li" key={l.id} aria-label={`Izin ${l.teacher.name}`} className="flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <Avatar name={l.teacher.name} seed={l.teacher.id} size={36} />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="font-semibold">{l.teacher.name}</span>
                      <span className="text-small text-tinta-muted">{leaveTiming(l, today) ?? 'Sudah lewat'}</span>
                    </div>
                    <Chip tone={KIND_TONE[l.kind]}>{TEACHER_LEAVE_KIND_LABELS[l.kind]}</Chip>
                  </div>
                  <p className="m-0 text-isi tabular-nums">{spanLabel(l)}</p>
                  <p className="m-0 text-isi text-tinta-muted">“{l.reason}”</p>
                  <div className="flex flex-wrap gap-2">
                    <Button loading={busy === l.id} disabled={busy !== null && busy !== l.id} onClick={() => void act(l, 'decide', { approve: true }, `Izin ${l.teacher.name} disetujui.`)}>
                      Setujui
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={busy !== null}
                      onClick={() => {
                        setRejectNote('');
                        setRejecting(l);
                      }}
                    >
                      Tolak
                    </Button>
                  </div>
                </Card>
              ))}
            </ul>
          )}
        </section>
      )}

      {teaches && mine && (
        <section className="flex flex-col gap-3" aria-labelledby="saya">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="saya" className="m-0 text-judul-kecil">
              Izin saya
            </h2>
            {mine.length > 0 && (
              <SegmentedControl
                label="Tampilkan"
                value={view}
                onChange={(v) => setParams({ tampil: v })}
                options={[
                  { value: 'berjalan', label: 'Berjalan', count: active.length },
                  { value: 'riwayat', label: 'Riwayat', count: history.length },
                ]}
              />
            )}
          </div>
          {mine.length === 0 ? (
            <EmptyState kind="empty" title="Belum ada izin." action={<Button onClick={() => setAsking((n) => n + 1)}>Ajukan izin</Button>}>
              Izin yang Anda ajukan dan keputusannya muncul di sini.
            </EmptyState>
          ) : shown.length === 0 ? (
            <EmptyState kind="done" title={view === 'riwayat' ? 'Belum ada riwayat izin.' : 'Tidak ada izin yang sedang berjalan.'} />
          ) : (
            <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0 xl:grid-cols-2 2xl:grid-cols-3">
              {shown.map((l) => {
                const timing = l.status === 'approved' || l.status === 'pending' ? leaveTiming(l, today) : null;
                return (
                  <Card as="li" key={l.id} aria-label={`Izin ${l.startsOn}`} className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone={KIND_TONE[l.kind]}>{TEACHER_LEAVE_KIND_LABELS[l.kind]}</Chip>
                      <Chip tone={STATUS_TONE[l.status]}>{LEAVE_STATUS_LABELS[l.status]}</Chip>
                      {timing && <span className="text-small text-tinta-muted">{timing}</span>}
                    </div>
                    <p className="m-0 text-isi tabular-nums">{spanLabel(l)}</p>
                    <p className="m-0 text-isi text-tinta-muted">“{l.reason}”</p>
                    {l.decidedBy && l.status !== 'pending' && l.status !== 'cancelled' && (
                      <p className="m-0 text-small text-tinta-muted">
                        {l.status === 'approved' ? 'Disetujui' : 'Ditolak'} oleh {l.decidedBy.name}
                        {l.decisionNote ? ` · Catatan: ${l.decisionNote}` : ''}
                      </p>
                    )}
                    {mayCancelTeacherLeave(l, today) && (
                      <div>
                        <Button variant="secondary" onClick={() => setWithdrawing(l)}>
                          Batalkan izin
                        </Button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </ul>
          )}
        </section>
      )}
      {!teaches && !decides && <EmptyState kind="noAccess" title="Peran Anda tidak memakai izin guru." />}

      {teaches && (
        <AskDialog
          key={asking}
          open={asking > 0}
          schoolId={schoolId}
          today={today}
          onClose={() => setAsking(0)}
          onDone={() => {
            setError(null);
            setNotice('Izin terkirim. Wakasek akan memutuskan.');
            setParams({ tampil: 'berjalan' });
            load();
          }}
        />
      )}

      <Dialog
        open={rejecting !== null}
        onOpenChange={(o) => !o && setRejecting(null)}
        title={`Tolak izin ${rejecting?.teacher.name ?? ''}`}
        description={rejecting ? `${TEACHER_LEAVE_KIND_LABELS[rejecting.kind]}, ${spanLabel(rejecting)}. Guru ini akan melihat catatan Anda.` : undefined}
        actions={
          <Button
            loading={busy !== null}
            onClick={() => {
              if (!rejecting) return;
              const note = rejectNote.trim();
              void act(rejecting, 'decide', { approve: false, ...(note ? { note } : {}) }, `Izin ${rejecting.teacher.name} ditolak.`).then((ok) => ok && setRejecting(null));
            }}
          >
            Tolak izin
          </Button>
        }
      >
        <Field label="Alasan penolakan" optional>
          <Textarea value={rejectNote} maxLength={300} rows={3} onChange={(e) => setRejectNote(e.target.value)} />
        </Field>
      </Dialog>

      <Dialog
        open={withdrawing !== null}
        onOpenChange={(o) => !o && setWithdrawing(null)}
        title="Batalkan izin ini?"
        description={withdrawing ? `${TEACHER_LEAVE_KIND_LABELS[withdrawing.kind]}, ${spanLabel(withdrawing)}. Setelah dibatalkan, Anda dihitung hadir seperti biasa.` : undefined}
        alert
        actions={
          <Button
            loading={busy !== null}
            onClick={() => {
              if (withdrawing) void act(withdrawing, 'cancel', {}, 'Izin dibatalkan.').then((ok) => ok && setWithdrawing(null));
            }}
          >
            Ya, batalkan
          </Button>
        }
      />
    </PageMain>
  );
}

function AskDialog({ open, schoolId, today, onClose, onDone }: { open: boolean; schoolId: string | null; today: string; onClose: () => void; onDone: () => void }) {
  const [kind, setKind] = useState<TeacherLeaveKind>('sakit');
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState(today);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One key per form content: a retry after a lost answer is the same izin; any edit is a new one.
  const key = useRef<string | null>(null);
  const edit = <T,>(set: (v: T) => void) => (v: T) => {
    key.current = null;
    set(v);
  };

  async function submit() {
    const problem = teacherLeaveProblem({ startsOn, endsOn, reason });
    if (problem) return setError(problem);
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    try {
      await api('/teacher-leaves', TeacherLeave, { method: 'POST', schoolId, idempotencyKey: key.current, body: { kind, startsOn, endsOn, reason } });
      key.current = null;
      onDone();
      onClose();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const days = startsOn && endsOn && endsOn >= startsOn ? leaveSpanDays(startsOn, endsOn) : 0;
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Ajukan izin"
      description="Wakasek akan memutuskan. Anda bisa membatalkannya selama belum lewat."
      actions={
        <Button loading={busy} onClick={() => void submit()}>
          Kirim izin
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <SegmentedControl
          label="Jenis"
          value={kind}
          onChange={edit(setKind)}
          options={TEACHER_LEAVE_KINDS.map((k) => ({ value: k, label: TEACHER_LEAVE_KIND_LABELS[k] }))}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Mulai">
            <DateInput
              type="date"
              value={startsOn}
              onChange={(e) => {
                key.current = null;
                setStartsOn(e.target.value);
                if (endsOn < e.target.value) setEndsOn(e.target.value);
              }}
            />
          </Field>
          <Field label="Selesai">
            <DateInput type="date" value={endsOn} min={startsOn} onChange={(e) => edit(setEndsOn)(e.target.value)} />
          </Field>
        </div>
        {days > 0 && <p className="m-0 text-small text-tinta-muted">{days === 1 ? '1 hari' : `${days} hari`}</p>}
        <Field label="Alasan" hint="Singkat saja, misalnya “Demam, kata dokter istirahat”.">
          <Textarea value={reason} rows={3} maxLength={500} onChange={(e) => edit(setReason)(e.target.value)} />
        </Field>
        {error && <Banner kind="error">{error}</Banner>}
      </div>
    </Dialog>
  );
}

export default function IzinGuruPage() {
  return (
    <IfCap
      name="teacher.attendance"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Izin guru belum diaktifkan." />
        </PageMain>
      }
    >
      <Suspense>
        <IzinGuru />
      </Suspense>
    </IfCap>
  );
}
