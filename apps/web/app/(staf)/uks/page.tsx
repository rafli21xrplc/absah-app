'use client';

import { UksStudentList, UksVisit, UksVisitList, type UksOutcome } from '@absah/contracts';
import { Avatar, Banner, Button, Card, ChoiceGroup, Chip, DataHeader, DateInput, Dialog, EmptyState, Field, IconButton, Input, LoadingState, PageMain, SegmentedControl, type ChipTone } from '@absah/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { timeIn } from '@/lib/gate';
import { shortDate } from '@/lib/journal';
import { todayIn } from '@/lib/leave';
import { COMMON_COMPLAINTS, matchesVisit, OUTCOME_HINTS, OUTCOME_LABELS, OUTCOME_VIEWS, outcomeCounts, OUTCOMES, visitsPerStudent, type OutcomeView } from '@/lib/uks';
import { useUrlState } from '@/lib/url-state';
import { shiftDate } from '@/lib/visitors';
import { useWorkspace } from '@/lib/workspace';
import { StudentPicker, type PickedStudent } from '../poin/student-picker';
import { ToolbarSearch } from '../rekap/parts';

const OUTCOME_TONES: Record<UksOutcome, ChipTone> = { kembali_kelas: 'hadir', istirahat: 'izin', dipulangkan: 'sakit' };
const VIEW_LABELS: Record<OutcomeView, string> = { semua: 'Semua', ...OUTCOME_LABELS };

/**
 * UKS (KSW-08): the petugas finds the student, writes the complaint and what was done, and picks
 * the outcome. "Dipulangkan" marks the rest of the day sakit and tells the parents, so it asks first.
 */
function Uks() {
  const { schoolId, me } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timezone);
  const [params, setParams] = useUrlState();
  const asked = params.get('tanggal') ?? '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked <= today ? asked : today;
  const view: OutcomeView = OUTCOME_VIEWS.find((v) => v === params.get('hasil')) ?? 'semua';
  // The search holds names and complaints (medical): it stays in the page, never in the address.
  const [query, setQuery] = useState('');
  const [loaded, setLoaded] = useState<{ date: string; list: UksVisitList } | null>(null);
  const [error, setError] = useState<{ message: string; refused: boolean } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    if (!schoolId) return;
    api(`/uks/visits?date=${date}`, UksVisitList, { schoolId })
      .then((list) => {
        setLoaded({ date, list });
        setError(null);
      })
      .catch((err: unknown) =>
        setError({ message: err instanceof ApiError ? err.message : 'Tidak bisa memuat kunjungan UKS.', refused: err instanceof ApiError && err.status === 403 }),
      );
  }, [schoolId, date, reloads]);

  // The API refuses everyone but the petugas: the notes are medical.
  if (error?.refused) {
    return (
      <PageMain>
        <EmptyState kind="noAccess" title={error.message}>
          Catatan UKS berisi keluhan kesehatan siswa, jadi hanya petugas UKS yang bisa membukanya.
        </EmptyState>
      </PageMain>
    );
  }

  const recorded = (visit: UksVisit) => {
    setNotice(
      visit.outcome === 'dipulangkan'
        ? `${visit.student.name} dicatat dipulangkan. Sisa pelajaran hari ini ditandai sakit dan orang tua diberi tahu.`
        : `Kunjungan ${visit.student.name} tersimpan.`,
    );
    if (date !== today) setParams({ tanggal: null });
    setReloads((n) => n + 1);
  };

  const goDate = (next: string) => setParams({ tanggal: next >= today ? null : next });
  const list = loaded?.date === date ? loaded.list : null;
  const items = list?.items ?? [];
  const counts = outcomeCounts(items);
  const perStudent = visitsPerStudent(items);
  const rows = items.filter((v) => (view === 'semua' || v.outcome === view) && matchesVisit(v, query));
  const isToday = date === today;

  return (
    <PageMain width="full">
      <DataHeader title="UKS" subtitle="Catat siswa yang datang ke UKS. Hanya petugas UKS yang bisa membaca catatan ini." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[26rem_minmax(0,1fr)] lg:items-start">
        <NewVisit schoolId={schoolId} onDone={recorded} />

        <section className="flex min-w-0 flex-col gap-3" aria-labelledby="kunjungan">
          <h2 id="kunjungan" className="sr-only">
            Kunjungan
          </h2>
          {notice && (
            <Banner kind="info" title="Tersimpan">
              {notice}
            </Banner>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Tanggal" className="w-56">
              <DateInput type="date" value={date} max={today} onChange={(e) => e.target.value && goDate(e.target.value > today ? today : e.target.value)} />
            </Field>
            <IconButton variant="secondary" className="lg:size-9" label="Hari sebelumnya" onClick={() => goDate(shiftDate(date, -1))} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
            <IconButton variant="secondary" className="lg:size-9" label="Hari berikutnya" disabled={isToday} onClick={() => goDate(shiftDate(date, 1))} icon={<ChevronRight strokeWidth={1.75} className="size-4" />} />
            {!isToday && (
              <Button variant="secondary" onClick={() => goDate(today)}>
                Hari ini
              </Button>
            )}
          </div>
          {items.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <ToolbarSearch>
                <Input type="search" className="w-full" aria-label="Cari kunjungan" placeholder="Cari siswa atau keluhan" value={query} onChange={(e) => setQuery(e.target.value)} />
              </ToolbarSearch>
              <SegmentedControl
                label="Hasil"
                value={view}
                onChange={(v) => setParams({ hasil: v === 'semua' ? null : v })}
                options={OUTCOME_VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v], count: counts[v] }))}
              />
            </div>
          )}
          {error && <Banner kind="error">{error.message}</Banner>}
          {!list && !error && <LoadingState variant="cards" />}
          {items.length > 0 && (
            <p className="m-0 text-isi text-tinta-muted" role="status">
              {items.length} kunjungan pada {shortDate(date)}: {counts.kembali_kelas} kembali ke kelas, {counts.istirahat} istirahat, {counts.dipulangkan} dipulangkan.
            </p>
          )}
          {list &&
            (items.length === 0 ? (
              <EmptyState kind="empty" title="Belum ada kunjungan.">
                Siswa yang dicatat lewat formulir {isToday ? 'di samping' : 'pada tanggal ini'} muncul di sini.
              </EmptyState>
            ) : rows.length === 0 ? (
              query.trim() ? <EmptyState kind="search" title="Tidak ada kunjungan yang cocok." /> : <EmptyState kind="done" title={`Tidak ada siswa yang ${VIEW_LABELS[view].toLowerCase()}.`} />
            ) : (
              <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0 2xl:grid-cols-2">
                {rows.map((v) => {
                  const times = perStudent.get(v.student.enrollmentId) ?? 1;
                  return (
                    <Card as="li" key={v.id} aria-label={`Kunjungan ${v.student.name}`} className="flex flex-col gap-3">
                      <div className="flex items-start gap-3">
                        <Avatar name={v.student.name} seed={v.student.enrollmentId} size={36} />
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="font-semibold">{v.student.name}</span>
                          <span className="text-small text-tinta-muted tabular-nums">
                            {v.student.className} · pukul {timeIn(timezone, v.visitedAt)}
                          </span>
                        </div>
                        <Chip tone={OUTCOME_TONES[v.outcome]}>{OUTCOME_LABELS[v.outcome]}</Chip>
                      </div>
                      <dl className="m-0 grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 gap-y-1 text-isi">
                        <dt className="text-tinta-muted">Keluhan</dt>
                        <dd className="m-0">{v.complaint}</dd>
                        <dt className="text-tinta-muted">Tindakan</dt>
                        <dd className="m-0">{v.action ?? <span className="text-tinta-muted">Tidak dicatat</span>}</dd>
                      </dl>
                      {(times > 1 || v.recordedBy) && (
                        <div className="flex flex-wrap items-center gap-2 text-small text-tinta-muted">
                          {times > 1 && <Chip tone="stabilo">{times} kali ke UKS hari itu</Chip>}
                          {v.recordedBy && <span>Dicatat oleh {v.recordedBy.name}</span>}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </ul>
            ))}
        </section>
      </div>
    </PageMain>
  );
}

type Problems = { student?: string; complaint?: string; form?: string };

function NewVisit({ schoolId, onDone }: { schoolId: string | null; onDone: (v: UksVisit) => void }) {
  const [student, setStudent] = useState<PickedStudent | null>(null);
  const [complaint, setComplaint] = useState('');
  const [action, setAction] = useState('');
  const [outcome, setOutcome] = useState<UksOutcome>('kembali_kelas');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problems, setProblems] = useState<Problems>({});
  // One key per visit until it went through; any change makes it another visit.
  const key = useRef<string | null>(null);
  const changed = () => {
    key.current = null;
  };

  function check(e: FormEvent) {
    e.preventDefault();
    const next: Problems = {};
    if (!student) next.student = 'Pilih siswa dulu.';
    if (complaint.trim().length < 2) next.complaint = 'Tulis keluhan siswa.';
    setProblems(next);
    if (next.student || next.complaint) return;
    if (outcome === 'dipulangkan') setAsking(true);
    else void save();
  }

  async function save() {
    if (!student) return;
    key.current ??= newIdempotencyKey();
    setBusy(true);
    try {
      const body = { enrollmentId: student.enrollmentId, complaint, ...(action.trim() ? { action } : {}), outcome };
      onDone(await api('/uks/visits', UksVisit, { method: 'POST', schoolId, idempotencyKey: key.current, body }));
      key.current = null;
      setStudent(null);
      setComplaint('');
      setAction('');
      setOutcome('kembali_kelas');
      setProblems({});
    } catch (err) {
      setProblems({ form: err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu kirim lagi.' });
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }

  return (
    <Card as="section" padding="lg" aria-labelledby="catat">
      <form className="flex flex-col gap-4" onSubmit={check} noValidate>
        <h2 id="catat" className="m-0 text-h2">
          Catat kunjungan
        </h2>
        {problems.form && <Banner kind="error">{problems.form}</Banner>}
        <StudentPicker
          schoolId={schoolId}
          path="/uks/students"
          schema={UksStudentList}
          student={student}
          error={problems.student}
          onPick={(s) => {
            changed();
            setStudent(s);
            setProblems((p) => ({ ...p, student: undefined }));
          }}
        />
        <div className="flex flex-col gap-2">
          <Field label="Keluhan" error={problems.complaint}>
            <Input
              className="w-full"
              value={complaint}
              maxLength={500}
              placeholder="Misalnya: pusing sejak jam ke-2"
              onChange={(e) => {
                changed();
                setComplaint(e.target.value);
                setProblems((p) => ({ ...p, complaint: undefined }));
              }}
            />
          </Field>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Yang sering dipakai">
            {COMMON_COMPLAINTS.map((c) => (
              <Button
                key={c}
                type="button"
                variant="secondary"
                aria-pressed={complaint === c}
                className="rounded-full px-3 text-small lg:min-h-8 aria-pressed:border-papan aria-pressed:bg-papan-soft"
                onClick={() => {
                  changed();
                  setComplaint(c);
                  setProblems((p) => ({ ...p, complaint: undefined }));
                }}
              >
                {c}
              </Button>
            ))}
          </div>
        </div>
        <Field label="Tindakan" optional>
          <Input
            className="w-full"
            value={action}
            maxLength={500}
            placeholder="Misalnya: kompres, minum obat"
            onChange={(e) => {
              changed();
              setAction(e.target.value);
            }}
          />
        </Field>
        <ChoiceGroup
          legend="Hasil"
          name="outcome"
          value={outcome}
          onValueChange={(v) => {
            changed();
            setOutcome(OUTCOMES.find((o) => o === v) ?? 'kembali_kelas');
          }}
          options={OUTCOMES.map((o) => ({ value: o, label: OUTCOME_LABELS[o], hint: OUTCOME_HINTS[o] }))}
        />
        <Button type="submit" loading={busy} className="w-full sm:w-auto sm:self-start">
          Simpan kunjungan
        </Button>
      </form>
      <Dialog
        open={asking}
        onOpenChange={(open) => !busy && setAsking(open)}
        alert
        title={`Pulangkan ${student?.name ?? 'siswa'}?`}
        description="Sisa pelajaran hari ini ditandai sakit dan orang tua diberi tahu lewat WhatsApp."
        actions={
          <Button loading={busy} onClick={() => void save()}>
            Ya, pulangkan
          </Button>
        }
      />
    </Card>
  );
}

export default function UksPage() {
  return (
    <IfCap
      name="student.uks"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="UKS belum diaktifkan." />
        </PageMain>
      }
    >
      <Suspense>
        <Uks />
      </Suspense>
    </IfCap>
  );
}
