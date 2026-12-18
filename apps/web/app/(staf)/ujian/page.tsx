'use client';

import { ExamPeriod, ExamPeriodList, MyRooms } from '@absah/contracts';
import { Badge, Card, DataCard, DataHeader, EmptyState, ErrorState, PageMain, SegmentedControl, SkeletonRows, type Tone } from '@absah/ui';
import { CalendarRange, ChevronRight, DoorOpen, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { EMPTY_PERIOD_FORM, EXAM_MANAGING, EXAM_VIEWING, examWindowLabel, periodBody, ruleSummary, type PeriodForm } from '@/lib/exam';
import { todayIn } from '@/lib/leave';
import { useWorkspace } from '@/lib/workspace';
import { ExamGate } from './exam-parts';
import { PeriodFormFields } from './period-form';

/** Ujian (UJN): the exams of the school with their rule; every pengawas also sees their own rooms here. */
export default function UjianPage() {
  const { hasRole } = useWorkspace();
  const viewer = hasRole(...EXAM_VIEWING);
  const manage = hasRole(...EXAM_MANAGING);
  // Bumped by the new-exam form so the list shows the exam it just created.
  const [version, setVersion] = useState(0);
  return (
    <ExamGate>
      <PageMain width="full">
        <DataHeader title="Ujian" subtitle={viewer ? 'Jadwal ujian, syarat boleh ujian, dan ruangnya.' : 'Ruang ujian yang Anda awasi.'} />
        <div className={manage ? 'grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]' : 'flex flex-col gap-4'}>
          <div className="flex min-w-0 flex-col gap-4">
            <MyRoomsSection />
            {viewer && <Periods version={version} />}
          </div>
          {manage && <NewPeriod onCreated={() => setVersion((n) => n + 1)} />}
        </div>
      </PageMain>
    </ExamGate>
  );
}

/** Where today falls against an exam's dates, as the chip on its card. */
function phase(p: ExamPeriod, today: string): { label: string; tone: Tone } {
  if (p.closed) return { label: 'Ditutup', tone: 'netral' };
  if (today < p.startsOn) return { label: 'Akan datang', tone: 'izin' };
  if (today > p.endsOn) return { label: 'Selesai', tone: 'netral' };
  return { label: 'Berlangsung', tone: 'hadir' };
}

function MyRoomsSection() {
  const { schoolId, me } = useWorkspace();
  const today = todayIn(me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta');
  const [rooms, setRooms] = useState<MyRooms['items']>([]);
  useEffect(() => {
    if (!schoolId) return;
    api('/exam/my-rooms', MyRooms, { schoolId }).then((r) => setRooms(r.items)).catch(() => undefined);
  }, [schoolId]);
  if (rooms.length === 0) return null;
  return (
    <section aria-labelledby="ruang-saya" className="flex flex-col gap-3">
      <h2 id="ruang-saya" className="m-0 text-body-strong">
        Ruang yang saya awasi
      </h2>
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2 2xl:grid-cols-3">
        {rooms.map((r) => {
          const now = today >= r.period.startsOn && today <= r.period.endsOn;
          return (
            <li key={r.room.id} className="flex">
              <Link
                href={`/ujian/ruang/${r.room.id}`}
                className="card-surface box-border flex min-w-0 flex-1 items-center gap-3 rounded-kartu border border-hairline bg-kapur-raised p-4 text-tinta no-underline hover:border-papan hover:bg-papan-tipis"
              >
                <span aria-hidden className="inline-flex size-11 shrink-0 items-center justify-center rounded-md bg-papan-soft text-papan">
                  <DoorOpen strokeWidth={1.75} className="size-5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-strong">
                    {r.room.name} · {r.period.name}
                  </span>
                  <span className="text-small text-tinta-muted">
                    {examWindowLabel(r.period.startsOn, r.period.endsOn)} · {r.room.seated} siswa
                  </span>
                </span>
                {now && <Badge tone="hadir">Hari ini</Badge>}
                <ChevronRight aria-hidden strokeWidth={1.75} className="size-4 text-tinta-muted" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Periods({ version }: { version: number }) {
  const { schoolId, me } = useWorkspace();
  const today = todayIn(me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta');
  const [items, setItems] = useState<ExamPeriod[] | null>(null);
  const [show, setShow] = useState<'open' | 'all'>('open');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!schoolId) return;
    api(`/exam/periods?includeClosed=${show === 'all'}`, ExamPeriodList, { schoolId })
      .then((r) => {
        setError(null);
        setItems(r.items);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat ujian.'));
  }, [schoolId, show]);
  // version: a new exam was created, ask again.
  useEffect(() => load(), [load, version]);

  const sorted = [...(items ?? [])].sort((a, b) => b.startsOn.localeCompare(a.startsOn));

  return (
    <DataCard
      title="Daftar ujian"
      {...(items ? { aside: `${items.length} ujian` } : {})}
      toolbar={
        <SegmentedControl
          label="Tampilkan"
          value={show}
          onChange={setShow}
          options={[
            { value: 'open', label: 'Belum ditutup' },
            { value: 'all', label: 'Termasuk yang ditutup' },
          ]}
        />
      }
    >
      {error && <ErrorState headingLevel="h3" title={error} onRetry={load} />}
      {!items && !error && <SkeletonRows count={3} />}
      {items && items.length === 0 && <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada ujian." />}
      {sorted.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-2">
          {sorted.map((p) => {
            const ph = phase(p, today);
            return (
              <li key={p.id} className="box-border flex min-w-0 flex-col gap-3 rounded-md border border-garis bg-kapur-raised p-4">
                <span className="flex flex-wrap items-center gap-2">
                  <Badge tone={ph.tone}>{ph.label}</Badge>
                  <span className="text-small text-tinta-muted">{p.academicYear.name}</span>
                </span>
                <Link href={`/ujian/${p.id}`} className="truncate text-body-strong text-tinta no-underline hover:text-papan hover:underline">
                  {p.name}
                </Link>
                <span className="flex flex-col gap-1 text-small text-tinta-muted">
                  <span className="flex items-center gap-2">
                    <CalendarRange aria-hidden strokeWidth={1.75} className="size-4 shrink-0" />
                    {examWindowLabel(p.startsOn, p.endsOn)}
                  </span>
                  <span className="flex items-start gap-2">
                    <ShieldCheck aria-hidden strokeWidth={1.75} className="mt-0.5 size-4 shrink-0" />
                    {ruleSummary(p)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </DataCard>
  );
}

function NewPeriod({ onCreated }: { onCreated: () => void }) {
  const { schoolId } = useWorkspace();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [created, setCreated] = useState<string | null>(null);
  const key = useRef<string | null>(null);

  async function create(form: PeriodForm) {
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    try {
      const period = await api('/exam/periods', ExamPeriod, { method: 'POST', schoolId, idempotencyKey: key.current, body: periodBody(form) });
      key.current = null;
      setCreated(`${period.name} dibuat. Atur ruangnya dari halaman ujian itu.`);
      setFormKey((n) => n + 1); // a fresh, empty form
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu kirim lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" aria-labelledby="baru" className="flex flex-col gap-4 xl:sticky xl:top-4">
      <h2 id="baru" className="m-0 text-body-strong">
        Ujian baru
      </h2>
      {created && (
        <p role="status" className="m-0 text-small font-semibold text-hadir">
          {created}
        </p>
      )}
      <PeriodFormFields
        key={formKey}
        initial={EMPTY_PERIOD_FORM}
        submitLabel="Buat ujian"
        busy={busy}
        error={error}
        onSubmit={(f) => void create(f)}
        onEdit={() => {
          key.current = null;
          setCreated(null);
        }}
      />
    </Card>
  );
}
