'use client';

import { ClassRecapDetail, ClassRecapList } from '@absah/contracts';
import { Avatar, Banner, Chip, DataHeader, EmptyState, Input, LoadingState, PageMain, PROSE_WIDTH, SegmentedControl, Table, TableBody, TableHead, TableRow, Td, Th, buttonStyles, cx } from '@absah/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Suspense, use, useState } from 'react';
import { parseSort, percent, periodQuery, periodText, sortRows, type Period } from '@/lib/report';
import { useUrlState } from '@/lib/url-state';
import { ExportButtons, ExportHint } from '../export-buttons';
import { AttendanceSummary, Count, Rate, SortTh, ToolbarSearch } from '../parts';
import { PeriodPicker, usePeriod, useReport } from '../period';

type Student = ClassRecapDetail['items'][number];

const SORT_BY: Record<string, (s: Student) => string | number | null> = {
  nama: (s) => s.name,
  tepat: (s) => s.counts.H,
  telat: (s) => s.counts.T,
  sakit: (s) => s.counts.S,
  izin: (s) => s.counts.I,
  alpa: (s) => s.counts.A,
  hadir: (s) => s.presentRate,
};

const FILTERS = {
  semua: { label: 'Semua siswa', keep: () => true },
  alpa: { label: 'Pernah alpa', keep: (s: Student) => s.counts.A > 0 },
  izin: { label: 'Sakit atau izin', keep: (s: Student) => s.counts.S + s.counts.I > 0 },
  telat: { label: 'Pernah terlambat', keep: (s: Student) => s.counts.T > 0 },
} as const;
type Filter = keyof typeof FILTERS;

/** Previous and next rombel, in the order of the list, keeping the period. */
function Neighbours({ id, period }: { id: string; period: Period }) {
  const { data } = useReport(`/reports/attendance/classes?from=${period.from}&to=${period.to}`, ClassRecapList);
  const index = data?.items.findIndex((c) => c.id === id) ?? -1;
  if (!data || index < 0) return null;
  const step = (offset: -1 | 1) => {
    const next = data.items[index + offset];
    const Icon = offset < 0 ? ChevronLeft : ChevronRight;
    if (!next) return null;
    return (
      <Link
        className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')}
        href={`/rekap/${next.id}?${periodQuery(period)}`}
        aria-label={`${offset < 0 ? 'Rombel sebelumnya' : 'Rombel berikutnya'}: ${next.name}`}
      >
        {offset < 0 && <Icon aria-hidden strokeWidth={1.75} className="size-4" />}
        {next.name}
        {offset > 0 && <Icon aria-hidden strokeWidth={1.75} className="size-4" />}
      </Link>
    );
  };
  return (
    <>
      {step(-1)}
      {step(1)}
    </>
  );
}

/** Rekap per siswa of one rombel (RKP-01, RKP-02), with the semester files for e-Rapor. */
function RekapRombel({ id }: { id: string }) {
  const { period, semesters } = usePeriod();
  const { data, error } = useReport(period ? `/reports/attendance/classes/${id}?from=${period.from}&to=${period.to}` : null, ClassRecapDetail);
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');

  const filter: Filter = (Object.keys(FILTERS) as Filter[]).find((f) => f === params.get('tampil')) ?? 'semua';
  const sort = parseSort(params.get('urut'));
  const needle = query.trim().toLocaleLowerCase('id');
  const rows = sortRows(
    data?.items.filter((s) => FILTERS[filter].keep(s) && (!needle || `${s.name} ${s.nisn ?? ''}`.toLocaleLowerCase('id').includes(needle))) ?? [],
    sort,
    SORT_BY,
  );
  const head = (key: string, label: string, textual = false) => (
    <SortTh id={key} sort={sort} onSort={(urut) => setParams({ urut })} textual={textual}>
      {label}
    </SortTh>
  );
  const subtitle = [data ? `Wali kelas: ${data.class.homeroom?.name ?? 'belum ada'}` : null, data ? `${data.items.length} siswa` : null, period ? periodText(period) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <PageMain width="full">
      <div className="flex flex-col gap-2">
        <Link className="self-start text-small font-semibold text-tinta-muted no-underline hover:text-papan" href={`/rekap${period ? `?${periodQuery(period)}` : ''}`}>
          ← Rekap semua rombel
        </Link>
        <DataHeader title={`Rekap ${data?.class.name ?? 'rombel'}`} {...(subtitle ? { subtitle } : {})} actions={period ? <Neighbours id={id} period={period} /> : undefined} />
      </div>

      {period && (
        <div className="flex flex-wrap items-end gap-3">
          <PeriodPicker period={period} semesters={semesters} />
        </div>
      )}
      {error && <Banner kind="error">{error}</Banner>}
      {!data && !error && <LoadingState variant="table" />}

      {data && period && (
        <>
          <AttendanceSummary total={data.totals} />
          {period.semesterId ? <ExportButtons semesterId={period.semesterId} classId={id} /> : <ExportHint />}

          {data.items.length === 0 ? (
            <EmptyState kind="empty" title="Tidak ada siswa pada periode ini." />
          ) : (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <ToolbarSearch>
                  <Input type="search" className="w-full" aria-label="Cari nama atau NISN" placeholder="Cari nama atau NISN" value={query} onChange={(e) => setQuery(e.target.value)} />
                </ToolbarSearch>
                <SegmentedControl
                  label="Tampilkan"
                  value={filter}
                  onChange={(v) => setParams({ tampil: v === 'semua' ? null : v })}
                  options={(Object.keys(FILTERS) as Filter[]).map((f) => ({ value: f, label: FILTERS[f].label, count: data.items.filter(FILTERS[f].keep).length }))}
                />
              </div>
              {rows.length === 0 ? (
                <EmptyState kind="search" title="Tidak ada siswa yang cocok." />
              ) : (
                <Table caption="Rekap per siswa" className="min-w-220" sticky dense>
                  <TableHead>
                    <TableRow>
                      {head('nama', 'Nama', true)}
                      {head('tepat', 'Tepat waktu')}
                      {head('telat', 'Terlambat')}
                      {head('sakit', 'Sakit')}
                      {head('izin', 'Izin')}
                      {head('alpa', 'Alpa')}
                      {head('hadir', 'Kehadiran')}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((s) => (
                      <TableRow key={s.enrollmentId}>
                        <Td>
                          <span className="flex items-center gap-3">
                            <Avatar name={s.name} seed={s.studentId} size={30} />
                            <span className="flex flex-col">
                              <span className="font-semibold">{s.name}</span>
                              <span className="text-mini tabular-nums text-tinta-muted">{s.nisn ? `NISN ${s.nisn}` : 'NISN belum ada'}</span>
                            </span>
                            {!s.active && <Chip tone="telat">sudah pindah</Chip>}
                          </span>
                        </Td>
                        <Td>
                          <Count value={s.counts.H} />
                        </Td>
                        <Td>
                          <Count value={s.counts.T} />
                        </Td>
                        <Td>
                          <Count value={s.counts.S} />
                        </Td>
                        <Td>
                          <Count value={s.counts.I} />
                        </Td>
                        <Td>
                          <Count value={s.counts.A} tone="alpa" />
                        </Td>
                        <Td>
                          <Rate value={s.presentRate} />
                        </Td>
                      </TableRow>
                    ))}
                  </TableBody>
                  <tfoot className="bg-ubin">
                    <tr>
                      <Th scope="row">Jumlah rombel</Th>
                      {(['H', 'T', 'S', 'I', 'A'] as const).map((k) => (
                        <Td key={k} className="font-bold tabular-nums">
                          {data.totals.counts[k]}
                        </Td>
                      ))}
                      <Td className="font-bold tabular-nums">{percent(data.totals.presentRate)}</Td>
                    </tr>
                  </tfoot>
                </Table>
              )}
              <p className={cx('m-0 text-small text-tinta-muted', PROSE_WIDTH)}>Angka dalam hari sekolah. Kehadiran = hadir + terlambat dibagi semua hari tercatat.</p>
            </section>
          )}
        </>
      )}
    </PageMain>
  );
}

export default function RekapRombelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      <RekapRombel key={id} id={id} />
    </Suspense>
  );
}
