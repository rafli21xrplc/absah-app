'use client';

import { ClassRecapList, type ClassStream } from '@absah/contracts';
import { Banner, Chip, DataHeader, EmptyState, Field, Input, LoadingState, PageMain, SegmentedControl, Select, Table, TableBody, TableHead, TableRow, Td, buttonStyles, cx } from '@absah/ui';
import { ClipboardCheck } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { COMPLIANCE_READERS, parseSort, periodQuery, periodText, RECAP_MANAGERS, sortRows, STREAM_LABELS, streamsOf, sumRecap } from '@/lib/report';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { ExportButtons, ExportHint } from './export-buttons';
import { AttendanceSummary, Count, Rate, SortTh, ToolbarSearch } from './parts';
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

/** Rekap per rombel (RKP-01): every rombel for pimpinan, their own for a wali kelas. */
function RekapList() {
  const { hasRole } = useWorkspace();
  const { period, semesters } = usePeriod();
  const { data, error } = useReport(period ? `/reports/attendance/classes?from=${period.from}&to=${period.to}` : null, ClassRecapList);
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
  const sort = parseSort(params.get('urut'));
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

  return (
    <PageMain width="full">
      <DataHeader
        title="Rekap kehadiran"
        {...(period ? { subtitle: periodText(period) } : {})}
        actions={
          hasRole(...COMPLIANCE_READERS) ? (
            <Link className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')} href={`/rekap/kepatuhan${period ? `?${periodQuery(period)}` : ''}`}>
              <ClipboardCheck aria-hidden strokeWidth={1.75} className="size-4" />
              Lihat pengisian sesi oleh guru
            </Link>
          ) : undefined
        }
      />

      {period && (
        <div className="flex flex-wrap items-end gap-3">
          <PeriodPicker period={period} semesters={semesters} />
          {streams.length > 0 && (
            <Field label="Jurusan" className="w-48">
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
          {grades.length > 1 && (
            <SegmentedControl
              label="Tingkat"
              value={grade === undefined ? '' : String(grade)}
              onChange={(v) => setParams({ tingkat: v || null })}
              options={[{ value: '', label: 'Semua' }, ...grades.map((g) => ({ value: String(g), label: `Kelas ${g}` }))]}
            />
          )}
        </div>
      )}

      {error && <Banner kind="error">{error}</Banner>}
      {!data && !error && <LoadingState variant="table" />}

      {data && period && (
        <>
          <AttendanceSummary total={sumRecap(inScope)} />
          {hasRole(...RECAP_MANAGERS) && (period.semesterId ? <ExportButtons
                semesterId={period.semesterId}
                stream={stream || undefined}
                {...(grade === undefined ? {} : { note: 'Pilihan tingkat tidak ikut: berkas tetap berisi semua tingkat.' })}
              /> : <ExportHint />)}

          {data.items.length === 0 ? (
            <EmptyState kind="empty" title="Belum ada rombel pada tahun ajaran aktif." />
          ) : (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ToolbarSearch>
                  <Input type="search" className="w-full" aria-label="Cari rombel atau wali kelas" placeholder="Cari rombel atau wali kelas" value={query} onChange={(e) => setQuery(e.target.value)} />
                </ToolbarSearch>
                <span className="text-small text-tinta-muted">
                  {rows.length} dari {data.items.length} rombel
                </span>
              </div>
              {rows.length === 0 ? (
                <EmptyState kind="search" title="Tidak ada rombel yang cocok." />
              ) : (
                <Table caption="Rekap per rombel" className="min-w-220" sticky dense>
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
                        <Td>{c.homeroom?.name ?? <span className="text-tinta-muted">Belum ada</span>}</Td>
                        <Td className="tabular-nums">{c.students}</Td>
                        <Td>
                          <Rate value={c.presentRate} />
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
              )}
              <p className="m-0 text-small text-tinta-muted">Angka dalam hari sekolah. Kehadiran = hadir + terlambat dibagi semua hari tercatat. Ketuk nama rombel untuk rincian per siswa.</p>
            </section>
          )}
        </>
      )}
    </PageMain>
  );
}

export default function RekapPage() {
  return (
    <Suspense>
      <RekapList />
    </Suspense>
  );
}
