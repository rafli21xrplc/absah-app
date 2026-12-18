'use client';

import { MemorizationLog, MemorizationStudentList, surahLabel } from '@absah/contracts';
import { Banner, Button, Card, DataHeader, EmptyState, Field, Input, PageMain, Select, Textarea } from '@absah/ui';
import { BookOpen } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { ayatIn, ayatProblem, MEMORIZATION_WRITERS, optionalInt, SURAH_OPTIONS } from '@/lib/memorization';
import { useWorkspace } from '@/lib/workspace';
import { HafalanHistory } from '../../_hafalan/history';
import { StudentPicker, type PickedStudent } from '../poin/student-picker';

// The picker keys a student by enrollmentId; hafalan follows the student, so the student id takes that place.
const PickerList = MemorizationStudentList.transform((r) => ({ items: r.items.map((s) => ({ enrollmentId: s.studentId, name: s.name, className: s.className })) }));
const QUICK_SCORES = [70, 80, 90, 100];
const quick = 'rounded-full px-3 text-small lg:min-h-8 aria-pressed:border-papan aria-pressed:bg-papan-soft';

/** Setoran hafalan (KEG-03): the guru tahfidz finds the student and records what was recited. */
function Hafalan() {
  const { schoolId } = useWorkspace();
  const [student, setStudent] = useState<PickedStudent | null>(null);
  const [surah, setSurah] = useState(1);
  const [ayatFrom, setAyatFrom] = useState('');
  const [ayatTo, setAyatTo] = useState('');
  const [score, setScore] = useState('');
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One key per setoran until it went through; any change makes it another one.
  const key = useRef<string | null>(null);
  const changed = () => {
    key.current = null;
    setSaved(null);
  };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!student) return;
    const problem = ayatProblem(surah, Number(ayatFrom), Number(ayatTo));
    setRangeError(problem);
    if (problem) return;
    const formEl = e.currentTarget;
    const d = new FormData(formEl);
    const body = {
      studentId: student.enrollmentId,
      surah,
      ayatFrom: Number(ayatFrom),
      ayatTo: Number(ayatTo),
      juz: optionalInt(String(d.get('juz') ?? '')),
      score: optionalInt(score),
      note: String(d.get('note') ?? '').trim() || undefined,
    };
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    try {
      const log = await api('/memorization-logs', MemorizationLog, { method: 'POST', schoolId, idempotencyKey: key.current, body });
      key.current = null;
      formEl.reset();
      // The next setoran usually continues where this one ended.
      const next = log.ayatTo < ayatIn(log.surah) ? log.ayatTo + 1 : null;
      setAyatFrom(next ? String(next) : '');
      setAyatTo('');
      setScore('');
      setSaved(`Setoran ${surahLabel(log.surah, log.ayatFrom, log.ayatTo)} tersimpan.`);
      setReload((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu kirim lagi.');
    } finally {
      setBusy(false);
    }
  }

  const max = ayatIn(surah);
  return (
    <PageMain width="full">
      <DataHeader title="Setoran hafalan" subtitle="Catat hafalan Al-Qur'an yang disetorkan siswa. Riwayatnya terlihat juga oleh siswa dan orang tua di portal." />
      {saved && (
        <Banner kind="info" title="Tersimpan">
          {saved}
        </Banner>
      )}
      {error && <Banner kind="error">{error}</Banner>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[28rem_minmax(0,1fr)] lg:items-start">
        <Card as="section" padding="lg" aria-labelledby="setoran" className="flex flex-col gap-4">
          <h2 id="setoran" className="m-0 text-h2">
            Setoran baru
          </h2>
          <StudentPicker
            schoolId={schoolId}
            path="/memorization-logs/students"
            schema={PickerList}
            student={student}
            onPick={(s) => {
              changed();
              setStudent(s);
            }}
          />
          {student && (
            <form className="flex flex-col gap-4" onSubmit={(e) => void submit(e)} onChange={changed} noValidate>
              <Field label="Surah">
                <Select
                  value={surah}
                  onChange={(e) => {
                    changed();
                    setSurah(Number(e.target.value));
                    setRangeError(null);
                  }}
                >
                  {SURAH_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Ayat awal" hint={`1–${max}`}>
                  <Input name="ayatFrom" className="w-full" type="number" inputMode="numeric" min={1} max={max} required value={ayatFrom} onChange={(e) => setAyatFrom(e.target.value)} />
                </Field>
                <Field label="Ayat akhir" hint={`maks ${max}`} error={rangeError ?? undefined}>
                  <Input name="ayatTo" className="w-full" type="number" inputMode="numeric" min={1} max={max} required value={ayatTo} onChange={(e) => setAyatTo(e.target.value)} />
                </Field>
              </div>
              <Button type="button" variant="secondary" className="self-start rounded-full px-3 text-small lg:min-h-8" onClick={() => setAyatTo(String(max))}>
                Sampai akhir surah ({max})
              </Button>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Juz" hint="1–30, boleh kosong">
                  <Input name="juz" className="w-full" type="number" inputMode="numeric" min={1} max={30} />
                </Field>
                <Field label="Nilai" hint="0–100, boleh kosong">
                  <Input name="score" className="w-full" type="number" inputMode="numeric" min={0} max={100} value={score} onChange={(e) => setScore(e.target.value)} />
                </Field>
              </div>
              <div role="group" aria-label="Pilih nilai cepat" className="flex flex-wrap gap-2">
                {QUICK_SCORES.map((n) => (
                  <Button
                    key={n}
                    type="button"
                    variant="secondary"
                    aria-pressed={score === String(n)}
                    className={quick}
                    onClick={() => {
                      changed();
                      setScore(String(n));
                    }}
                  >
                    {n}
                  </Button>
                ))}
              </div>
              <Field label="Catatan" optional>
                <Textarea name="note" maxLength={500} rows={2} placeholder="Misalnya: tajwid mad perlu diulang" />
              </Field>
              <Button type="submit" loading={busy} disabled={busy} className="w-full sm:w-auto sm:self-start">
                Simpan setoran
              </Button>
            </form>
          )}
        </Card>

        {student && schoolId ? (
          <Card as="div" className="min-w-0">
            <HafalanHistory schoolId={schoolId} studentId={student.enrollmentId} reload={reload} />
          </Card>
        ) : (
          <EmptyState kind="empty" icon={BookOpen} title="Pilih siswa untuk melihat riwayat hafalannya.">
            Setelah siswa dipilih, setoran sebelumnya muncul di sini, jadi Anda tahu sampai mana hafalannya.
          </EmptyState>
        )}
      </div>
    </PageMain>
  );
}

export default function HafalanPage() {
  const { hasRole } = useWorkspace();
  return (
    <IfCap
      name="religious.memorization"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Hafalan belum diaktifkan." />
        </PageMain>
      }
    >
      {hasRole(...MEMORIZATION_WRITERS) ? (
        <Hafalan />
      ) : (
        <PageMain>
          <DataHeader title="Setoran hafalan" />
          <EmptyState kind="noAccess" title="Halaman ini untuk guru tahfidz." />
        </PageMain>
      )}
    </IfCap>
  );
}
