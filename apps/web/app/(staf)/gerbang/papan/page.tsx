'use client';

import { ArrivalBoard } from '@absah/contracts';
import {
  Banner,
  Button,
  buttonStyles,
  Card,
  Chip,
  cx,
  DataHeader,
  EmptyState,
  LoadingState,
  PageMain,
  SegmentedControl,
  StackBar,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from '@absah/ui';
import { ArrowLeft, Clock, DoorOpen, Maximize, UserX } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { arrivedPercent, BOARD_POLL_MS, boardIsStale, boardOrder, timeIn, toChase } from '@/lib/gate';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';

type Row = ArrivalBoard['classes'][number];
const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');

const parts = (c: Pick<Row, 'onTime' | 'late' | 'excused'> & { chase: number }) => [
  { value: c.onTime, label: 'tepat waktu', tone: 'hadir' as const },
  { value: c.late, label: 'terlambat', tone: 'telat' as const },
  { value: c.excused, label: 'izin', tone: 'izin' as const },
  { value: c.chase, label: 'belum datang', tone: 'muted' as const },
];

/** Pantau kedatangan (GRB-08): per rombel who is in, late and not in yet, refreshed every 5 s while the tab is visible. */
function Papan() {
  const { schoolId, me } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [params, setParams] = useUrlState();
  const asTable = params.get('tampil') === 'tabel';
  const [board, setBoard] = useState<ArrivalBoard | null>(null);
  const [lastOkAt, setLastOkAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const screen = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!schoolId) return;
    const controller = new AbortController();
    let timer: number | undefined;
    const tick = () => {
      if (document.visibilityState === 'visible') {
        api('/gate/board', ArrivalBoard, { schoolId, signal: controller.signal })
          .then((b) => {
            setBoard(b);
            setLastOkAt(Date.now());
            setError(null);
          })
          .catch((err: unknown) => {
            if (controller.signal.aborted) return;
            // A failed poll keeps the last board on screen; the stale notice appears by itself.
            if (err instanceof ApiError && err.status !== 429 && err.status < 500) setError(err.message);
          })
          .finally(() => setNow(Date.now()));
      }
      timer = window.setTimeout(tick, BOARD_POLL_MS);
    };
    tick();
    const wake = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', wake);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [schoolId]);

  const stale = board !== null && boardIsStale(lastOkAt, now);
  const arrived = board ? board.totals.onTime + board.totals.late : 0;
  const chase = board ? Math.max(0, board.totals.notArrived - board.totals.excused) : 0;
  const rows = board ? boardOrder(board.classes) : [];
  const fullScreen = () => void screen.current?.requestFullscreen?.().catch(() => undefined);

  return (
    <PageMain width="full">
      <DataHeader
        title="Pantau kedatangan"
        subtitle={board ? `Angka per rombel, diperbarui tiap 5 detik. Terlambat bila datang setelah pukul ${board.lateAfter.replace(':', '.')}.` : 'Angka per rombel, diperbarui tiap 5 detik.'}
        actions={
          <>
            <Link className={linkButton} href="/gerbang">
              <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Daftar nama
            </Link>
            <Button variant="secondary" onClick={fullScreen}>
              <Maximize aria-hidden strokeWidth={1.75} className="size-4" /> Layar penuh
            </Button>
          </>
        }
      />
      {error && <Banner kind="error">{error}</Banner>}
      {!board && !error && <LoadingState variant="cards" label="Memuat papan kedatangan" />}
      {board && (
        // The full-screen target: a TV in the piket room shows just this part, on the page background.
        <div ref={screen} className="flex flex-col gap-5 [&:fullscreen]:overflow-y-auto [&:fullscreen]:bg-latar-app [&:fullscreen]:p-8">
          <div role="group" aria-label="Ringkasan sekolah" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard
              title="Sudah datang"
              tone="hadir"
              icon={DoorOpen}
              value={arrived}
              unit={`dari ${board.totals.students} siswa`}
              meter={board.totals.students === 0 ? null : arrived / board.totals.students}
              note={`${board.totals.onTime} tepat waktu`}
            />
            <StatCard title="Terlambat" tone="telat" icon={Clock} value={board.totals.late} unit="siswa" note={`Setelah pukul ${board.lateAfter.replace(':', '.')}`} />
            <StatCard
              title="Belum datang"
              tone="alpa"
              icon={UserX}
              value={board.totals.notArrived}
              unit="siswa"
              className="col-span-2 sm:col-span-1"
              parts={[
                { label: 'perlu dicari', value: chase },
                { label: 'izin', value: board.totals.excused },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-small text-tinta-muted">
              Diperbarui pukul {timeIn(timezone, board.updatedAt)}. Rombel dengan siswa paling banyak yang perlu dicari ada di depan.
            </p>
            <SegmentedControl
              label="Tampilan"
              value={asTable ? 'tabel' : 'kartu'}
              onChange={(v) => setParams({ tampil: v === 'kartu' ? null : v })}
              options={[
                { value: 'kartu', label: 'Kartu' },
                { value: 'tabel', label: 'Tabel' },
              ]}
            />
          </div>
          {stale && (
            <Banner kind="offline" title="Koneksi terputus">
              Angka di bawah mungkin sudah berubah. Papan mencoba lagi sendiri.
            </Banner>
          )}
          {rows.length === 0 ? (
            <EmptyState kind="empty" title="Belum ada rombel dengan siswa." />
          ) : asTable ? (
            <Table caption="Kedatangan per rombel" sticky dense>
              <TableHead>
                <TableRow>
                  <Th>Rombel</Th>
                  <Th className="text-right">Tepat waktu</Th>
                  <Th className="text-right">Terlambat</Th>
                  <Th className="text-right">Belum datang</Th>
                  <Th className="text-right">Hadir</Th>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((c) => (
                  <TableRow key={c.className}>
                    <Th scope="row">{c.className}</Th>
                    <Td className="text-right tabular-nums">{c.onTime}</Td>
                    <Td className="text-right tabular-nums">{c.late}</Td>
                    <Td className="text-right tabular-nums">
                      <span className={toChase(c) > 0 ? 'font-bold text-alpa' : undefined}>{c.notArrived}</span>
                      {c.excused > 0 ? <span className="text-tinta-muted"> ({c.excused} izin)</span> : null}
                    </Td>
                    <Td className="text-right tabular-nums">{arrivedPercent(c)}%</Td>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <ul aria-label="Kedatangan per rombel" className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3 p-0">
              {rows.map((c) => {
                const left = toChase(c);
                const percent = arrivedPercent(c);
                return (
                  <Card as="li" key={c.className} aria-label={`Rombel ${c.className}`} tone={left === 0 ? 'muted' : 'default'} className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <Chip square tone="papan">
                        {c.className}
                      </Chip>
                      {left === 0 ? <Chip tone="hadir">Lengkap</Chip> : <Chip tone="alpa">{left} belum</Chip>}
                    </div>
                    <p className="m-0 flex items-baseline gap-2">
                      <span className="text-h1 tabular-nums">{percent}%</span>
                      <span className="text-small text-tinta-muted">
                        hadir, {c.onTime + c.late} dari {c.students}
                      </span>
                    </p>
                    <StackBar label={`Rombel ${c.className}`} parts={parts({ ...c, chase: left })} />
                    <dl className="m-0 grid grid-cols-3 gap-2 text-small">
                      <div>
                        <dt className="text-tinta-muted">Telat</dt>
                        <dd className="m-0 font-bold tabular-nums">{c.late}</dd>
                      </div>
                      <div>
                        <dt className="text-tinta-muted">Izin</dt>
                        <dd className="m-0 font-bold tabular-nums">{c.excused}</dd>
                      </div>
                      <div>
                        <dt className="text-tinta-muted">Dicari</dt>
                        <dd className="m-0 font-bold tabular-nums">{left}</dd>
                      </div>
                    </dl>
                  </Card>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </PageMain>
  );
}

export default function PapanKedatanganPage() {
  return (
    <IfCap
      name="gate.enabled"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Scan kedatangan belum diaktifkan." />
        </PageMain>
      }
    >
      <Suspense>
        <Papan />
      </Suspense>
    </IfCap>
  );
}
