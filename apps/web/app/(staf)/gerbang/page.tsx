'use client';

import { Arrival, GateToday } from '@absah/contracts';
import {
  Avatar,
  Banner,
  Button,
  buttonStyles,
  Card,
  Chip,
  cx,
  DataHeader,
  Dialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  LoadingState,
  PageMain,
  Pagination,
  SegmentedControl,
  Select,
  StatCard,
  usePaged,
} from '@absah/ui';
import { Clock, DoorOpen, LayoutGrid, RefreshCw, ScanLine, UserX } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, fieldError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import {
  ARRIVAL_RECORDERS,
  classNamesOf,
  COMMON_ARRIVAL_REASONS,
  inMissingView,
  KIOSK_MANAGERS,
  lateLabel,
  matchesStudent,
  minutesLate,
  missingCounts,
  MISSING_VIEWS,
  timeIn,
  type MissingView,
} from '@/lib/gate';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { ToolbarSearch } from '../rekap/parts';

type Student = GateToday['notArrived'][number];
const LEAVE_LABELS = { S: 'Sakit', I: 'Izin' } as const;
const VIEW_LABELS: Record<MissingView, string> = { dicari: 'Perlu dicari', izin: 'Izin', semua: 'Semua' };
const PAGE = 30;
/** Piket keep this open in the morning: the lists refresh by themselves while the tab is visible. */
const REFRESH_MS = 30_000;
const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');

/** Piket at the gate: who is late, who is not in yet, and manual arrivals with a reason (GRB-05/06). */
function Gerbang() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const recorder = hasRole(...ARRIVAL_RECORDERS);
  const [params, setParams] = useUrlState();
  const view: MissingView = MISSING_VIEWS.find((v) => v === params.get('tampil')) ?? 'dicari';
  const rombel = params.get('rombel') ?? '';
  // Names stay in the page, never in the address.
  const [query, setQuery] = useState('');
  const [today, setToday] = useState<{ data: GateToday; at: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Student | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!schoolId) return;
    let alive = true;
    const fetchNow = () => {
      setLoading(true);
      api('/gate/today', GateToday, { schoolId })
        .then((data) => {
          if (!alive) return;
          setToday({ data, at: Date.now() });
          setError(null);
        })
        .catch((err: unknown) => alive && setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat data kedatangan.'))
        .finally(() => alive && setLoading(false));
    };
    fetchNow();
    const timer = setInterval(() => document.visibilityState === 'visible' && fetchNow(), REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [schoolId, reloads]);

  const recorded = (arrival: Arrival) => {
    setOpen(null);
    setNotice(`${arrival.name} tercatat datang pukul ${timeIn(timezone, arrival.arrivedAt)}${arrival.outcome === 'late' ? ' (terlambat)' : ''}.`);
    setReloads((n) => n + 1);
  };

  const data = today?.data ?? null;
  const missing = data?.notArrived ?? [];
  const counts = missingCounts(missing);
  const classes = classNamesOf(missing);
  const rows = missing.filter((s) => inMissingView(s, view) && (!rombel || s.className === rombel) && matchesStudent(s, query));
  const lateAfter = data?.lateAfter.replace(':', '.') ?? '';

  return (
    <PageMain width="full">
      <DataHeader
        title="Kedatangan siswa"
        subtitle={data ? `Hari ini. Siswa terlambat bila datang setelah pukul ${lateAfter}.` : 'Hari ini.'}
        actions={
          <>
            <Link className={linkButton} href="/gerbang/papan">
              <LayoutGrid aria-hidden strokeWidth={1.75} className="size-4" /> Papan per rombel
            </Link>
            {hasRole(...KIOSK_MANAGERS) && (
              <Link className={linkButton} href="/gerbang/kios">
                <ScanLine aria-hidden strokeWidth={1.75} className="size-4" /> Atur alat scan
              </Link>
            )}
          </>
        }
      />
      {error && <Banner kind="error">{error}</Banner>}
      {notice && (
        <Banner kind="info" title="Tersimpan">
          {notice}
        </Banner>
      )}
      {!data && !error && <LoadingState variant="cards" label="Memuat kedatangan siswa" />}
      {data && (
        <>
          <div role="group" aria-label="Ringkasan" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard
              title="Sudah datang"
              tone="hadir"
              icon={DoorOpen}
              value={data.counts.arrived}
              unit={`dari ${data.counts.students} siswa`}
              meter={data.counts.students === 0 ? null : data.counts.arrived / data.counts.students}
              note={`${data.counts.arrived - data.counts.late} tepat waktu`}
            />
            <StatCard title="Terlambat" tone="telat" icon={Clock} value={data.counts.late} unit="siswa" note={`Datang setelah pukul ${lateAfter}`} />
            <StatCard
              title="Belum datang"
              tone="alpa"
              icon={UserX}
              className="col-span-2 sm:col-span-1"
              value={data.counts.notArrived}
              unit="siswa"
              parts={[
                { label: 'perlu dicari', value: counts.dicari },
                { label: 'izin', value: counts.izin },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-small text-tinta-muted">
            <span>
              Diperbarui pukul {today ? timeIn(timezone, new Date(today.at).toISOString()) : ''}. Daftar memuat ulang sendiri tiap 30 detik.
            </span>
            <IconButton
              variant="secondary"
              className="lg:size-8"
              label="Muat ulang sekarang"
              disabled={loading}
              onClick={() => setReloads((n) => n + 1)}
              icon={<RefreshCw strokeWidth={1.75} className="size-4" />}
            />
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_26rem] xl:items-start">
            <Card as="section" aria-labelledby="belum" className="flex min-w-0 flex-col gap-3">
              <h2 id="belum" className="m-0 text-body-strong">
                Siswa yang belum datang
              </h2>
              {missing.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <ToolbarSearch>
                    <Input type="search" className="w-full" aria-label="Cari siswa" placeholder="Cari nama atau rombel" value={query} onChange={(e) => setQuery(e.target.value)} />
                  </ToolbarSearch>
                  {classes.length > 1 && (
                    <div className="w-48">
                      <Select aria-label="Rombel" value={rombel} onChange={(e) => setParams({ rombel: e.target.value || null })}>
                        <option value="">Semua rombel</option>
                        {classes.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}
                  <SegmentedControl
                    label="Tampilkan"
                    value={view}
                    onChange={(v) => setParams({ tampil: v === 'dicari' ? null : v })}
                    options={MISSING_VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v], count: counts[v] }))}
                  />
                </div>
              )}
              {missing.length === 0 ? (
                <EmptyState bare headingLevel="p" kind="done" title="Semua siswa sudah datang." />
              ) : rows.length === 0 ? (
                query.trim() || rombel ? (
                  <EmptyState bare headingLevel="p" kind="search" title="Tidak ada siswa yang cocok." />
                ) : (
                  <EmptyState bare headingLevel="p" kind="done" title={view === 'dicari' ? 'Yang belum datang semuanya izin.' : 'Tidak ada siswa yang izin.'} />
                )
              ) : (
                <MissingList rows={rows} recorder={recorder} onRecord={setOpen} />
              )}
            </Card>

            <Card as="section" aria-labelledby="terlambat" className="flex min-w-0 flex-col gap-3">
              <h2 id="terlambat" className="m-0 flex items-center gap-2 text-body-strong">
                Siswa terlambat <Chip tone="telat">{data.late.length}</Chip>
              </h2>
              {data.late.length === 0 ? (
                <EmptyState bare headingLevel="p" kind="done" title="Belum ada yang terlambat." />
              ) : (
                <ul className="m-0 flex list-none flex-col p-0">
                  {data.late.map((a) => (
                    <li key={a.enrollmentId} aria-label={`Terlambat ${a.name}`} className="flex items-start gap-3 border-b border-hairline py-2 last:border-b-0">
                      <Avatar name={a.name} seed={a.enrollmentId} size={30} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-semibold">{a.name}</span>
                        <span className="text-small text-tinta-muted">
                          {a.className} · {a.method === 'manual' ? `dicatat piket: ${a.reason ?? ''}` : 'kartu'}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end text-small tabular-nums">
                        <span className="font-semibold">{timeIn(timezone, a.arrivedAt)}</span>
                        <span className="text-tinta-muted">+{lateLabel(minutesLate(timezone, a.arrivedAt, data.lateAfter))}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
      {open && <ManualArrival schoolId={schoolId} student={open} onDone={recorded} onCancel={() => setOpen(null)} />}
    </PageMain>
  );
}

function MissingList({ rows, recorder, onRecord }: { rows: Student[]; recorder: boolean; onRecord: (s: Student) => void }) {
  // By rombel (natural order, the API's order inside one), with a heading per rombel: piket read the page class by class.
  const sorted = [...rows].sort((a, b) => a.className.localeCompare(b.className, 'id', { numeric: true }));
  const paged = usePaged(sorted, PAGE);
  const groups: { className: string; students: Student[] }[] = [];
  for (const s of paged.slice) {
    const last = groups.at(-1);
    if (last?.className === s.className) last.students.push(s);
    else groups.push({ className: s.className, students: [s] });
  }
  const total = (className: string) => rows.filter((r) => r.className === className).length;
  return (
    <>
      <div className="flex flex-col gap-4">
        {groups.map((g) => (
          <div key={g.className} className="flex flex-col">
            <h3 className="m-0 flex items-center gap-2 border-b border-hairline pb-2 text-small font-semibold text-tinta-muted">
              <Chip square tone="papan">
                {g.className}
              </Chip>
              {total(g.className)} siswa
            </h3>
            <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-x-6 p-0 2xl:grid-cols-2">
              {g.students.map((s) => (
                <li key={s.enrollmentId} aria-label={`Belum datang ${s.name}`} className="flex items-center gap-3 border-b border-hairline py-1.5">
                  <Avatar name={s.name} seed={s.enrollmentId} size={30} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
                  {s.leave ? (
                    <Chip tone={s.leave === 'S' ? 'sakit' : 'izin'}>{LEAVE_LABELS[s.leave]} · izin disetujui</Chip>
                  ) : (
                    recorder && (
                      <Button variant="secondary" size="40" className="lg:min-h-8" aria-label={`Catat datang ${s.name}`} onClick={() => onRecord(s)}>
                        Catat datang
                      </Button>
                    )
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Pagination page={paged.page} pageCount={paged.pageCount} total={paged.total} size={PAGE} onPage={paged.setPage} />
    </>
  );
}

function ManualArrival({ schoolId, student, onDone, onCancel }: { schoolId: string | null; student: Student; onDone: (a: Arrival) => void; onCancel: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // One key per form: a retry after a lost answer does not record twice.
  const [key] = useState(newIdempotencyKey);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onDone(await api('/gate/arrivals', Arrival, { method: 'POST', schoolId, idempotencyKey: key, body: { enrollmentId: student.enrollmentId, reason } }));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const reasonError = fieldError(error, 'reason');
  const message = reasonError ? null : error instanceof ApiError ? error.message : error ? 'Tidak tersimpan. Coba lagi.' : null;
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && !busy && onCancel()}
      title={`Catat datang: ${student.name}`}
      description={`${student.className}. Pakai ini bila siswa masuk tanpa scan kartu. Jamnya dicatat sekarang.`}
      actions={
        <Button type="submit" form="catat-datang" loading={busy}>
          Simpan kedatangan
        </Button>
      }
    >
      <form id="catat-datang" className="flex flex-col gap-3" onSubmit={(e) => void submit(e)}>
        {message && <Banner kind="error">{message}</Banner>}
        <Field label="Alasan tanpa kartu" error={reasonError ?? undefined}>
          <Input className="w-full" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Mis. HP orang tua tertinggal" maxLength={200} required autoFocus />
        </Field>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Alasan yang sering">
          {COMMON_ARRIVAL_REASONS.map((r) => (
            <Button key={r} type="button" variant="secondary" aria-pressed={reason === r} className="rounded-full px-3 text-small lg:min-h-8 aria-pressed:border-papan aria-pressed:bg-papan-soft" onClick={() => setReason(r)}>
              {r}
            </Button>
          ))}
        </div>
      </form>
    </Dialog>
  );
}

export default function GerbangPage() {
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
        <Gerbang />
      </Suspense>
    </IfCap>
  );
}
