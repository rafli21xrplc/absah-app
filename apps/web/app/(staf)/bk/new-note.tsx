'use client';

import { CounselingNote, COUNSELING_NOTE_MAX_LENGTH, PointStudentList } from '@absah/contracts';
import { Banner, Button, Card, DateInput, Field, SegmentedControl, Textarea } from '@absah/ui';
import { useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { FOLLOW_UP_LABELS } from '@/lib/ksw';
import { StudentPicker, type PickedStudent } from '../poin/student-picker';

type Problems = { student?: string; note?: string; followUpOn?: string; form?: string };

/** The form of a new note: the guru BK writes it right after a session. */
export function NewNote({ schoolId, today, onDone }: { schoolId: string | null; today: string; onDone: (student: string) => void }) {
  const [student, setStudent] = useState<PickedStudent | null>(null);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [followUp, setFollowUp] = useState<'none' | 'planned'>('none');
  const [followUpOn, setFollowUpOn] = useState('');
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<Problems>({});
  const key = useRef<string | null>(null);
  const changed = () => {
    key.current = null;
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Problems = {};
    if (!student) next.student = 'Pilih siswa dulu.';
    if (!note.trim()) next.note = 'Tulis catatannya.';
    if (followUp === 'planned' && followUpOn && followUpOn < date) next.followUpOn = 'Tanggal tindak lanjut tidak boleh sebelum tanggal sesi.';
    setProblems(next);
    if (!student || next.note || next.followUpOn) return;
    key.current ??= newIdempotencyKey();
    setBusy(true);
    try {
      const body = { enrollmentId: student.enrollmentId, ...(date !== today ? { date } : {}), note, followUp, ...(followUp === 'planned' && followUpOn ? { followUpOn } : {}) };
      await api('/counseling-notes', CounselingNote, { method: 'POST', schoolId, idempotencyKey: key.current, body });
      key.current = null;
      onDone(student.name);
      setStudent(null);
      setNote('');
      setDate(today);
      setFollowUp('none');
      setFollowUpOn('');
    } catch (err) {
      setProblems({ form: err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu kirim lagi.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" padding="lg" aria-labelledby="catatan-baru">
      <form className="flex flex-col gap-4" onSubmit={(e) => void submit(e)} noValidate>
        <h2 id="catatan-baru" className="m-0 text-h2">
          Catatan baru
        </h2>
        {problems.form && <Banner kind="error">{problems.form}</Banner>}
        <StudentPicker
          schoolId={schoolId}
          path="/counseling-notes/students"
          schema={PointStudentList}
          student={student}
          error={problems.student}
          onPick={(s) => {
            changed();
            setStudent(s);
            setProblems((p) => ({ ...p, student: undefined }));
          }}
        />
        <Field label="Tanggal sesi">
          <DateInput
            type="date"
            value={date}
            max={today}
            onChange={(e) => {
              changed();
              setDate(e.target.value || today);
            }}
          />
        </Field>
        <Field label="Catatan" error={problems.note} hint={note.length > COUNSELING_NOTE_MAX_LENGTH * 0.8 ? `${note.length} dari ${COUNSELING_NOTE_MAX_LENGTH} huruf` : undefined}>
          <Textarea
            value={note}
            maxLength={COUNSELING_NOTE_MAX_LENGTH}
            rows={6}
            onChange={(e) => {
              changed();
              setNote(e.target.value);
              setProblems((p) => ({ ...p, note: undefined }));
            }}
          />
        </Field>
        <SegmentedControl
          label="Tindak lanjut"
          value={followUp}
          onChange={(v) => {
            changed();
            setFollowUp(v);
          }}
          options={(['none', 'planned'] as const).map((f) => ({ value: f, label: FOLLOW_UP_LABELS[f] }))}
        />
        {followUp === 'planned' && (
          <Field label="Direncanakan pada" optional error={problems.followUpOn}>
            <DateInput
              type="date"
              value={followUpOn}
              min={date}
              onChange={(e) => {
                changed();
                setFollowUpOn(e.target.value);
              }}
            />
          </Field>
        )}
        <Button variant="stabilo" type="submit" loading={busy} className="w-full sm:w-auto sm:self-start">
          Simpan catatan
        </Button>
      </form>
    </Card>
  );
}
