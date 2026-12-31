'use client';

import { ClassList, EligibilityList, ExamPeriod, ExamPeriodList } from '@absah/contracts';
import {
  Banner,
  Button,
  buttonStyles,
  Card,
  Chip,
  cx,
  DataCard,
  DataHeader,
  Dialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PageMain,
  Pagination,
  PersonCell,
  SearchBox,
  SegmentedControl,
  Select,
  SkeletonRows,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
  usePaged,
} from '@absah/ui';
import { ArrowLeft, Ban, ShieldCheck, UserCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { use, useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { EXAM_MANAGING, EXAM_VIEWING, examWindowLabel, formFromPeriod, periodBody, reasonLabel, ruleSummary, type PeriodForm } from '@/lib/exam';
import { useWorkspace } from '@/lib/workspace';
import { ExamGate, PeriodTabs } from '../exam-parts';
import { PeriodFormFields } from '../period-form';

const PAGE = 20;
const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');

/** One exam: its rule, who may not sit yet and why (for the wali kelas to act on), and the way to its rooms. */
function PeriodView({ id }: { id: string }) {
  const { schoolId, hasRole } = useWorkspace();
  const manage = hasRole(...EXAM_MANAGING);
  const [period, setPeriod] = useState<ExamPeriod | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  const load = useCallback(() => {
    if (!schoolId) return;
    // There is no single-period read: the list (with the closed ones) holds it.
    api('/exam/periods?includeClosed=true', ExamPeriodList, { schoolId })
      .then((r) => {
        const found = r.items.find((p) => p.id === id);
        if (found) {
          setError(null);
          setPeriod(found);
        } else setError('Ujian tidak ditemukan.');
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat ujian.'));
  }, [schoolId, id]);
  useEffect(load, [load]);

  async function save(fields: object) {
    setBusy(true);
    setSaveError(null);
    setConfirmClose(false);
    try {
      setPeriod(await api(`/exam/periods/${id}`, ExamPeriod, { method: 'PATCH', schoolId, idempotencyKey: newIdempotencyKey(), body: fields }));
      setEditing(false);
      setVersion((n) => n + 1); // the rule may have changed who may sit
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <Link className={linkButton} href="/ujian">
      <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Ujian
    </Link>
  );

  if (!period) {
    return (
      <PageMain width="full">
        <DataHeader title="Ujian" actions={back} />
        {error ? <ErrorState title={error} onRetry={load} /> : <LoadingState variant="detail" label="Memuat ujian" />}
      </PageMain>
    );
  }

  return (
    <PageMain width="full">
      <DataHeader
        title={period.name}
        subtitle={`${examWindowLabel(period.startsOn, period.endsOn)} · ${period.academicYear.name}`}
        actions={
          <>
            {back}
            {manage && !editing && (
              <Button variant="secondary" type="button" onClick={() => setEditing(true)}>
                Ubah aturan
              </Button>
            )}
            {manage && (period.closed ? (
              <Button type="button" variant={editing ? 'secondary' : 'stabilo'} disabled={busy} onClick={() => void save({ closed: false })}>
                Buka lagi
              </Button>
            ) : (
              <Button variant="secondary" type="button" disabled={busy} onClick={() => setConfirmClose(true)}>
                Tutup ujian
              </Button>
            ))}
          </>
        }
      />
      <PeriodTabs periodId={period.id} />
      {period.closed && <Banner kind="warning" title="Ujian ini sudah ditutup">Pengawas tidak bisa lagi mencatat kehadiran. Buka lagi bila masih ada ujian susulan.</Banner>}
      {saveError && !editing && <Banner kind="error">{saveError}</Banner>}

      {manage && editing ? (
        <Card as="section" aria-labelledby="ubah" className="flex flex-col gap-4 lg:max-w-200">
          <h2 id="ubah" className="m-0 text-body-strong">
            Ubah aturan
          </h2>
          <PeriodFormFields
            initial={formFromPeriod(period)}
            submitLabel="Simpan perubahan"
            busy={busy}
            error={saveError}
            onSubmit={(f: PeriodForm) => void save(periodBody(f))}
            extraActions={
              <Button variant="secondary" type="button" onClick={() => setEditing(false)}>
                Batal
              </Button>
            }
          />
        </Card>
      ) : (
        <Card tone="muted" className="flex items-start gap-3">
          <ShieldCheck aria-hidden strokeWidth={1.75} className="mt-0.5 size-5 shrink-0 text-papan" />
          <p className="m-0 text-isi">
            <span className="font-semibold">Syarat boleh ujian: </span>
            {ruleSummary(period)}
          </p>
        </Card>
      )}

      <Eligibility periodId={period.id} version={version} />

      <Dialog
        alert
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title="Tutup ujian ini?"
        description="Pengawas tidak bisa lagi mencatat kehadiran di ruang ujian ini. Ujian bisa dibuka lagi kapan saja."
        actions={
          <Button variant="danger" disabled={busy} onClick={() => void save({ closed: true })}>
            Ya, tutup ujian
          </Button>
        }
      />
    </PageMain>
  );
}

function Eligibility({ periodId, version }: { periodId: string; version: number }) {
  const { schoolId, hasRole } = useWorkspace();
  const seesAll = hasRole('wakasek', 'kepsek', 'admin');
  const [classes, setClasses] = useState<ClassList['items']>([]);
  const [classId, setClassId] = useState('');
  const [show, setShow] = useState<'ineligible' | 'all'>('ineligible');
  const [query, setQuery] = useState('');
  const [loaded, setLoaded] = useState<{ key: string; data: EligibilityList } | null>(null);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const [reloads, setReloads] = useState(0);
  const key = `${periodId}|${classId}|${show}|${version}|${reloads}`;

  useEffect(() => {
    if (!schoolId || !seesAll) return;
    api('/classes', ClassList, { schoolId }).then((r) => setClasses(r.items)).catch(() => undefined);
  }, [schoolId, seesAll]);

  useEffect(() => {
    if (!schoolId) return;
    const q = new URLSearchParams({ show });
    if (classId) q.set('classId', classId);
    api(`/exam/periods/${periodId}/eligibility?${q}`, EligibilityList, { schoolId })
      .then((data) => setLoaded({ key, data }))
      .catch((err: unknown) => setFailed({ key, message: err instanceof ApiError ? err.message : 'Tidak bisa memuat daftar.' }));
  }, [schoolId, periodId, classId, show, key]);

  const data = loaded?.key === key ? loaded.data : null;
  const error = failed?.key === key ? failed.message : null;
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => (data?.items ?? []).filter((i) => !q || i.student.name.toLowerCase().includes(q)), [data, q]);
  const paged = usePaged(rows, PAGE);
  const byAttendance = data?.items.filter((i) => i.reasons.some((r) => r.kind === 'attendance')).length ?? 0;
  const byBills = data?.items.filter((i) => i.reasons.some((r) => r.kind === 'bills')).length ?? 0;

  return (
    <>
      {data && (
        <ul aria-label="Ringkasan boleh ujian" className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-3">
          <li className="flex">
            <StatCard className="flex-1" title="Siswa" tone="papan" icon={Users} value={data.counts.students} unit="siswa" note={classId ? 'Di rombel ini' : 'Semua yang bisa Anda lihat'} />
          </li>
          <li className="flex">
            <StatCard
              className="flex-1"
              title="Boleh ujian"
              tone="hadir"
              icon={UserCheck}
              value={data.counts.eligible}
              unit="siswa"
              meter={data.counts.students > 0 ? data.counts.eligible / data.counts.students : null}
              note={<span role="status">{`${data.counts.eligible} dari ${data.counts.students} siswa boleh ujian`}</span>}
            />
          </li>
          <li className="flex">
            <StatCard
              className="flex-1"
              title="Belum boleh"
              tone={data.counts.ineligible > 0 ? 'alpa' : 'netral'}
              icon={Ban}
              value={data.counts.ineligible}
              unit="siswa"
              {...(show === 'ineligible' && data.counts.ineligible > 0
                ? { parts: [{ value: byAttendance, label: 'kehadiran' }, { value: byBills, label: 'tagihan' }] }
                : { note: data.counts.ineligible > 0 ? 'Lihat alasannya di daftar' : 'Semua memenuhi syarat' })}
            />
          </li>
        </ul>
      )}

      <DataCard
        title="Boleh ujian"
        {...(data ? { aside: show === 'ineligible' ? `${rows.length} belum boleh` : `${rows.length} siswa` } : {})}
        toolbar={
          <>
            <SearchBox label="Cari siswa" value={query} onChange={setQuery} className="w-52" />
            {seesAll && (
              <label className="flex items-center gap-2 text-small text-tinta-muted">
                Rombel
                <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
                  <option value="">Semua rombel</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <SegmentedControl
              label="Tampilkan"
              value={show}
              onChange={setShow}
              options={[
                { value: 'ineligible', label: 'Belum boleh' },
                { value: 'all', label: 'Semua siswa' },
              ]}
            />
          </>
        }
        {...(rows.length > PAGE ? { footer: <Pagination page={paged.page} pageCount={paged.pageCount} total={paged.total} size={PAGE} onPage={paged.setPage} /> } : {})}
      >
        {error && <ErrorState headingLevel="h3" title={error} onRetry={() => setReloads((n) => n + 1)} />}
        {!data && !error && <SkeletonRows count={4} />}
        {data && data.items.length === 0 && <EmptyState bare headingLevel="h3" kind="done" title={show === 'all' ? 'Tidak ada siswa.' : 'Semua siswa boleh ujian.'} />}
        {data && data.items.length > 0 && rows.length === 0 && <EmptyState bare headingLevel="h3" kind="search" title="Tidak ada siswa dengan nama itu." />}
        {rows.length > 0 && (
          <Table caption="Boleh ujian per siswa" bare dense sticky className="min-w-[40rem]">
            <TableHead>
              <tr>
                <Th>Siswa</Th>
                <Th>Status</Th>
                <Th>Alasan</Th>
              </tr>
            </TableHead>
            <TableBody>
              {paged.slice.map((i) => (
                <TableRow key={i.enrollmentId} aria-label={i.student.name}>
                  <Th scope="row">
                    <PersonCell name={i.student.name} detail={i.className} />
                  </Th>
                  <Td>{i.eligible ? <Chip tone="hadir">Boleh ujian</Chip> : <Chip tone="alpa">Belum boleh</Chip>}</Td>
                  <Td>
                    {i.reasons.length === 0 ? (
                      <span className="text-small text-tinta-muted">–</span>
                    ) : (
                      <span className="flex flex-wrap gap-1">
                        {i.reasons.map((r) => (
                          <Chip key={r.kind} tone={r.kind === 'attendance' ? 'telat' : 'izin'}>
                            {reasonLabel(r)}
                          </Chip>
                        ))}
                      </span>
                    )}
                  </Td>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>
    </>
  );
}

export default function PeriodPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <ExamGate roles={EXAM_VIEWING}>
      <PeriodView id={id} />
    </ExamGate>
  );
}
