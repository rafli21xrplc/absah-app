'use client';

import { ClassRecapList, ClassStudentHours } from '@absah/contracts';
import { Avatar, Banner, Button, Chip, DataHeader, DateInput, EmptyState, Field, IconButton, Input, LoadingState, PageMain, SegmentedControl, Select, Table, TableBody, TableHead, TableRow, Td, Th, cx } from '@absah/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { todayIn } from '@/lib/leave';
import { dateFrom, dayFlags, lessonLabel, lessonNote, lessonSummary, longDate, shiftDate, type DayFlags } from '@/lib/student-hours';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { Figures, ToolbarSearch } from '../rekap/parts';
import { Mark } from '../status-mark';
import { useReport } from '../rekap/period';

type Lesson = ClassStudentHours['sessions'][number];

/** Mirror absah-api: these roles open any lesson; everyone else only the ones they teach. */
const LESSON_VIEWERS = ['admin', 'operator', 'kepsek', 'wakasek', 'piket'] as const;

const FILTERS = {
  semua: { label: 'Semua siswa', keep: () => true },
  sebagian: { label: 'Alpa sebagian jam', keep: (f: DayFlags) => f.partlyAlpa },
  alpa: { label: 'Pernah alpa', keep: (f: DayFlags) => f.alpa },
  izin: { label: 'Sakit atau izin', keep: (f: DayFlags) => f.leave },
  telat: { label: 'Terlambat', keep: (f: DayFlags) => f.late },
} as const;
type Filter = keyof typeof FILTERS;

function LessonHead({ lesson, students, open }: { lesson: Lesson; students: ClassStudentHours['students']; open: boolean }) {
  const summary = lessonSummary(students, lesson.id);
  const note = lessonNote(summary, lesson.status);
  const label = lessonLabel(lesson);
  const time = lesson.period ? `${lesson.period.startsAt}–${lesson.period.endsAt}` : null;
  const title = lesson.period ? `Jam ${lesson.period.number}` : 'Harian';
  const bad = summary.counts.A > 0;
  return (
    <Th aria-label={[label, time, lesson.teacher?.name, note].filter(Boolean).join(', ')} className="!px-1.5 align-top">
      <span className="flex w-19 flex-col gap-0.5 whitespace-normal" title={[label, lesson.teacher?.name].filter(Boolean).join(' — ')}>
        {open ? (
          <Link className="self-start text-body-strong text-papan underline underline-offset-2" href={`/sesi/${lesson.id}`} aria-label={`Buka sesi ${label}`}>
            {title}
          </Link>
        ) : (
          <span className="text-body-strong text-tinta">{title}</span>
        )}
        {time && <span className="text-mini font-normal tabular-nums">{time}</span>}
        <span className="line-clamp-2 min-h-8 text-mini text-tinta">{lesson.subject?.name ?? 'Presensi harian'}</span>
        {lesson.owner.type === 'group' && <span className="truncate text-mini font-normal">{lesson.owner.name}</span>}
        <span className={cx('text-mini', bad ? 'font-bold text-alpa' : 'font-normal')}>{note}</span>
      </span>
    </Th>
  );
}

/**
 * Jam siswa (AKD-10): each student's whole day, the rombel's lessons and the learning groups they
 * joined in other rooms, for the wali kelas. Rombel come from the rekap list, narrowed by the API.
 */
function JamSiswa() {
  const { me, schoolId, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timezone);
  // Rombel, date and filter live in the address; the search stays on this screen (it holds a name).
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');
  const date = dateFrom(params.get('tanggal'), today);

  const list = useReport(`/reports/attendance/classes?from=${today}&to=${today}`, ClassRecapList);
  const classes = list.data?.items ?? null;
  // The rombel in the address, else the one this person is wali of, else the first.
  const current = classes?.find((c) => c.id === params.get('rombel')) ?? classes?.find((c) => c.homeroom?.id === me.user.id) ?? classes?.[0];
  const index = current && classes ? classes.indexOf(current) : -1;
  const day = useReport(current ? `/classes/${current.id}/student-hours?date=${date}` : null, ClassStudentHours);
  const hours = day.data;
  const error = list.error ?? day.error;

  const goClass = (offset: -1 | 1) => setParams({ rombel: classes?.[index + offset]?.id ?? null });
  const goDate = (next: string) => setParams({ tanggal: next === today ? null : next });

  const flags = new Map(hours?.students.map((s) => [s.enrollmentId, dayFlags(s)]) ?? []);
  const matching = (filter: Filter) => hours?.students.filter((s) => FILTERS[filter].keep(flags.get(s.enrollmentId) as DayFlags)) ?? [];
  const filter: Filter = (Object.keys(FILTERS) as Filter[]).find((f) => f === params.get('tampil')) ?? 'semua';
  const needle = query.trim().toLocaleLowerCase('id');
  const rows = matching(filter).filter((s) => !needle || s.name.toLocaleLowerCase('id').includes(needle));

  const filled = hours?.sessions.filter((s) => lessonSummary(hours.students, s.id).recorded > 0).length ?? 0;
  const total = hours?.students.length ?? 0;
  const of = `dari ${total} siswa`;
  const count = (keep: (f: DayFlags) => boolean) => [...flags.values()].filter(keep).length;
  const subtitle = [current?.name, longDate(date), hours && hours.sessions.length > 0 ? `${filled} dari ${hours.sessions.length} jam sudah diisi` : null].filter(Boolean).join(' · ');

  return (
    <PageMain width="full">
      <DataHeader title="Jam siswa" subtitle={subtitle} />

      {classes && classes.length > 0 && current && (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <div className="flex items-end gap-2">
            <Field label="Rombel" className="w-48">
              <Select value={current.id} onChange={(e) => setParams({ rombel: e.target.value })}>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            {classes.length > 1 && (
              <>
                <IconButton variant="secondary" className="lg:size-9" label="Kelas sebelumnya" disabled={index <= 0} onClick={() => goClass(-1)} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
                <IconButton variant="secondary" className="lg:size-9" label="Kelas berikutnya" disabled={index >= classes.length - 1} onClick={() => goClass(1)} icon={<ChevronRight strokeWidth={1.75} className="size-4" />} />
              </>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Tanggal" className="w-52">
              <DateInput type="date" value={date} max={today} onChange={(e) => e.target.value && goDate(dateFrom(e.target.value, today))} />
            </Field>
            <IconButton variant="secondary" className="lg:size-9" label="Hari sebelumnya" onClick={() => goDate(shiftDate(date, -1))} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
            <IconButton variant="secondary" className="lg:size-9" label="Hari berikutnya" disabled={date >= today} onClick={() => goDate(shiftDate(date, 1))} icon={<ChevronRight strokeWidth={1.75} className="size-4" />} />
            {date !== today && (
              <Button variant="secondary" onClick={() => goDate(today)}>
                Hari ini
              </Button>
            )}
          </div>
        </div>
      )}

      {error && <Banner kind="error">{error}</Banner>}
      {!error && (!list.data || (current && !hours)) && <LoadingState variant="table" />}
      {classes?.length === 0 && <EmptyState kind="empty" title="Tidak ada rombel yang bisa Anda lihat." />}

      {hours && hours.sessions.length === 0 && (
        <EmptyState
          kind="offDay"
          title="Tidak ada pelajaran pada tanggal ini."
          action={
            <Button variant="secondary" onClick={() => goDate(shiftDate(date, -1))}>
              Lihat hari sebelumnya
            </Button>
          }
        />
      )}

      {hours && hours.sessions.length > 0 && (
        <>
          {/* On a phone the filter below already carries these counts, and the grid should be in view. */}
          {filled > 0 && (
            <div className="hidden md:block">
              <Figures
                label="Ringkasan hari ini"
                figures={[
                  { label: 'Hadir di semua jam', value: count((f) => f.present), note: of, tone: 'papan' },
                  { label: 'Alpa sebagian jam', value: count((f) => f.partlyAlpa), note: `${of}, hadir di jam lain`, tone: 'alpa' },
                  { label: 'Alpa di semua jam', value: count((f) => f.fullyAlpa), note: of, tone: 'alpa' },
                  { label: 'Sakit atau izin', value: count((f) => f.leave), note: of, tone: 'sakit' },
                  { label: 'Terlambat', value: count((f) => f.late), note: of, tone: 'telat' },
                ]}
              />
            </div>
          )}
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <ToolbarSearch>
                <Input type="search" className="w-full" aria-label="Cari siswa" placeholder="Cari siswa" value={query} onChange={(e) => setQuery(e.target.value)} />
              </ToolbarSearch>
              <SegmentedControl
                label="Tampilkan"
                value={filter}
                onChange={(v) => setParams({ tampil: v === 'semua' ? null : v })}
                options={(Object.keys(FILTERS) as Filter[]).map((f) => ({ value: f, label: FILTERS[f].label, count: matching(f).length }))}
              />
            </div>
            {rows.length === 0 ? (
              <EmptyState kind="search" title="Tidak ada siswa yang cocok." />
            ) : (
              <Table caption={`Jam siswa ${hours.className}`} sticky dense>
                <TableHead>
                  <TableRow>
                    <Th className="align-top">Siswa</Th>
                    <Th className="!px-2 align-top">Status hari</Th>
                    {hours.sessions.map((s) => (
                      <LessonHead key={s.id} lesson={s} students={hours.students} open={hasRole(...LESSON_VIEWERS) || s.teacher?.id === me.user.id} />
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((st) => (
                    <TableRow key={st.enrollmentId}>
                      <Td>
                        <span className="flex w-28 items-center gap-2 sm:w-44">
                          <span className="hidden sm:inline-flex">
                            <Avatar name={st.name} seed={st.studentId} size={30} />
                          </span>
                          <span className="flex min-w-0 flex-col items-start gap-0.5">
                            <span className="break-words text-small font-semibold">{st.name}</span>
                            {flags.get(st.enrollmentId)?.partlyAlpa && <Chip tone="alpa">alpa sebagian</Chip>}
                          </span>
                        </span>
                      </Td>
                      <Td className="!px-2">{st.daily ? <Mark status={st.daily} spelled /> : <span className="whitespace-nowrap text-small text-tinta-muted">Belum ada</span>}</Td>
                      {hours.sessions.map((s) => {
                        const mine = st.sessions.find((x) => x.sessionId === s.id);
                        return (
                          <Td key={s.id} className="!px-1.5">
                            {mine ? (
                              <Mark status={mine.status} />
                            ) : (
                              <span className="text-tinta-muted" title="Bukan pelajarannya">
                                <span aria-hidden>—</span>
                                <span className="sr-only">Bukan pelajarannya</span>
                              </span>
                            )}
                          </Td>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            <p className="m-0 text-small text-tinta-muted">
              H hadir · T terlambat · I izin · S sakit · A alpa · ? belum diisi · — bukan pelajarannya. Pelajaran kelompok belajar dihitung di rekap rombel siswa sendiri.
            </p>
          </section>
        </>
      )}
    </PageMain>
  );
}

export default function JamSiswaPage() {
  return (
    <Suspense>
      <JamSiswa />
    </Suspense>
  );
}
