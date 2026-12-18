'use client';

import { CreateLeaveAttachmentResponse, LEAVE_ATTACHMENT_MAX_BYTES, LEAVE_ATTACHMENT_TYPES, LeaveRequest, LeaveRequestList, LeaveStudentList, type LeaveKind } from '@absah/contracts';
import {
  Avatar,
  Banner,
  BoardSection,
  Button,
  buttonStyles,
  Card,
  Chip,
  ChoiceGroup,
  cx,
  DataHeader,
  DateRangeInput,
  Field,
  ListCardList,
  ListCardRow,
  PageMain,
  Select,
  Textarea,
} from '@absah/ui';
import { ArrowLeft, CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { COMMON_LEAVE_REASONS, dateRangeLabel, LEAVE_KIND_LABELS, LEAVE_STATUS_LABELS, quickRanges, spanDays, todayIn } from '@/lib/leave';
import { useWorkspace } from '@/lib/workspace';
import { EvidenceField } from '../../poin/evidence-field';

type AttachmentType = (typeof LEAVE_ATTACHMENT_TYPES)[number];
const isAttachmentType = (type: string): type is AttachmentType => (LEAVE_ATTACHMENT_TYPES as readonly string[]).includes(type);
const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');
const quick = 'rounded-full px-3 text-small lg:min-h-8 aria-pressed:border-papan aria-pressed:bg-papan-soft';
const KIND_HINTS: Record<LeaveKind, string> = {
  sakit: 'Tidak masuk karena sakit. Surat dokter boleh menyusul.',
  izin: 'Tidak masuk karena keperluan lain, misalnya acara keluarga.',
};

/** Enter izin: the wali kelas after a call or a letter (approved at once), or a parent (pending). */
export default function IzinBaruPage() {
  const { schoolId, me } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timezone);
  const [students, setStudents] = useState<LeaveStudentList['items'] | null>(null);
  const [pending, setPending] = useState<LeaveRequestList['items'] | null>(null);
  const [pendingFailed, setPendingFailed] = useState(false);
  const [pendingTry, setPendingTry] = useState(0);
  const [enrollmentId, setEnrollmentId] = useState('');
  const [kind, setKind] = useState<LeaveKind>('sakit');
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState(today);
  const [reason, setReason] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<LeaveRequest | null>(null);
  const actionKey = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!schoolId) return;
    api('/leave-requests/students', LeaveStudentList, { schoolId })
      .then((r) => setStudents(r.items))
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat daftar siswa.'));
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    api('/leave-requests?status=pending', LeaveRequestList, { schoolId })
      .then((r) => setPending(r.items))
      .catch(() => setPendingFailed(true));
  }, [schoolId, pendingTry]);

  async function uploadAttachment(f: File) {
    if (!isAttachmentType(f.type)) throw new Error('Lampiran harus foto (JPG, PNG, WebP) atau PDF.');
    const created = await api('/leave-requests/attachments', CreateLeaveAttachmentResponse, {
      method: 'POST',
      body: { fileSize: f.size, contentType: f.type },
      schoolId,
      idempotencyKey: newIdempotencyKey(),
    });
    const put = await fetch(created.upload.url, { method: 'PUT', headers: created.upload.headers, body: f });
    if (!put.ok) throw new Error('Lampiran gagal terunggah. Coba lagi.');
    return { id: created.attachmentId, contentType: f.type };
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    actionKey.current ??= newIdempotencyKey();
    try {
      const attachment = file ? await uploadAttachment(file) : undefined;
      const body = { enrollmentId, kind, startsOn, endsOn, reason, ...(attachment ? { attachment } : {}) };
      setSaved(await api('/leave-requests', LeaveRequest, { method: 'POST', body, schoolId, idempotencyKey: actionKey.current }));
      actionKey.current = null;
      setPendingTry((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : 'Tidak tersimpan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  const change = <T,>(set: (v: T) => void) => (v: T) => {
    actionKey.current = null; // a different answer is a new request
    setError(null);
    set(v);
  };
  const again = () => {
    setSaved(null);
    setEnrollmentId('');
    setReason('');
    setFile(null);
    setStartsOn(today);
    setEndsOn(today);
  };

  const student = students?.find((s) => s.enrollmentId === enrollmentId) ?? null;
  const openForStudent = pending?.filter((l) => l.student.enrollmentId === enrollmentId) ?? [];
  const days = startsOn && endsOn ? spanDays(startsOn, endsOn) : 0;

  return (
    <PageMain width="full">
      <DataHeader
        title="Catat izin"
        subtitle="Untuk izin yang Anda terima lewat telepon atau surat. Yang dicatat wali kelas langsung disetujui."
        actions={
          <Link className={linkButton} href="/izin">
            <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Izin siswa
          </Link>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,40rem)_minmax(0,1fr)] xl:items-start">
        {saved ? (
          <Card as="section" padding="lg" tone="active" aria-labelledby="tercatat" className="flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-ubin bg-hadir-soft text-hadir">
                <CircleCheck strokeWidth={1.75} className="size-5" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 id="tercatat" className="m-0 text-h2">
                  Izin tercatat
                </h2>
                <p role="status" className="m-0 text-isi">
                  {saved.student.name}: {LEAVE_KIND_LABELS[saved.kind]}, {dateRangeLabel(saved.startsOn, saved.endsOn)}. Status: {LEAVE_STATUS_LABELS[saved.status]}.
                  {saved.status === 'approved' ? ' Presensi siswa ini terisi otomatis.' : ' Menunggu persetujuan wali kelas.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={again}>Catat izin lain</Button>
              <Link className={linkButton} href="/izin">
                Lihat daftar izin
              </Link>
            </div>
          </Card>
        ) : (
          <Card as="section" padding="lg" aria-labelledby="form-izin">
            <form className="flex flex-col gap-5" onSubmit={(e) => void submit(e)}>
              <h2 id="form-izin" className="m-0 text-h2">
                Izin baru
              </h2>
              <div className="flex flex-col gap-2">
                <Field label="Siswa">
                  <Select required value={enrollmentId} onChange={(e) => change(setEnrollmentId)(e.target.value)}>
                    <option value="">{students ? 'Pilih siswa' : 'Memuat…'}</option>
                    {students?.map((s) => (
                      <option key={s.enrollmentId} value={s.enrollmentId}>
                        {s.name} · {s.className}
                      </option>
                    ))}
                  </Select>
                </Field>
                {student && (
                  <div className="flex flex-wrap items-center gap-3 rounded-ubin bg-ubin px-3 py-2">
                    <Avatar name={student.name} seed={student.enrollmentId} size={36} />
                    <span className="min-w-0 flex-1 font-semibold">{student.name}</span>
                    <Chip square tone="papan">
                      {student.className}
                    </Chip>
                  </div>
                )}
                {openForStudent.length > 0 && (
                  <Banner kind="info" title="Sudah ada izin menunggu">
                    {openForStudent.map((l) => `${LEAVE_KIND_LABELS[l.kind]}, ${dateRangeLabel(l.startsOn, l.endsOn)}`).join('; ')}. Periksa agar tidak tercatat dua kali.
                  </Banner>
                )}
              </div>

              <ChoiceGroup
                legend="Jenis"
                name="kind"
                value={kind}
                onValueChange={(v) => change(setKind)(v === 'izin' ? 'izin' : 'sakit')}
                options={(['sakit', 'izin'] as const).map((k) => ({ value: k, label: LEAVE_KIND_LABELS[k], hint: KIND_HINTS[k] }))}
              />

              <div className="flex flex-col gap-2">
                <Field label="Tanggal izin" hint={days > 0 ? `${days} hari` : undefined}>
                  <DateRangeInput
                    aria-label="Tanggal izin"
                    required
                    from={startsOn}
                    to={endsOn}
                    onChange={(from, to) => {
                      change(setStartsOn)(from);
                      setEndsOn(to);
                    }}
                  />
                </Field>
                <div role="group" aria-label="Tanggal cepat" className="flex flex-wrap gap-2">
                  {quickRanges(today).map((r) => (
                    <Button
                      key={r.label}
                      type="button"
                      variant="secondary"
                      aria-pressed={startsOn === r.from && endsOn === r.to}
                      className={quick}
                      onClick={() => {
                        change(setStartsOn)(r.from);
                        setEndsOn(r.to);
                      }}
                    >
                      {r.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Field label="Alasan">
                  <Textarea required minLength={3} maxLength={500} rows={2} value={reason} onChange={(e) => change(setReason)(e.target.value)} placeholder="Misalnya: demam, ibu menelepon pagi ini" />
                </Field>
                <div role="group" aria-label="Yang sering dipakai" className="flex flex-wrap gap-2">
                  {COMMON_LEAVE_REASONS[kind].map((r) => (
                    <Button key={r} type="button" variant="secondary" aria-pressed={reason === r} className={quick} onClick={() => change(setReason)(r)}>
                      {r}
                    </Button>
                  ))}
                </div>
              </div>

              <EvidenceField
                label="Surat atau foto"
                inputRef={fileInput}
                file={file}
                error={fileError}
                accept={LEAVE_ATTACHMENT_TYPES.join(',')}
                onPick={(f, input) => {
                  setFileError(undefined);
                  if (f && !isAttachmentType(f.type)) {
                    setFileError('Lampiran harus foto (JPG, PNG, WebP) atau PDF.');
                    input.value = '';
                    return;
                  }
                  if (f && f.size > LEAVE_ATTACHMENT_MAX_BYTES) {
                    setFileError('Lampiran maksimal 5 MB.');
                    input.value = '';
                    return;
                  }
                  if (!f) input.value = '';
                  change(setFile)(f);
                }}
              />

              {error && <Banner kind="error">{error}</Banner>}
              <Button type="submit" size="52" loading={busy} disabled={busy || !enrollmentId} className="w-full sm:w-auto sm:self-start">
                Simpan izin
              </Button>
            </form>
          </Card>
        )}

        <aside className="flex min-w-0 flex-col gap-4" aria-label="Tentang izin">
          <BoardSection
            title="Menunggu persetujuan"
            {...(pending && pending.length > 0 ? { count: `${pending.length} izin` } : {})}
            state={pendingFailed ? 'error' : pending === null ? 'loading' : pending.length === 0 ? 'empty' : 'ready'}
            emptyText="Tidak ada izin yang menunggu."
            onRetry={() => {
              setPendingFailed(false);
              setPendingTry((n) => n + 1);
            }}
          >
            <ListCardList label="Izin menunggu persetujuan">
              {(pending ?? []).slice(0, 5).map((l) => (
                <ListCardRow
                  key={l.id}
                  lead={<Avatar name={l.student.name} seed={l.student.enrollmentId} size={30} />}
                  title={l.student.name}
                  tags={<Chip tone={l.kind === 'sakit' ? 'sakit' : 'izin'}>{LEAVE_KIND_LABELS[l.kind]}</Chip>}
                  detail={`${l.student.className} · ${dateRangeLabel(l.startsOn, l.endsOn)}`}
                />
              ))}
            </ListCardList>
            {pending && pending.length > 5 && (
              <Link className="text-small font-bold text-papan" href="/izin">
                Lihat semua {pending.length} izin
              </Link>
            )}
          </BoardSection>
          <Card as="section" tone="muted" aria-labelledby="cara-izin" className="flex flex-col gap-2">
            <h2 id="cara-izin" className="m-0 text-body-strong">
              Cara izin dicatat
            </h2>
            <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
              <li>Dicatat wali kelas setelah telepon atau surat: langsung disetujui dan presensi siswa terisi otomatis.</li>
              <li>Diajukan orang tua lewat tautan WhatsApp atau portal: menunggu persetujuan wali kelas.</li>
              <li>Satu siswa hanya boleh punya satu izin di hari yang sama.</li>
              <li>Paling lama 30 hari, dan paling jauh 7 hari ke belakang.</li>
            </ul>
          </Card>
        </aside>
      </div>
    </PageMain>
  );
}
