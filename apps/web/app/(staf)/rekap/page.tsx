'use client';

import { ClassRecapList, type ClassStream } from '@absah/contracts';
import { Avatar, Button, Chip, EmptyState, ErrorState, Field, Input, KpiStrip, KpiStripSkeleton, ListBody, ListHeader, ListMain, ListSection, ListToolbar, LoadingState, PROSE_WIDTH, SegmentedControl, Select, messages, Table, TableBody, TableHead, TableRow, Td, buttonStyles, cx } from '@absah/ui';
import { ClipboardCheck } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { COMPLIANCE_READERS, parseSort, periodQuery, periodText, RECAP_MANAGERS, sortRows, STREAM_LABELS, streamsOf, sumRecap } from '@/lib/report';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { NoAccessState, OfflineNotice } from '../load-failure';
import { ExportButtons, ExportHint } from './export-buttons';
import { CompositionBar, Count, Rate, SortTh, summaryFigures } from './parts';
import { PeriodPicker, usePeriod, useReport } from './period';

type Row = ClassRecapList['items'][number];

const SORT_BY: Record<string, (c: Row) => string | number | null> = {
  rombel: (c) => c.name,
  wali: (c) => c.homeroom?.name ?? null,
  siswa: (c) => c.students,
  hadir: (c) => c.presentRate,
  sakit: (c) => c.counts.S,
  izin: (c) => c.counts.I,
  alpa: (c) => c.counts.A,
  telat: (c) => c.counts.T,
};

/** The four counts on a phone card, in the table's order. */
const phoneCounts = (c: Row): { label: string; value: number; tone?: 'alpa' }[] => [
  { label: 'Sakit', value: c.counts.S },
  { label: 'Izin', value: c.counts.I },
  { label: 'Alpa', value: c.counts.A, tone: 'alpa' },
  { label: 'Telat', value: c.counts.T },
];

/** Rekap per rombel (RKP-01): every rombel for pimpinan, their own for a wali kelas. */
function RekapList() {
  const { hasRole } = useWorkspace();
  const { period, semesters } = usePeriod();
  const { data, error, failure, retry } = useReport(period ? `/reports/attendance/classes?from=${period.from}&to=${period.to}` : null, ClassRecapList);
  // Jurusan, tingkat and sorting live in the address; the search stays on this screen (it may hold a name).
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');

  const streams = data ? streamsOf(data.items) : [];
  // Jurusan (AKD-11): filtered here; the export asks the API for the same jurusan.
  const stream: ClassStream | '' = streams.find((s) => s === params.get('jurusan')) ?? '';
  const grades = [...new Set(data?.items.map((c) => c.grade) ?? [])].sort((a, b) => a - b);
  const grade = grades.find((g) => String(g) === params.get('tingkat'));
  const needle = query.trim().toLocaleLowerCase('id');
  const inScope = data?.items.filter((c) => (!stream || c.stream === stream) && (grade === undefined || c.grade === grade)) ?? [];
  // The first order is by rombel name (X, XI, XII; 1, 2, 10): the page says so in the heading's arrow, and a click changes it.
  const sort = parseSort(params.get('urut')) ?? { key: 'rombel', desc: false };
  const rows = sortRows(
    inScope.filter((c) => !needle || `${c.name} ${c.homeroom?.name ?? ''}`.toLocaleLowerCase('id').includes(needle)),
    sort,
    SORT_BY,
  );
  const onSort = (urut: string | null) => setParams({ urut });
  const head = (id: string, label: string, textual = false) => (
    <SortTh id={id} sort={sort} onSort={onSort} textual={textual}>
      {label}
    </SortTh>
  );

  const total = sumRecap(inScope);
  const figures = summaryFigures(total);
  const exports = period && hasRole(...RECAP_MANAGERS);

  // The API refuses this role (a guru without a rombel): say so and point to a page that opens, with no "Coba lagi".
  if (failure === 'noAccess') {
    return (
      <ListMain>
        <ListHeader title="Rekap kehadiran" />
        <ListBody>
          <NoAccessState title={messages.loadFailure.noAccessRecap} secondary={{ href: '/hari-ini', label: messages.loadFailure.toToday }} />
        </ListBody>
      </ListMain>
    );
  }

  return (
    <ListMain>
      <OfflineNotice failed={failure === 'offline'} hasData={data !== null} onRetry={retry} />
      <ListHeader
        title="Rekap kehadiran"
        {...(period
          ? {
              meta: (
                <>
                  <span>{periodText(period)}</span>
                  <PeriodPicker inline period={period} semesters={semesters} />
                </>
              ),
            }
          : {})}
        actions={
          hasRole(...COMPLIANCE_READERS) ? (
            <Link className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')} href={`/rekap/kepatuhan${period ? `?${periodQuery(period)}` : ''}`}>
              <ClipboardCheck aria-hidden strokeWidth={1.75} className="size-4" />
              Lihat pengisian sesi oleh guru
            </Link>
          ) : null
        }
      />

      {error && failure === 'error' && (
        <ListBody>
          <ErrorState title="Rekap belum bisa dimuat" onRetry={retry}>
            {error} Data Anda aman. Coba lagi sebentar lagi.
          </ErrorState>
        </ListBody>
      )}
      {!data && !error && (
        <>
          <KpiStripSkeleton count={5} />
          <ListBody>
            <LoadingState variant="table" />
          </ListBody>
        </>
      )}

      {data && period && (
        <>
          {/* The squares are the legend of the bar, so both are left out together when no day is recorded. */}
          <KpiStrip
            label="Ringkasan kehadiran"
            items={figures.map((f) => ({ key: f.label, label: f.label, value: f.value, note: f.note, ...(total.days > 0 ? { swatch: f.segment } : {}) }))}
            {...(total.days > 0 ? { bar: <CompositionBar counts={total.counts} /> } : {})}
          />
          <ListSection title="Rekap per rombel" landmark={false}>
            {grades.length > 1 && (
              <SegmentedControl
                variant="underline"
                label="Tingkat"
                value={grade === undefined ? '' : String(grade)}
                onChange={(v) => setParams({ tingkat: v || null })}
                options={[{ value: '', label: 'Semua' }, ...grades.map((g) => ({ value: String(g), label: `Kelas ${g}` }))]}
              />
            )}
            {(data.items.length > 0 || exports) && (
              <ListToolbar>
                {data.items.length > 0 && (
                  <Input type="search" className="box-border w-full sm:!w-56 2xl:!w-72" aria-label="Cari rombel atau wali kelas" placeholder="Cari rombel atau wali kelas" value={query} onChange={(e) => setQuery(e.target.value)} />
                )}
                {streams.length > 0 && (
                  <Field label="Jurusan" className="w-64 max-w-full !flex-row items-center !gap-2">
                    <Select value={stream} onChange={(e) => setParams({ jurusan: e.target.value || null })}>
                      <option value="">Semua jurusan</option>
                      {streams.map((s) => (
                        <option key={s} value={s}>
                          {STREAM_LABELS[s]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
                {data.items.length > 0 && (
                  <span className="text-small tabular-nums text-tinta-muted">
                    {rows.length} dari {data.items.length} rombel
                  </span>
                )}
                {exports &&
                  (period.semesterId ? (
                    <ExportButtons
                      bar
                      crowded={streams.length > 0}
                      semesterId={period.semesterId}
                      stream={stream || undefined}
                      {...(grade === undefined ? {} : { note: 'Pilihan tingkat tidak ikut: berkas tetap berisi semua tingkat.' })}
                    />
                  ) : (
                    <ExportHint bar />
                  ))}
              </ListToolbar>
            )}

            {data.items.length === 0 ? (
              <EmptyState bare kind="empty" title="Belum ada rombel pada tahun ajaran aktif." />
            ) : (
              <>
                {rows.length === 0 ? (
                  <EmptyState
                    bare
                    kind="search"
                    title="Tidak ada rombel yang cocok."
                    action={
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setQuery('');
                          setParams({ jurusan: null, tingkat: null });
                        }}
                      >
                        Hapus pencarian dan filter
                      </Button>
                    }
                  />
                ) : (
                  <>
              <div className="hidden lg:block">
                <Table flat caption="Rekap per rombel" className="min-w-160">
                  <TableHead>
                    <TableRow>
                      {head('rombel', 'Rombel', true)}
                      {head('wali', 'Wali kelas', true)}
                      {head('siswa', 'Siswa')}
                      {head('hadir', 'Kehadiran')}
                      {head('sakit', 'Sakit')}
                      {head('izin', 'Izin')}
                      {head('alpa', 'Alpa')}
                      {head('telat', 'Terlambat')}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((c) => (
                      <TableRow key={c.id}>
                        <Td className="whitespace-nowrap">
                          <Link className="no-underline hover:underline" href={`/rekap/${c.id}?${periodQuery(period)}`}>
                            <Chip square tone="papan">
                              {c.name}
                            </Chip>
                          </Link>
                          {c.stream && !stream && <span className="ml-2 text-mini text-tinta-muted">{STREAM_LABELS[c.stream]}</span>}
                        </Td>
                        <Td className="max-w-0 w-1/4">
                          {c.homeroom ? (
                            <span className="flex min-w-0 items-center gap-2">
                              <Avatar name={c.homeroom.name} seed={c.homeroom.id} size={24} />
                              <span className="truncate" title={c.homeroom.name}>
                                {c.homeroom.name}
                              </span>
                            </span>
                          ) : (
                            <span className="text-tinta-muted">Belum ada</span>
                          )}
                        </Td>
                        <Td className="tabular-nums">{c.students}</Td>
                        <Td title={c.days === 0 ? 'Belum ada hari tercatat' : `${(c.counts.H + c.counts.T).toLocaleString('id-ID')} dari ${c.days.toLocaleString('id-ID')} hari-siswa`}>
                          <Rate value={c.presentRate} inline />
                        </Td>
                        <Td>
                          <Count value={c.counts.S} />
                        </Td>
                        <Td>
                          <Count value={c.counts.I} />
                        </Td>
                        <Td>
                          <Count value={c.counts.A} tone="alpa" />
                        </Td>
                        <Td>
                          <Count value={c.counts.T} />
                        </Td>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {/* Phone: one row per rombel between lines, the numbers in a row of four, so nothing is cut off at the right edge (B6). */}
              <ul aria-label="Rekap per rombel" className="m-0 flex list-none flex-col p-0 lg:hidden">
                {rows.map((c) => (
                  <li key={c.id} className="flex flex-col gap-2 border-b border-hairline px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <Link className="no-underline" href={`/rekap/${c.id}?${periodQuery(period)}`} aria-label={`Rekap ${c.name}`}>
                        <Chip square tone="papan">
                          {c.name}
                        </Chip>
                      </Link>
                      <Rate value={c.presentRate} inline />
                    </div>
                    <p className="m-0 flex min-w-0 items-center gap-2 text-small text-tinta-muted">
                      {c.homeroom ? (
                        <>
                          <Avatar name={c.homeroom.name} seed={c.homeroom.id} size={24} />
                          <span className="truncate">{c.homeroom.name}</span>
                        </>
                      ) : (
                        'Belum ada wali kelas'
                      )}
                      <span className="shrink-0">· {c.students} siswa</span>
                    </p>
                    <dl className="m-0 grid grid-cols-4 gap-2 text-center text-small">
                      {phoneCounts(c).map((n) => (
                        <div key={n.label} className="flex flex-col rounded-ubin bg-ubin py-1">
                          <dt className="text-mini text-tinta-muted">{n.label}</dt>
                          <dd className="m-0 font-semibold">
                            <Count value={n.value} {...(n.tone ? { tone: n.tone } : {})} />
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ul>
                  </>
                )}
                <ListBody>
                  <p className={cx('m-0 text-small text-tinta-muted', PROSE_WIDTH)}>Angka dalam hari sekolah. Kehadiran = hadir + terlambat dibagi semua hari tercatat. Ketuk nama rombel untuk rincian per siswa.</p>
                </ListBody>
              </>
            )}
          </ListSection>
        </>
      )}
    </ListMain>
  );
}

export default function RekapPage() {
  return (
    <Suspense>
      <RekapList />
    </Suspense>
  );
}
