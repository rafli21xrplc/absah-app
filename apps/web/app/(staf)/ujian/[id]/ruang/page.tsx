'use client';

import { ClassList, type ExamPeriod, ExamPeriodList, ExamRoom, ExamRoomList, SeatStudentsResult, SchoolMembersResponse } from '@absah/contracts';
import { Badge, Banner, Button, buttonStyles, Card, cx, DataCard, DataHeader, Dialog, EmptyState, ErrorState, Field, Input, PageMain, Select, SkeletonRows } from '@absah/ui';
import { ArrowLeft, ChevronRight, DoorOpen, UserRound } from 'lucide-react';
import Link from 'next/link';
import { z } from 'zod';
import { use, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { EXAM_MANAGING, EXAM_VIEWING, examWindowLabel } from '@/lib/exam';
import { staffCandidates } from '@/lib/school-staff';
import { useWorkspace } from '@/lib/workspace';
import { ExamGate, PeriodTabs } from '../../exam-parts';

const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');

/** Ruang ujian (UJN-03): rooms of one exam, their pengawas, and who sits where (a whole rombel at a time). */
function Rooms({ periodId }: { periodId: string }) {
  const { schoolId, hasRole } = useWorkspace();
  const manage = hasRole(...EXAM_MANAGING);
  const [period, setPeriod] = useState<ExamPeriod | null>(null);
  const [list, setList] = useState<ExamRoomList | null>(null);
  const [classes, setClasses] = useState<ClassList['items']>([]);
  const [staff, setStaff] = useState<{ userId: string; name: string }[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ExamRoom | null>(null);

  const load = useCallback(() => {
    if (!schoolId) return;
    api(`/exam/periods/${periodId}/rooms`, ExamRoomList, { schoolId })
      .then((r) => {
        setLoadError(null);
        setList(r);
      })
      .catch((err: unknown) => setLoadError(err instanceof ApiError ? err.message : 'Tidak bisa memuat ruang.'));
  }, [schoolId, periodId]);
  useEffect(load, [load]);

  useEffect(() => {
    if (!schoolId) return;
    api('/exam/periods?includeClosed=true', ExamPeriodList, { schoolId })
      .then((r) => setPeriod(r.items.find((p) => p.id === periodId) ?? null))
      .catch(() => undefined);
  }, [schoolId, periodId]);

  useEffect(() => {
    if (!schoolId || !manage) return;
    api('/classes', ClassList, { schoolId }).then((r) => setClasses(r.items)).catch(() => undefined);
    api('/school/members', SchoolMembersResponse, { schoolId }).then((r) => setStaff(staffCandidates(r.items))).catch(() => setStaff([]));
  }, [schoolId, manage]);

  async function seat(room: ExamRoom, classId: string) {
    if (!classId) return;
    setError(null);
    setNotice(null);
    try {
      const r = await api(`/exam/rooms/${room.id}/students`, SeatStudentsResult, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body: { classId } });
      setNotice(`${room.name}: ${r.added} siswa ditambahkan, ${r.moved} dipindah dari ruang lain, ${r.unchanged} sudah di sini. Terisi ${r.seated}.`);
      load();
    } catch (err) {
      setError(err instanceof ApiError && (err.body.details as { reason?: string } | undefined)?.reason === 'room_full' ? `Ruang ${room.name} tidak muat; tidak ada yang dipindahkan.` : err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal.');
    }
  }

  async function remove(room: ExamRoom) {
    setRemoving(null);
    setError(null);
    try {
      await api(`/exam/rooms/${room.id}`, z.null(), { method: 'DELETE', schoolId, idempotencyKey: newIdempotencyKey() });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum terhapus. Periksa sinyal.');
    }
  }

  const items = list?.items ?? [];
  const seated = items.reduce((n, r) => n + r.seated, 0);
  const noSupervisor = items.filter((r) => !r.supervisor).length;

  return (
    <PageMain width="full">
      <DataHeader
        title={period ? `Ruang ujian ${period.name}` : 'Ruang ujian'}
        {...(period ? { subtitle: examWindowLabel(period.startsOn, period.endsOn) } : {})}
        actions={
          <Link className={linkButton} href="/ujian">
            <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Ujian
          </Link>
        }
      />
      <PeriodTabs periodId={periodId} />

      {error && <Banner kind="error">{error}</Banner>}
      {notice && (
        <Banner kind="info" title="Tempat duduk diperbarui">
          <span role="status">{notice}</span>
        </Banner>
      )}
      {list && (
        <ul aria-label="Ringkasan ruang" className="m-0 flex list-none flex-wrap gap-2 p-0">
          <li>
            <Badge tone={list.unseated > 0 ? 'alpa' : 'hadir'}>
              <span role="status">{list.unseated > 0 ? `${list.unseated} siswa belum punya ruang.` : 'Semua siswa sudah punya ruang.'}</span>
            </Badge>
          </li>
          <li>
            <Badge tone="netral">
              {items.length} ruang · {seated} siswa duduk
            </Badge>
          </li>
          {noSupervisor > 0 && (
            <li>
              <Badge tone="telat">{noSupervisor} ruang tanpa pengawas</Badge>
            </li>
          )}
        </ul>
      )}

      <div className={manage ? 'grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]' : 'flex flex-col gap-4'}>
        <DataCard title="Semua ruang" {...(list ? { aside: `${items.length} ruang` } : {})}>
          {loadError && <ErrorState headingLevel="h3" title={loadError} onRetry={load} />}
          {!list && !loadError && <SkeletonRows count={3} />}
          {list && items.length === 0 && (
            <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada ruang.">
              {manage ? 'Tambahkan ruang, lalu isi dengan satu rombel sekaligus.' : 'Wakasek kurikulum menyiapkan ruangnya.'}
            </EmptyState>
          )}
          {items.length > 0 && (
            <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-2 2xl:grid-cols-3">
              {items.map((r) => {
                const full = r.capacity !== null && r.seated >= r.capacity;
                return (
                  <li key={r.id} aria-label={r.name} className="box-border flex min-w-0 flex-col gap-3 rounded-md border border-garis bg-kapur-raised p-4">
                    <Link href={`/ujian/ruang/${r.id}`} className="flex min-w-0 items-center gap-3 text-tinta no-underline hover:text-papan">
                      <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-papan-soft text-papan">
                        <DoorOpen strokeWidth={1.75} className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-body-strong">{r.name}</span>
                      <ChevronRight aria-hidden strokeWidth={1.75} className="size-4 text-tinta-muted" />
                    </Link>
                    <span className="flex flex-col gap-1">
                      <span className="flex items-baseline justify-between text-small">
                        <span className="text-tinta-muted">Terisi</span>
                        <span className="tabular-nums text-isi-strong">
                          {r.seated}
                          {r.capacity !== null ? ` dari ${r.capacity}` : ''} siswa
                        </span>
                      </span>
                      {r.capacity !== null && (
                        <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-kapur">
                          <span className={cx('block h-full rounded-full', full ? 'bg-telat' : 'bg-papan')} style={{ width: `${Math.min(100, Math.round((r.seated / r.capacity) * 100))}%` }} />
                        </span>
                      )}
                    </span>
                    <span className={cx('flex items-center gap-2 text-small', r.supervisor ? 'text-tinta' : 'text-telat')}>
                      <UserRound aria-hidden strokeWidth={1.75} className="size-4" />
                      {r.supervisor ? `Pengawas: ${r.supervisor.name}` : 'Pengawas: belum ada'}
                    </span>
                    {manage && (
                      <span className="flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
                        <Select value="" aria-label={`Isi ${r.name} dengan rombel`} onChange={(e) => void seat(r, e.target.value)}>
                          <option value="">Isi dengan rombel…</option>
                          {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </Select>
                        <Button variant="ghost" size="36" type="button" onClick={() => setRemoving(r)}>
                          Hapus
                        </Button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </DataCard>

        {manage && (
          <div className="flex min-w-0 flex-col gap-4">
            <NewRoom periodId={periodId} schoolId={schoolId} staff={staff} onCreated={load} />
            <Card tone="muted" className="flex flex-col gap-2">
              <h2 className="m-0 text-body-strong">Cara mengisi ruang</h2>
              <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
                <li>Satu rombel masuk sekaligus. Siswa yang sudah duduk di ruang lain dipindah ke sini.</li>
                <li>Bila ruang tidak muat, tidak ada siswa yang dipindahkan.</li>
                <li>Pengawas melihat ruangnya di halaman Ujian dan mencatat kehadiran di sana.</li>
              </ul>
            </Card>
          </div>
        )}
      </div>

      {removing && (
        <Dialog
          alert
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          title={`Hapus ruang ${removing.name}?`}
          description="Tempat duduk di dalamnya ikut terhapus. Siswanya kembali belum punya ruang."
          actions={
            <Button variant="danger" onClick={() => void remove(removing)}>
              Ya, hapus
            </Button>
          }
        />
      )}
    </PageMain>
  );
}

function NewRoom({ periodId, schoolId, staff, onCreated }: { periodId: string; schoolId: string | null; staff: { userId: string; name: string }[]; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState('');
  const [supervisorId, setSupervisorId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const key = useRef<string | null>(null);
  const edit = (fn: () => void) => {
    key.current = null;
    setError(null);
    fn();
  };

  async function create(e: FormEvent) {
    e.preventDefault();
    const size = capacity.trim() === '' ? null : Number(capacity);
    if (!name.trim()) return setError('Tulis nama ruang.');
    if (size !== null && (!Number.isInteger(size) || size < 1 || size > 500)) return setError('Kapasitas harus bilangan bulat 1 sampai 500.');
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    try {
      await api(`/exam/periods/${periodId}/rooms`, ExamRoom, { method: 'POST', schoolId, idempotencyKey: key.current, body: { name: name.trim(), capacity: size, supervisorId: supervisorId || null } });
      key.current = null;
      setName('');
      setCapacity('');
      setSupervisorId('');
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu kirim lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" aria-labelledby="ruang-baru" className="flex flex-col gap-4">
      <h2 id="ruang-baru" className="m-0 text-body-strong">
        Ruang baru
      </h2>
      <form onSubmit={(e) => void create(e)} aria-label="Ruang baru" className="flex flex-col gap-4">
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
          <Field label="Nama ruang">
            <Input value={name} maxLength={40} placeholder="R1" onChange={(e) => edit(() => setName(e.target.value))} />
          </Field>
          <Field label="Kapasitas" optional>
            <Input inputMode="numeric" value={capacity} maxLength={3} placeholder="32" onChange={(e) => edit(() => setCapacity(e.target.value))} />
          </Field>
        </div>
        <Field label="Pengawas">
          <Select value={supervisorId} onChange={(e) => edit(() => setSupervisorId(e.target.value))}>
            <option value="">Belum ditentukan</option>
            {staff.map((s) => (
              <option key={s.userId} value={s.userId}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        {error && <Banner kind="error">{error}</Banner>}
        <Button variant="stabilo" type="submit" disabled={busy}>
          {busy ? 'Menyimpan…' : 'Tambah ruang'}
        </Button>
      </form>
    </Card>
  );
}

export default function RoomsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <ExamGate roles={EXAM_VIEWING}>
      <Rooms periodId={id} />
    </ExamGate>
  );
}
