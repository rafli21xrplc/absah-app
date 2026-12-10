'use client';

import { ClassHabitWeek, ClassRecapList } from '@absah/contracts';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Chip,
  cx,
  DataHeader,
  EmptyState,
  Field,
  IconButton,
  Input,
  LoadingState,
  PageMain,
  SegmentedControl,
  Select,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from '@absah/ui';
import { CalendarCheck, ChevronLeft, ChevronRight, Sparkles, UserX } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useCapability } from '@/lib/capabilities';
import { addDays, HABIT_LABELS, HABIT_SHORT, HABIT_VIEWS, habitShares, habitViewCounts, HABITS, inHabitView, mondayOf, shortDay, type HabitView } from '@/lib/habits';
import { todayIn } from '@/lib/leave';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { ToolbarSearch } from '../rekap/parts';

const VIEW_LABELS: Record<HabitView, string> = { semua: 'Semua', belum: 'Belum mengisi', jarang: 'Jarang (1–3 hari)' };
const percent = (share: number | null) => (share === null ? '–' : `${Math.round(share * 100)}%`);

/**
 * Jurnal 7 KAIH, weekly summary per rombel (KEG-02): days filled and ticks per habit per student.
 * Rombel come from the rekap list, which the API already narrows to the wali kelas's own.
 */
function Kebiasaan() {
  const { me, schoolId } = useWorkspace();
  const mode = useCapability('habits.kaih');
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timezone);
  const thisWeek = mondayOf(today);
  const [params, setParams] = useUrlState();
  const wantedClass = params.get('rombel') ?? '';
  const asked = params.get('minggu');
  const weekStart = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && mondayOf(asked) <= thisWeek ? mondayOf(asked) : thisWeek;
  const view = (HABIT_VIEWS as string[]).includes(params.get('tampil') ?? '') ? (params.get('tampil') as HabitView) : 'semua';
  // Names stay out of the address.
  const [query, setQuery] = useState('');
  const [classes, setClasses] = useState<ClassRecapList['items'] | null>(null);
  const [week, setWeek] = useState<ClassHabitWeek | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId || !mode || mode === 'off') return;
    api(`/reports/attendance/classes?from=${today}&to=${today}`, ClassRecapList, { schoolId })
      .then((l) => setClasses(l.items))
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat rombel.'));
  }, [schoolId, mode, today]);

  const classId = classes?.some((c) => c.id === wantedClass) ? wantedClass : (classes?.[0]?.id ?? '');

  useEffect(() => {
    if (!schoolId || !classId) return;
    api(`/classes/${classId}/habits?weekStart=${weekStart}`, ClassHabitWeek, { schoolId })
      .then(setWeek)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat jurnal.'));
  }, [schoolId, classId, weekStart]);

  // The answer for another rombel or week is not shown while the new one loads.
  const shown = week && week.classId === classId && week.weekStart === weekStart ? week : null;
  const students = shown?.students ?? [];
  const counts = habitViewCounts(students);
  const shares = habitShares(students);
  const filledStudents = students.filter((s) => s.daysFilled > 0).length;
  const avgDays = students.length === 0 ? 0 : students.reduce((s, r) => s + r.daysFilled, 0) / students.length;
  const q = query.trim().toLowerCase();
  const rows = students.filter((s) => inHabitView(s, view) && (!q || s.name.toLowerCase().includes(q)));
  const goWeek = (date: string) => setParams({ minggu: date === thisWeek ? null : date });

  if (mode === 'off') {
    return (
      <PageMain>
        <EmptyState kind="empty" title="Sekolah belum memakai jurnal 7 kebiasaan." />
      </PageMain>
    );
  }

  return (
    <PageMain width="full">
      <DataHeader
        title="Jurnal 7 kebiasaan"
        subtitle={`Kebiasaan Anak Indonesia Hebat, ${mode === 'student' ? 'diisi siswa sendiri' : 'diisi orang tua'} setiap hari lewat portal. Rekap per pekan, Senin sampai Minggu.`}
      />
      {error && <Banner kind="error">{error}</Banner>}
      {classes?.length === 0 && (
        <EmptyState kind="noAccess" title="Tidak ada rombel yang bisa Anda lihat.">
          Wali kelas melihat rombelnya sendiri; pimpinan melihat semua rombel.
        </EmptyState>
      )}
      {!classes && !error && <LoadingState variant="table" label="Memuat rombel" />}
      {classes && classes.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Rombel" className="w-56">
            <Select value={classId} onChange={(e) => setParams({ rombel: e.target.value })}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-center gap-2">
            <IconButton variant="secondary" className="lg:size-9" label="Pekan sebelumnya" onClick={() => goWeek(addDays(weekStart, -7))} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
            <span className="min-w-44 text-center text-isi font-semibold tabular-nums" aria-live="polite">
              {shortDay(weekStart)} – {shortDay(addDays(weekStart, 6))}
            </span>
            <IconButton
              variant="secondary"
              className="lg:size-9"
              label="Pekan berikutnya"
              disabled={weekStart >= thisWeek}
              onClick={() => goWeek(addDays(weekStart, 7))}
              icon={<ChevronRight strokeWidth={1.75} className="size-4" />}
            />
            {weekStart !== thisWeek && (
              <Button variant="secondary" onClick={() => goWeek(thisWeek)}>
                Pekan ini
              </Button>
            )}
          </div>
        </div>
      )}
      {classId && !shown && !error && <LoadingState variant="table" label="Memuat jurnal pekan ini" />}
      {shown &&
        (students.length === 0 ? (
          <EmptyState kind="empty" title={`Belum ada siswa aktif di ${shown.className}.`} />
        ) : (
          <>
            <div role="group" aria-label="Ringkasan pekan" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <StatCard
                title="Sudah mengisi"
                tone="hadir"
                icon={CalendarCheck}
                value={filledStudents}
                unit={`dari ${students.length} siswa`}
                meter={filledStudents / students.length}
                note="Minimal satu hari pekan ini"
              />
              <StatCard
                title="Belum mengisi"
                tone={counts.belum > 0 ? 'telat' : 'netral'}
                icon={UserX}
                value={counts.belum}
                unit="siswa"
                note={counts.jarang > 0 ? `${counts.jarang} siswa baru 1–3 hari` : 'Tidak ada yang jarang mengisi'}
              />
              <StatCard
                title="Rata-rata"
                tone="papan"
                icon={Sparkles}
                value={avgDays.toLocaleString('id-ID', { maximumFractionDigits: 1 })}
                unit="dari 7 hari diisi"
                meter={avgDays / 7}
                className="col-span-2 sm:col-span-1"
              />
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-6 min-[1600px]:grid-cols-[minmax(0,1fr)_20rem] min-[1600px]:items-start">
              <section aria-labelledby="per-siswa" className="flex min-w-0 flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="per-siswa" className="m-0 text-body-strong">
                    Per siswa
                  </h2>
                  <div className="flex max-w-full min-w-0 flex-wrap items-center gap-3">
                    <ToolbarSearch>
                      <Input type="search" className="w-full" aria-label="Cari siswa" placeholder="Cari siswa" value={query} onChange={(e) => setQuery(e.target.value)} />
                    </ToolbarSearch>
                    <div className="max-w-full min-w-0">
                    <SegmentedControl
                      label="Tampilkan"
                      value={view}
                      onChange={(v) => setParams({ tampil: v === 'semua' ? null : v })}
                      options={HABIT_VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v], count: counts[v] }))}
                    />
                    </div>
                  </div>
                </div>
                {rows.length === 0 ? (
                  <EmptyState kind={q ? 'search' : 'done'} title={q ? 'Tidak ada siswa yang cocok.' : view === 'belum' ? 'Semua siswa sudah mengisi pekan ini.' : 'Tidak ada siswa yang jarang mengisi.'} />
                ) : (
                  <Table caption="Jurnal pekan ini" sticky dense className="min-w-180">
                    <TableHead>
                      <TableRow>
                        <Th>Siswa</Th>
                        <Th className="text-right">Hari diisi</Th>
                        {HABITS.map((h) => (
                          <Th key={h} className="text-right">
                            <span aria-hidden title={HABIT_LABELS[h]}>
                              {HABIT_SHORT[h]}
                            </span>
                            <span className="sr-only">{HABIT_LABELS[h]}</span>
                          </Th>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((s) => (
                        <TableRow key={s.studentId}>
                          <Th scope="row">
                            <span className="flex items-center gap-2">
                              <Avatar name={s.name} seed={s.studentId} size={30} />
                              <span className="font-semibold whitespace-nowrap">{s.name}</span>
                            </span>
                          </Th>
                          <Td className="text-right">
                            {s.daysFilled === 0 ? <Chip tone="stabilo">0/7</Chip> : <span className="font-semibold tabular-nums">{s.daysFilled}/7</span>}
                          </Td>
                          {HABITS.map((h) => (
                            <Td key={h} className={cx('text-right tabular-nums', s.counts[h] === 0 && 'text-tinta-muted')}>
                              {s.counts[h]}
                            </Td>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </section>

              <Card as="section" aria-labelledby="per-kebiasaan" className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <h2 id="per-kebiasaan" className="m-0 text-body-strong">
                    Per kebiasaan
                  </h2>
                  <p className="m-0 text-small text-tinta-muted">Dari hari yang sudah diisi; hari kosong tidak dihitung.</p>
                </div>
                <ol className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 p-0 sm:grid-cols-2 xl:grid-cols-4 min-[1600px]:grid-cols-1">
                  {shares.map(({ habit, ticks, share }) => (
                    <li key={habit} className="flex flex-col gap-1">
                      <span className="flex items-baseline justify-between gap-2 text-isi">
                        <span>{HABIT_LABELS[habit]}</span>
                        <span className="font-semibold tabular-nums">{percent(share)}</span>
                      </span>
                      <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-track">
                        {share !== null && <span className="block h-full rounded-full bg-papan" style={{ width: `${share * 100}%` }} />}
                      </span>
                      <span className="sr-only">{ticks} kali dicentang</span>
                    </li>
                  ))}
                </ol>
              </Card>
            </div>
          </>
        ))}
    </PageMain>
  );
}

export default function KebiasaanPage() {
  return (
    <Suspense>
      <Kebiasaan />
    </Suspense>
  );
}
