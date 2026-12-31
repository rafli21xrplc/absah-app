'use client';

import { ExamCheckIn, RoomAttendance } from '@absah/contracts';
import { Badge, Banner, Button, buttonStyles, Card, cx, DataCard, DataHeader, EmptyState, ErrorState, Input, LoadingState, PageMain, SearchBox, SegmentedControl, StatCard } from '@absah/ui';
import { ArrowLeft, CheckCircle2, Clock, ScanLine, Users } from 'lucide-react';
import Link from 'next/link';
import { use, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { checkInProblem } from '@/lib/exam';
import { timeIn } from '@/lib/gate';
import { useWorkspace } from '@/lib/workspace';
import { ExamGate } from '../../exam-parts';

const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');

/** Absen ujian per ruang (UJN-03): the pengawas checks each student in, by the card QR read by a scanner or by hand. */
function Room({ roomId }: { roomId: string }) {
  const { schoolId, me } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [data, setData] = useState<RoomAttendance | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState<'absent' | 'all'>('all');
  const [query, setQuery] = useState('');
  const scanKey = useRef<string | null>(null);
  const scanInput = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    if (!schoolId) return;
    api(`/exam/rooms/${roomId}/attendance`, RoomAttendance, { schoolId })
      .then((r) => {
        setLoadError(null);
        setData(r);
      })
      .catch((err: unknown) => setLoadError(err instanceof ApiError ? err.message : 'Tidak bisa memuat daftar hadir.'));
  }, [schoolId, roomId]);
  useEffect(load, [load]);

  async function record(path: string, body: object, key: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const r = await api(path, ExamCheckIn, { method: 'POST', schoolId, idempotencyKey: key, body });
      setNotice(r.duplicate ? `${r.student.name} sudah tercatat hadir sebelumnya.` : `${r.student.name} hadir, tempat nomor ${r.seatNo}.`);
      load();
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? checkInProblem(err.body.details as Parameters<typeof checkInProblem>[0]) : 'Belum tercatat. Periksa sinyal, lalu coba lagi.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  // A USB or Bluetooth scanner types the card's text and presses Enter into this field.
  async function scan(e: FormEvent) {
    e.preventDefault();
    const text = token.trim();
    if (!text) return;
    scanKey.current ??= newIdempotencyKey();
    await record(`/exam/rooms/${roomId}/scan`, { token: text }, scanKey.current);
    scanKey.current = null; // the next card, or the same one read again after a refusal, is a new attempt
    setToken('');
    scanInput.current?.focus();
  }

  const q = query.trim().toLowerCase();
  const rows = useMemo(() => (data?.items ?? []).filter((i) => (show === 'all' || !i.present) && (!q || i.student.name.toLowerCase().includes(q))), [data, show, q]);

  const back = (
    <Link className={linkButton} href="/ujian">
      <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Ujian
    </Link>
  );

  if (!data) {
    return (
      <PageMain width="full">
        <DataHeader title="Ruang ujian" actions={back} />
        {loadError ? <ErrorState title={loadError} onRetry={load} /> : <LoadingState variant="table" label="Memuat daftar hadir" />}
      </PageMain>
    );
  }

  const blocked = data.items.filter((i) => !i.eligible && !i.present).length;

  return (
    <PageMain width="full">
      <DataHeader title={`Ruang ${data.room.name}`} subtitle={data.room.supervisor ? `Pengawas: ${data.room.supervisor.name}` : 'Belum ada pengawas'} actions={back} />

      <ul aria-label="Ringkasan ruang" className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-3">
        <li className="flex">
          <StatCard className="flex-1" title="Hadir" tone="hadir" icon={CheckCircle2} value={data.counts.present} unit="siswa" meter={data.counts.seated > 0 ? data.counts.present / data.counts.seated : null} note={<span role="status">{`${data.counts.present} hadir dari ${data.counts.seated} siswa`}</span>} />
        </li>
        <li className="flex">
          <StatCard className="flex-1" title="Belum hadir" tone={data.counts.absent > 0 ? 'telat' : 'netral'} icon={Clock} value={data.counts.absent} unit="siswa" note={blocked > 0 ? `${blocked} di antaranya belum boleh ujian` : 'Catat saat siswa masuk'} />
        </li>
        <li className="flex">
          <StatCard className="flex-1" title="Duduk di ruang ini" tone="papan" icon={Users} value={data.counts.seated} unit="siswa" note={data.room.capacity !== null ? `Kapasitas ${data.room.capacity}` : 'Tanpa batas kapasitas'} />
        </li>
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <DataCard
          title="Daftar hadir"
          aside={`${rows.length} siswa`}
          toolbar={
            <>
              <SearchBox label="Cari siswa" value={query} onChange={setQuery} className="w-52" />
              <SegmentedControl
                label="Tampilkan"
                value={show}
                onChange={setShow}
                options={[
                  { value: 'all', label: 'Semua', count: data.counts.seated },
                  { value: 'absent', label: 'Belum hadir', count: data.counts.absent },
                ]}
              />
            </>
          }
        >
          {data.items.length === 0 && <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada siswa di ruang ini." />}
          {data.items.length > 0 && rows.length === 0 && <EmptyState bare headingLevel="h3" kind={show === 'absent' && !q ? 'done' : 'search'} title={show === 'absent' && !q ? 'Semua siswa sudah hadir.' : 'Tidak ada siswa dengan nama itu.'} />}
          {rows.length > 0 && (
            <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 lg:grid-cols-2">
              {rows.map((i) => (
                <li
                  key={i.enrollmentId}
                  aria-label={i.student.name}
                  className={cx('box-border flex min-h-16 min-w-0 items-center gap-3 rounded-md border px-3 py-2', i.present ? 'border-hadir-soft bg-hadir-soft' : 'border-garis bg-kapur-raised')}
                >
                  <span className={cx('inline-flex size-9 shrink-0 items-center justify-center rounded-md text-small font-bold tabular-nums', i.present ? 'bg-hadir text-on-papan' : 'bg-kapur text-tinta-muted')}>{i.seatNo}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-isi-strong">{i.student.name}</span>
                    <span className="text-small text-tinta-muted">{i.className}</span>
                  </span>
                  {i.present ? (
                    <Badge tone="hadir">
                      Hadir {i.checkedInAt ? timeIn(timezone, i.checkedInAt) : ''}
                      {i.method === 'manual' ? ' (manual)' : ''}
                    </Badge>
                  ) : i.eligible ? (
                    <Button variant="secondary" size="36" type="button" disabled={busy} onClick={() => void record(`/exam/rooms/${roomId}/attendance`, { enrollmentId: i.enrollmentId }, newIdempotencyKey())}>
                      Catat hadir
                    </Button>
                  ) : (
                    <Badge tone="alpa">Belum boleh ujian</Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </DataCard>

        <aside aria-label="Pindai kartu" className="order-first flex flex-col gap-4 xl:sticky xl:top-4 xl:order-none">
          <Card as="section" aria-labelledby="pindai" className="flex flex-col gap-3">
            <h2 id="pindai" className="m-0 flex items-center gap-2 text-body-strong">
              <ScanLine aria-hidden strokeWidth={1.75} className="size-5 text-papan" /> Pindai kartu
            </h2>
            <form onSubmit={(e) => void scan(e)} aria-label="Pindai kartu" className="flex flex-col gap-2">
              <label className="flex flex-col gap-1 text-small font-semibold">
                Pindai kartu siswa
                <Input ref={scanInput} value={token} autoComplete="off" autoFocus placeholder="Arahkan pemindai ke QR kartu" onChange={(e) => setToken(e.target.value)} />
              </label>
              <Button variant="stabilo" type="submit" disabled={busy}>
                Catat
              </Button>
            </form>
            {notice && (
              <p role="status" className="m-0 flex items-start gap-2 rounded-md bg-hadir-soft px-3 py-2 text-small font-semibold text-hadir">
                <CheckCircle2 aria-hidden strokeWidth={2} className="mt-0.5 size-4 shrink-0" />
                {notice}
              </p>
            )}
            {error && <Banner kind="error">{error}</Banner>}
            <p className="m-0 text-small text-tinta-muted">Pemindai USB atau Bluetooth mengetik isi QR lalu menekan Enter. Tanpa pemindai, pakai tombol Catat hadir di daftar.</p>
          </Card>
        </aside>
      </div>
    </PageMain>
  );
}

export default function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  return (
    <ExamGate>
      <Room roomId={roomId} />
    </ExamGate>
  );
}
