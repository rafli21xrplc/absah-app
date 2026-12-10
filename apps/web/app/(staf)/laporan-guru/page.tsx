'use client';

import { TeacherReport } from '@absah/contracts';
import { Banner, Button, DataHeader, DateInput, EmptyState, Field, IconButton, LoadingState, PageMain } from '@absah/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { IfCap } from '@/lib/capabilities';
import { monthFrom } from '@/lib/journal';
import { todayIn } from '@/lib/leave';
import { percent } from '@/lib/report';
import { dayLabel, leaveDays, leaveText, monthLabel, rateShare, shiftMonth, teacherDays, TEACHER_REPORT_READING } from '@/lib/teacher';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { Figures } from '../rekap/parts';
import { useReport } from '../rekap/period';
import { TeacherDays } from './detail';
import { TeacherTable } from './overview';

const number = (n: number) => n.toLocaleString('id-ID');

/** Laporan kehadiran guru (GRU-04): for the kepala sekolah, one month at a time, with one teacher's days on request (?guru=). */
function Laporan() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const thisMonth = todayIn(timezone).slice(0, 7);
  const [params, setParams] = useUrlState();
  const month = monthFrom(params.get('bulan'), thisMonth);
  const teacherId = params.get('guru');
  const allowed = hasRole(...TEACHER_REPORT_READING);

  // The month for everyone gives the figures and the neighbours; the teacher's own request adds the days.
  const all = useReport(allowed ? `/teacher-attendance/report?month=${month}` : null, TeacherReport);
  const single = useReport(allowed && teacherId ? `/teacher-attendance/report?month=${month}&teacherId=${teacherId}` : null, TeacherReport);
  const report = all.data;
  const one = teacherId ? single.data?.items[0] : undefined;
  const error = all.error ?? single.error;

  const index = teacherId && report ? report.items.findIndex((r) => r.teacher.id === teacherId) : -1;
  const hrefOf = (guru: string | null) => {
    const next = new URLSearchParams();
    if (month !== thisMonth) next.set('bulan', month);
    if (guru) next.set('guru', guru);
    const query = next.toString();
    return query ? `/laporan-guru?${query}` : '/laporan-guru';
  };
  const goMonth = (next: string) => setParams({ bulan: next === thisMonth ? null : next });
  const goTeacher = (offset: -1 | 1) => {
    const next = report?.items[index + offset];
    if (next) setParams({ guru: next.teacher.id });
  };

  const days = report ? teacherDays(report) : 0;
  const of = report && report.schoolDays === 0 ? 'belum ada hari sekolah' : `dari ${number(days)} hari-guru`;
  const subtitle = [monthLabel(month), report ? (report.schoolDays === 0 ? 'belum ada hari sekolah' : `${report.schoolDays} hari sekolah${report.through ? ` sampai ${dayLabel(report.through)}` : ''}`) : null].filter(Boolean).join(' · ');

  return (
    <IfCap name="teacher.attendance" fallback={<PageMain width="full"><EmptyState kind="empty" title="Laporan guru belum diaktifkan." /></PageMain>}>
      <PageMain width="full">
        {!allowed ? (
          <>
            <DataHeader title="Kehadiran guru" />
            <EmptyState kind="noAccess" title="Peran Anda tidak membuka laporan guru." />
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              {teacherId && (
                <Link className="self-start text-small font-semibold text-tinta-muted no-underline hover:text-papan" href={hrefOf(null)}>
                  ← Semua guru
                </Link>
              )}
              <DataHeader title={teacherId ? (one?.teacher.name ?? report?.items[index]?.teacher.name ?? 'Kehadiran guru') : 'Kehadiran guru'} subtitle={subtitle} />
            </div>

            <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Bulan" className="w-52">
                  <DateInput type="month" value={month} max={thisMonth} onChange={(e) => e.target.value && goMonth(monthFrom(e.target.value, thisMonth))} />
                </Field>
                <IconButton variant="secondary" className="lg:size-9" label="Bulan sebelumnya" onClick={() => goMonth(shiftMonth(month, -1))} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
                <IconButton variant="secondary" className="lg:size-9" label="Bulan berikutnya" disabled={month >= thisMonth} onClick={() => goMonth(shiftMonth(month, 1))} icon={<ChevronRight strokeWidth={1.75} className="size-4" />} />
                {month !== thisMonth && (
                  <Button variant="secondary" onClick={() => goMonth(thisMonth)}>
                    Bulan ini
                  </Button>
                )}
              </div>
              {report && index >= 0 && (
                <div className="flex items-center gap-2">
                  <IconButton variant="secondary" className="lg:size-9" label="Guru sebelumnya" disabled={index <= 0} onClick={() => goTeacher(-1)} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
                  <span className="text-small text-tinta-muted">
                    Guru {index + 1} dari {report.items.length}
                  </span>
                  <IconButton variant="secondary" className="lg:size-9" label="Guru berikutnya" disabled={index >= report.items.length - 1} onClick={() => goTeacher(1)} icon={<ChevronRight strokeWidth={1.75} className="size-4" />} />
                </div>
              )}
            </div>

            {error && <Banner kind="error">{error}</Banner>}
            {!report && !error && <LoadingState variant="table" />}

            {report && !teacherId && (
              <>
                {report.items.length === 0 ? (
                  <EmptyState kind="empty" title="Belum ada guru." />
                ) : (
                  <>
                    <Figures
                      label="Ringkasan kehadiran guru"
                      figures={[
                        { label: 'Kehadiran', value: percent(rateShare(report.totals.rate)), note: report.schoolDays === 0 ? of : `${number(report.totals.present)} hari absen ${of}`, tone: 'papan' },
                        { label: 'Terlambat', value: `${number(report.totals.late)}×`, note: `dari ${number(report.totals.present)} hari absen`, tone: 'telat' },
                        { label: 'Izin', value: number(report.totals.leave), note: `hari, ${of}`, tone: 'izin' },
                        { label: 'Tanpa catatan', value: number(report.totals.noRecord), note: `hari, ${of}`, tone: report.totals.noRecord > 0 ? 'alpa' : undefined },
                      ]}
                    />
                    <TeacherTable report={report} month={monthLabel(month)} hrefOf={hrefOf} />
                  </>
                )}
              </>
            )}

            {report && teacherId && !error && !one && <LoadingState variant="table" />}
            {report && one && (
              <>
                <Figures
                  label={`Ringkasan ${one.teacher.name}`}
                  figures={[
                    { label: 'Kehadiran', value: percent(rateShare(one.rate)), note: `${one.present} dari ${report.schoolDays} hari sekolah`, tone: 'papan' },
                    { label: 'Terlambat', value: `${one.late}×`, note: `dari ${one.present} hari absen`, tone: 'telat' },
                    { label: 'Izin', value: one.leave.sakit + one.leave.izin + one.leave.dinas, note: leaveDays(one.leave) === 0 ? `dari ${report.schoolDays} hari sekolah` : leaveText(one.leave), tone: 'izin' },
                    { label: 'Tanpa catatan', value: one.noRecord, note: `dari ${report.schoolDays} hari sekolah`, tone: one.noRecord > 0 ? 'alpa' : undefined },
                    { label: 'Mengganti', value: one.substitutionsTaken, note: 'sesi guru yang izin' },
                  ]}
                />
                <TeacherDays days={one.days ?? []} timezone={timezone} />
                <p className="m-0 text-small text-tinta-muted">“Tanpa catatan” berarti tidak absen dan tidak ada izin; sistem tidak menyebutnya alpa, jadi tanyakan dulu ke gurunya.</p>
              </>
            )}
          </>
        )}
      </PageMain>
    </IfCap>
  );
}

export default function LaporanGuruPage() {
  return (
    <Suspense>
      <Laporan />
    </Suspense>
  );
}
