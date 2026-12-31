'use client';

import { TeacherAttendance, TeacherLeaveList, TeacherToday, type TeacherLeave } from '@absah/contracts';
import { Banner, Button, buttonStyles, Card, Chip, cx, DataHeader, EmptyState, LoadingState, PageMain } from '@absah/ui';
import { CalendarOff, Check, Clock, LogIn, LogOut } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { lateLabel, minutesLate } from '@/lib/gate';
import { checkInSummary, clockLabel, dayLabel, leaveTiming, splitMyLeaves, startLabel, TEACHER_CHECKIN, TEACHER_LEAVE_KIND_LABELS, workedLabel } from '@/lib/teacher';
import { useWorkspace } from '@/lib/workspace';

const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');
const longDate = (date: string) => new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T00:00:00Z`));
const LEAVE_STATUS: Record<TeacherLeave['status'], { label: string; tone: 'telat' | 'hadir' | 'alpa' | 'neutral' }> = {
  pending: { label: 'Menunggu', tone: 'telat' },
  approved: { label: 'Disetujui', tone: 'hadir' },
  rejected: { label: 'Ditolak', tone: 'alpa' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
};

/** One step of the day: done (time), next (waiting for the tap) or later. */
function Step({ icon: Icon, title, time, note, state }: { icon: typeof LogIn; title: string; time: string | null; note: string; state: 'done' | 'next' | 'later' }) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden
        className={cx(
          'inline-flex size-10 shrink-0 items-center justify-center rounded-ubin',
          state === 'done' ? 'bg-hadir-soft text-hadir' : state === 'next' ? 'bg-papan-soft text-papan' : 'bg-ubin text-tinta-muted',
        )}
      >
        {state === 'done' ? <Check strokeWidth={2} className="size-5" /> : <Icon strokeWidth={1.75} className="size-5" />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="flex flex-wrap items-baseline gap-2">
          <span className="font-semibold">{title}</span>
          {time && <span className="text-h2 tabular-nums">{time}</span>}
        </span>
        <span className="text-small text-tinta-muted">{note}</span>
      </span>
    </li>
  );
}

/** Absen guru (GRU-01): the teacher checks in and out from the staff app; the API decides whether it is late. */
function AbsenGuru() {
  const { schoolId, me } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [today, setToday] = useState<TeacherToday | null>(null);
  const [leaves, setLeaves] = useState<TeacherLeave[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => new Date().toISOString());
  // One key per tap until it went through, so a retry after a bad signal is the same request.
  const key = useRef<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    api('/teacher-attendance/today', TeacherToday, { schoolId })
      .then((t) => {
        setToday(t);
        setError(null);
      })
      .catch(() => setError('Tidak bisa memuat absen hari ini.'));
    // The side card is a help, not the page: a failure leaves it out.
    api('/teacher-leaves?status=all&mine=true', TeacherLeaveList, { schoolId })
      .then((r) => setLeaves(r.items))
      .catch(() => setLeaves([]));
  }, [schoolId]);

  // The clock on the card and "sudah n jam di sekolah" move once a minute; nothing else depends on it.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date().toISOString()), 30_000);
    return () => clearInterval(timer);
  }, []);

  async function act(path: 'check-in' | 'check-out') {
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    try {
      const attendance = await api(`/teacher-attendance/${path}`, TeacherAttendance, { method: 'POST', schoolId, idempotencyKey: key.current, body: {} });
      key.current = null;
      setToday((t) => (t ? { ...t, attendance } : t));
      setNow(new Date().toISOString());
    } catch (err) {
      if (err instanceof ApiError && err.status < 500) key.current = null;
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu ketuk lagi.');
    } finally {
      setBusy(false);
    }
  }

  const a = today?.attendance ?? null;
  const late = a && today ? minutesLate(timezone, a.checkedInAt, today.schoolStart.slice(0, 5)) : 0;
  const mine = leaves && today ? splitMyLeaves(leaves, today.schoolDate).active : [];

  return (
    <PageMain width="full">
      <DataHeader
        title="Absen guru"
        subtitle={today ? longDate(today.schoolDate) : 'Catat jam masuk dan pulang Anda di sekolah.'}
        actions={
          <Link className={linkButton} href="/izin-guru">
            <CalendarOff aria-hidden strokeWidth={1.75} className="size-4" /> Izin guru
          </Link>
        }
      />
      {error && <Banner kind="error">{error}</Banner>}
      {!today && !error && <LoadingState variant="detail" label="Memuat absen hari ini" />}
      {today && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] lg:items-start">
          <Card as="section" padding="lg" aria-labelledby="hari-ini" tone={a && !a.checkedOutAt ? 'active' : 'default'} className="flex flex-col gap-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 id="hari-ini" className="m-0 text-body-strong">
                  Hari ini
                </h2>
                <p className="m-0 text-angka tabular-nums" aria-label={`Sekarang pukul ${clockLabel(now, timezone)}`}>
                  {clockLabel(now, timezone)}
                </p>
              </div>
              {today.schoolDay ? (
                <Chip tone="papan">
                  <Clock aria-hidden strokeWidth={1.75} className="size-3.5" /> Sekolah mulai {startLabel(today.schoolStart)}
                </Chip>
              ) : (
                <Chip>Bukan hari sekolah</Chip>
              )}
            </div>

            {!today.schoolDay && !a ? (
              <EmptyState bare headingLevel="p" kind="offDay" title="Hari ini bukan hari sekolah.">
                Tidak ada yang perlu diabsen. Sampai jumpa di hari sekolah berikutnya.
              </EmptyState>
            ) : (
              <>
                <ol className="m-0 flex list-none flex-col gap-4 p-0" aria-label="Langkah hari ini">
                  <Step
                    icon={LogIn}
                    title="Masuk"
                    time={a ? clockLabel(a.checkedInAt, timezone) : null}
                    state={a ? 'done' : 'next'}
                    note={a ? (a.late ? `Terlambat ${lateLabel(late)}` : 'Tepat waktu') : `Ketuk "Absen masuk" saat tiba. Lewat pukul ${startLabel(today.schoolStart)} terhitung terlambat.`}
                  />
                  <Step
                    icon={LogOut}
                    title="Pulang"
                    time={a?.checkedOutAt ? clockLabel(a.checkedOutAt, timezone) : null}
                    state={a?.checkedOutAt ? 'done' : a ? 'next' : 'later'}
                    note={
                      a?.checkedOutAt
                        ? `${workedLabel(a.checkedInAt, a.checkedOutAt)} di sekolah. Salah jam? Ketuk lagi, yang terakhir dipakai.`
                        : a
                          ? `Sudah ${workedLabel(a.checkedInAt, now)} di sekolah.`
                          : 'Setelah absen masuk.'
                    }
                  />
                </ol>
                {a && (
                  <p role="status" className="m-0 rounded-ubin bg-ubin px-3 py-2 text-small text-tinta-muted">
                    {checkInSummary(a, today.schoolStart, timezone)}
                  </p>
                )}
                {today.schoolDay && !a && (
                  <Button variant="stabilo" type="button" size="52" loading={busy} disabled={busy} className="w-full" onClick={() => void act('check-in')}>
                    <LogIn aria-hidden strokeWidth={1.75} className="size-5" /> Absen masuk
                  </Button>
                )}
                {a && (
                  <Button type="button" size="52" variant={a.checkedOutAt ? 'secondary' : 'stabilo'} loading={busy} disabled={busy} className="w-full" onClick={() => void act('check-out')}>
                    <LogOut aria-hidden strokeWidth={1.75} className="size-5" /> {a.checkedOutAt ? 'Perbarui jam pulang' : 'Absen pulang'}
                  </Button>
                )}
              </>
            )}
          </Card>

          <aside className="flex min-w-0 flex-col gap-4" aria-label="Izin dan cara kerja">
            <Card as="section" aria-labelledby="izin-saya" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 id="izin-saya" className="m-0 text-body-strong">
                  Izin saya yang berjalan
                </h2>
                <Link href="/izin-guru" className="text-small font-semibold text-papan">
                  Lihat semua
                </Link>
              </div>
              {!leaves ? (
                <LoadingState variant="rows" label="Memuat izin saya" />
              ) : mine.length === 0 ? (
                <EmptyState bare headingLevel="p" kind="empty" title="Tidak ada izin yang berjalan.">
                  Tidak bisa hadir? Ajukan lewat halaman Izin guru.
                </EmptyState>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {mine.map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center gap-2 rounded-ubin border border-hairline p-3 text-isi">
                      <Chip tone={LEAVE_STATUS[l.status].tone}>{LEAVE_STATUS[l.status].label}</Chip>
                      <span className="font-semibold">{TEACHER_LEAVE_KIND_LABELS[l.kind]}</span>
                      <span className="text-tinta-muted">
                        {l.startsOn === l.endsOn ? dayLabel(l.startsOn) : `${dayLabel(l.startsOn)} – ${dayLabel(l.endsOn)}`}
                        {leaveTiming(l, today.schoolDate) ? ` · ${leaveTiming(l, today.schoolDate)}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card as="section" aria-labelledby="cara" tone="muted" className="flex flex-col gap-2">
              <h2 id="cara" className="m-0 text-body-strong">
                Cara kerjanya
              </h2>
              <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
                <li>Jam dicatat dari server sekolah, bukan dari jam HP.</li>
                <li>Terlambat bila masuk setelah jam pelajaran pertama hari itu.</li>
                <li>Jam pulang boleh diperbarui; yang terakhir dipakai.</li>
                <li>Kepala sekolah dan wakasek melihat rekapnya di Kehadiran guru.</li>
              </ul>
            </Card>
          </aside>
        </div>
      )}
    </PageMain>
  );
}

export default function AbsenGuruPage() {
  const { hasRole } = useWorkspace();
  return (
    <IfCap
      name="teacher.attendance"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Absen guru belum diaktifkan." />
        </PageMain>
      }
    >
      {hasRole(...TEACHER_CHECKIN) ? (
        <AbsenGuru />
      ) : (
        <PageMain>
          <DataHeader title="Absen guru" />
          <EmptyState kind="noAccess" title="Peran Anda tidak mengisi absen guru.">
            Absen guru diisi oleh guru, wali kelas, wakasek, piket, guru BK, dan guru tahfidz.
          </EmptyState>
        </PageMain>
      )}
    </IfCap>
  );
}
