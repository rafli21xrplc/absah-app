'use client';

import { CreatePointEvidenceResponse, POINT_ENTRY_MAX_BACKDATE_DAYS, PointEntry, PointRuleList, PointStudentList, type PointRule } from '@absah/contracts';
import { Banner, Button, buttonStyles, Card, cx, DataHeader, DateInput, Dialog, EmptyState, Field, PageMain, Textarea } from '@absah/ui';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { checkEvidence, earliestEntryDate, POINT_PROFILE_READERS, POINT_RECORDERS, signedPoints } from '@/lib/ksw';
import { todayIn } from '@/lib/leave';
import { putPhoto } from '@/lib/pickup';
import { useWorkspace } from '@/lib/workspace';
import { EvidenceField } from './evidence-field';
import { RulePicker } from './rule-picker';
import { StudentPicker, type PickedStudent } from './student-picker';

/**
 * Poin kesiswaan (KSW-02): a teacher picks the student and the rule, may add a date, a note and a photo or PDF as
 * evidence, and saves. The rule's points are copied by the API, so nothing is typed by hand here.
 */
export default function PoinPage() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [notice, setNotice] = useState<{ entry: PointEntry; student: string } | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const recorder = hasRole(...POINT_RECORDERS);

  return (
    <IfCap
      name="student.points"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Poin kesiswaan belum diaktifkan." />
        </PageMain>
      }
    >
      <PageMain width="full">
        <DataHeader
          title="Poin kesiswaan"
          subtitle="Catat pelanggaran atau prestasi siswa."
          actions={
            <Link href="/poin/aturan" className={cx(buttonStyles({ variant: 'outline' }), 'no-underline')}>
              Aturan poin dan ambang
            </Link>
          }
        />
        <div ref={noticeRef}>
          {notice && (
            <Banner
              kind="info"
              title="Tersimpan"
              action={
                hasRole(...POINT_PROFILE_READERS) ? (
                  <Link href={`/poin/${notice.entry.enrollmentId}`} className={cx(buttonStyles({ variant: 'outline' }), 'no-underline')}>
                    Lihat poin siswa
                  </Link>
                ) : undefined
              }
            >
              {notice.student}, {notice.entry.rule} ({signedPoints(notice.entry.points)}).
            </Banner>
          )}
        </div>
        {recorder ? (
          <NewEntry
            schoolId={schoolId}
            timezone={timezone}
            onDone={(entry, student) => {
              setNotice({ entry, student });
              noticeRef.current?.scrollIntoView({ block: 'nearest' });
            }}
          />
        ) : (
          <EmptyState kind="noAccess" title="Peran Anda tidak mencatat poin.">
            Poin siswa dibuka dari daftar tugas tindak lanjut.
          </EmptyState>
        )}
      </PageMain>
    </IfCap>
  );
}

type Problems = { student?: string; rule?: string; evidence?: string; form?: string };

function NewEntry({ schoolId, timezone, onDone }: { schoolId: string | null; timezone: string; onDone: (e: PointEntry, student: string) => void }) {
  const today = todayIn(timezone);
  const [rules, setRules] = useState<PointRule[] | null>(null);
  const [student, setStudent] = useState<PickedStudent | null>(null);
  const [ruleId, setRuleId] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [problems, setProblems] = useState<Problems>({});
  const fileInput = useRef<HTMLInputElement>(null);
  // One key per entry until it went through; any change makes it another entry.
  const key = useRef<string | null>(null);
  const changed = () => {
    key.current = null;
  };
  const problem = (next: Problems) => setProblems((p) => ({ ...p, ...next }));

  useEffect(() => {
    if (!schoolId) return;
    api('/point-rules', PointRuleList, { schoolId })
      .then((r) => setRules(r.items))
      .catch(() => {
        setRules([]);
        problem({ form: 'Tidak bisa memuat aturan poin.' });
      });
  }, [schoolId]);

  const rule = rules?.find((r) => r.id === ruleId);

  async function uploadEvidence(f: File) {
    const check = checkEvidence(f);
    if (!check.ok) throw new Error(check.message);
    const created = await api('/point-entries/evidence', CreatePointEvidenceResponse, {
      method: 'POST',
      schoolId,
      idempotencyKey: newIdempotencyKey(),
      body: { fileSize: f.size, contentType: check.contentType },
    });
    await putPhoto(created.upload, f);
    return { id: created.evidenceId, contentType: check.contentType };
  }

  function check(e: FormEvent) {
    e.preventDefault();
    const next: Problems = {};
    if (!student) next.student = 'Pilih siswa dulu.';
    if (!rule) next.rule = 'Pilih aturannya.';
    setProblems(next);
    if (next.student || next.rule) return;
    // A pelanggaran asks first: the points count against the student and only wakasek or admin can undo them.
    if (rule?.kind === 'violation') setConfirming(true);
    else void save();
  }

  async function save() {
    if (!student || !rule) return;
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setProblems({});
    try {
      const evidence = file ? await uploadEvidence(file) : undefined;
      const body = { enrollmentId: student.enrollmentId, ruleId: rule.id, ...(date !== today ? { date } : {}), ...(note.trim() ? { note } : {}), ...(evidence ? { evidence } : {}) };
      const entry = await api('/point-entries', PointEntry, { method: 'POST', schoolId, idempotencyKey: key.current, body });
      key.current = null;
      onDone(entry, student.name);
      setStudent(null);
      setRuleId('');
      setDate(today);
      setNote('');
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
    } catch (err) {
      problem({ form: err instanceof ApiError ? err.message : err instanceof Error && err.message.startsWith('Bukti') ? err.message : 'Belum tersimpan. Periksa sinyal, lalu kirim lagi.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {problems.form && <Banner kind="error">{problems.form}</Banner>}
      <form aria-label="Catat poin" className="grid gap-4 lg:grid-cols-2 lg:items-start" onSubmit={check} noValidate>
        <Card as="section" padding="lg" className="lg:col-start-1">
          <StudentPicker
            schoolId={schoolId}
            path="/point-entries/students"
            schema={PointStudentList}
            student={student}
            error={problems.student}
            onPick={(s) => {
              changed();
              setStudent(s);
              problem({ student: undefined });
            }}
          />
        </Card>
        <Card as="section" padding="lg" className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <RulePicker
            rules={rules}
            value={ruleId}
            error={problems.rule}
            onChange={(id) => {
              changed();
              setRuleId(id);
              problem({ rule: undefined });
            }}
          />
        </Card>
        <Card as="section" padding="lg" className="flex flex-col gap-5 lg:col-start-1">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Tanggal kejadian" hint={`Paling lama ${POINT_ENTRY_MAX_BACKDATE_DAYS} hari ke belakang.`}>
              <DateInput
                type="date"
                value={date}
                min={earliestEntryDate(today)}
                max={today}
                onChange={(e) => {
                  changed();
                  setDate(e.target.value || today);
                }}
              />
            </Field>
            <EvidenceField
              inputRef={fileInput}
              file={file}
              error={problems.evidence}
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onPick={(picked, input) => {
                changed();
                const verdict = picked ? checkEvidence(picked) : null;
                if (picked && verdict && !verdict.ok) {
                  problem({ evidence: verdict.message });
                  input.value = '';
                  setFile(null);
                  return;
                }
                if (!picked) input.value = '';
                problem({ evidence: undefined });
                setFile(picked);
              }}
            />
          </div>
          <Field label="Catatan" optional>
            <Textarea
              value={note}
              maxLength={500}
              rows={3}
              onChange={(e) => {
                changed();
                setNote(e.target.value);
              }}
            />
          </Field>
          {student && rule && (
            <p className="m-0 rounded-kontrol bg-ubin p-3 text-isi">
              Akan dicatat: <strong>{rule.name}</strong> ({signedPoints(rule.points)}) untuk <strong>{student.name}</strong>.
            </p>
          )}
          <Button variant="stabilo" type="submit" loading={busy} className="w-full sm:w-auto sm:self-start">
            Simpan
          </Button>
        </Card>
      </form>

      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
        alert
        title="Catat pelanggaran?"
        description={rule && student ? `${rule.name} (${signedPoints(rule.points)}) untuk ${student.name}. Poin ini mengurangi total siswa; hanya wakasek atau admin yang bisa membatalkannya.` : undefined}
        actions={
          <Button
            variant="danger"
            onClick={() => {
              setConfirming(false);
              void save();
            }}
          >
            Ya, catat
          </Button>
        }
      />
    </div>
  );
}
