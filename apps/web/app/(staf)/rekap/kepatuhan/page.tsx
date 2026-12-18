'use client';

import { SessionCompliance } from '@absah/contracts';
import { Avatar, Banner, DataHeader, EmptyState, Input, LoadingState, PageMain, SegmentedControl, Table, TableBody, TableHead, TableRow, Td } from '@absah/ui';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { COMPLIANCE_READERS, parseSort, percent, periodQuery, periodText, sortRows } from '@/lib/report';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { Count, Figures, Rate, SortTh, ToolbarSearch } from '../parts';
import { PeriodPicker, usePeriod, useReport } from '../period';

type Teacher = SessionCompliance['teachers'][number];

const number = (n: number) => n.toLocaleString('id-ID');
const NO_TEACHER = 'Tanpa guru (wali kelas belum diatur)';
const SORT_BY: Record<string, (t: Teacher) => string | number | null> = {
  guru: (t) => t.teacher?.name ?? null,
  sesi: (t) => t.sessions,
  terisi: (t) => t.filled,
  telat: (t) => t.filledLate,
  kosong: (t) => t.missed,
  persen: (t) => t.fillRate,
};

/** Session filling per teacher (RKP-04): who fills, who fills late, who misses. */
function Kepatuhan() {
  const { hasRole } = useWorkspace();
  const allowed = hasRole(...COMPLIANCE_READERS);
  const { period, semesters } = usePeriod();
  const { data, error } = useReport(period && allowed ? `/reports/session-compliance?from=${period.from}&to=${period.to}` : null, SessionCompliance);
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');

  const onlyMissed = params.get('tampil') === 'kosong';
  const sort = parseSort(params.get('urut'));
  const needle = query.trim().toLocaleLowerCase('id');
  // Without a chosen column the API's order stays: worst fill rate first.
  const rows = sortRows(
    data?.teachers.filter((t) => (!onlyMissed || t.missed > 0) && (!needle || (t.teacher?.name ?? NO_TEACHER).toLocaleLowerCase('id').includes(needle))) ?? [],
    sort,
    SORT_BY,
  );
  const head = (id: string, label: string, textual = false) => (
    <SortTh id={id} sort={sort} onSort={(urut) => setParams({ urut })} textual={textual}>
      {label}
    </SortTh>
  );

  return (
    <PageMain width="full">
      <div className="flex flex-col gap-2">
        <Link className="self-start text-small font-semibold text-tinta-muted no-underline hover:text-papan" href={`/rekap${period ? `?${periodQuery(period)}` : ''}`}>
          ← Rekap kehadiran
        </Link>
        <DataHeader title="Pengisian sesi" {...(period && allowed ? { subtitle: periodText(period) } : {})} />
      </div>
      {!allowed && (
        <p role="alert" className="m-0 text-body">
          Halaman ini untuk wakasek, kepala sekolah, dan admin.
        </p>
      )}
      {allowed && period && (
        <div className="flex flex-wrap items-end gap-3">
          <PeriodPicker period={period} semesters={semesters} />
        </div>
      )}
      {error && <Banner kind="error">{error}</Banner>}
      {allowed && !data && !error && <LoadingState variant="table" />}
      {data && (
        <>
          <Figures
            label="Ringkasan"
            figures={[
              { label: 'Terisi', value: percent(data.totals.fillRate), note: `${number(data.totals.filled)} dari ${number(data.totals.sessions - data.totals.open)} sesi yang sudah lewat`, tone: 'papan' },
              { label: 'Diisi setelah pengingat', value: number(data.totals.filledLate), note: `dari ${number(data.totals.filled)} sesi terisi`, tone: 'telat' },
              { label: 'Tidak diisi', value: number(data.totals.missed), note: 'terkunci tanpa diisi', tone: 'alpa' },
              { label: 'Belum diisi hari ini', value: number(data.totals.open), note: 'masih bisa diisi' },
            ]}
          />
          {data.teachers.length === 0 ? (
            <EmptyState kind="empty" title="Belum ada sesi pada periode ini." />
          ) : (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <ToolbarSearch>
                  <Input type="search" className="w-full" aria-label="Cari guru" placeholder="Cari guru" value={query} onChange={(e) => setQuery(e.target.value)} />
                </ToolbarSearch>
                <SegmentedControl
                  label="Tampilkan"
                  value={onlyMissed ? 'kosong' : 'semua'}
                  onChange={(v) => setParams({ tampil: v === 'kosong' ? v : null })}
                  options={[
                    { value: 'semua', label: 'Semua guru', count: data.teachers.length },
                    { value: 'kosong', label: 'Ada yang tidak diisi', count: data.teachers.filter((t) => t.missed > 0).length },
                  ]}
                />
              </div>
              {rows.length === 0 ? (
                <EmptyState kind="search" title="Tidak ada guru yang cocok." />
              ) : (
                <Table caption="Pengisian sesi per guru" className="min-w-220" sticky dense>
                  <TableHead>
                    <TableRow>
                      {head('guru', 'Guru', true)}
                      {head('sesi', 'Sesi')}
                      {head('terisi', 'Terisi')}
                      {head('telat', 'Telat isi')}
                      {head('kosong', 'Tidak diisi')}
                      {head('persen', 'Terisi %')}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((t) => (
                      <TableRow key={t.teacher?.id ?? 'none'}>
                        <Td>
                          {t.teacher ? (
                            <span className="flex items-center gap-3">
                              <Avatar name={t.teacher.name} seed={t.teacher.id} size={30} />
                              <span className="font-semibold">{t.teacher.name}</span>
                            </span>
                          ) : (
                            <span className="text-tinta-muted">{NO_TEACHER}</span>
                          )}
                        </Td>
                        <Td className="tabular-nums">{t.sessions}</Td>
                        <Td className="tabular-nums">{t.filled}</Td>
                        <Td>
                          <Count value={t.filledLate} />
                        </Td>
                        <Td>
                          <Count value={t.missed} tone="alpa" />
                        </Td>
                        <Td>
                          <Rate value={t.fillRate} />
                        </Td>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              <p className="m-0 text-small text-tinta-muted">Telat isi: diisi setelah pengingat &quot;belum diisi&quot; terkirim. Sesi yang belum lewat tidak dihitung.</p>
            </section>
          )}
        </>
      )}
    </PageMain>
  );
}

export default function KepatuhanPage() {
  return (
    <Suspense>
      <Kepatuhan />
    </Suspense>
  );
}
