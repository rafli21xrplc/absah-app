'use client';

import type { TeacherReport } from '@absah/contracts';
import { Avatar, EmptyState, Input, SegmentedControl, Table, TableBody, TableHead, TableRow, Td } from '@absah/ui';
import Link from 'next/link';
import { useState } from 'react';
import { parseSort, sortRows } from '@/lib/report';
import { leaveDays, rateShare } from '@/lib/teacher';
import { useUrlState } from '@/lib/url-state';
import { Count, Rate, SortTh, ToolbarSearch } from '../rekap/parts';

type Row = TeacherReport['items'][number];

const SORT_BY: Record<string, (r: Row) => string | number | null> = {
  guru: (r) => r.teacher.name,
  hadir: (r) => r.rate,
  telat: (r) => r.late,
  izin: (r) => leaveDays(r.leave),
  tanpa: (r) => r.noRecord,
  ganti: (r) => r.substitutionsTaken,
};

const FILTERS = {
  semua: { label: 'Semua guru', keep: () => true },
  tanpa: { label: 'Ada tanpa catatan', keep: (r: Row) => r.noRecord > 0 },
  telat: { label: 'Pernah terlambat', keep: (r: Row) => r.late > 0 },
  izin: { label: 'Izin', keep: (r: Row) => leaveDays(r.leave) > 0 },
} as const;
type Filter = keyof typeof FILTERS;

/** Every teacher's month: one row each, the name opens that teacher's days. */
export function TeacherTable({ report, month, hrefOf }: { report: TeacherReport; month: string; hrefOf: (teacherId: string) => string }) {
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');
  const filter: Filter = (Object.keys(FILTERS) as Filter[]).find((f) => f === params.get('tampil')) ?? 'semua';
  const sort = parseSort(params.get('urut'));
  const needle = query.trim().toLocaleLowerCase('id');
  const rows = sortRows(
    report.items.filter((r) => FILTERS[filter].keep(r) && (!needle || r.teacher.name.toLocaleLowerCase('id').includes(needle))),
    sort,
    SORT_BY,
  );
  const head = (id: string, label: string, textual = false) => (
    <SortTh id={id} sort={sort} onSort={(urut) => setParams({ urut })} textual={textual}>
      {label}
    </SortTh>
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <ToolbarSearch>
          <Input type="search" className="w-full" aria-label="Cari guru" placeholder="Cari guru" value={query} onChange={(e) => setQuery(e.target.value)} />
        </ToolbarSearch>
        <SegmentedControl
          label="Tampilkan"
          value={filter}
          onChange={(v) => setParams({ tampil: v === 'semua' ? null : v })}
          options={(Object.keys(FILTERS) as Filter[]).map((f) => ({ value: f, label: FILTERS[f].label, count: report.items.filter(FILTERS[f].keep).length }))}
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState kind="search" title="Tidak ada guru yang cocok." />
      ) : (
        <Table caption={`Kehadiran guru ${month}`} className="min-w-180" sticky dense>
          <TableHead>
            <TableRow>
              {head('guru', 'Guru', true)}
              {head('hadir', 'Kehadiran')}
              {head('telat', 'Terlambat')}
              {head('izin', 'Izin')}
              {head('tanpa', 'Tanpa catatan')}
              {head('ganti', 'Mengganti')}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.teacher.id}>
                <Td>
                  <Link className="flex items-center gap-3 text-tinta no-underline hover:underline" href={hrefOf(r.teacher.id)}>
                    <span className="hidden sm:inline-flex">
                      <Avatar name={r.teacher.name} seed={r.teacher.id} size={30} />
                    </span>
                    <span className="w-32 font-semibold sm:w-auto">{r.teacher.name}</span>
                  </Link>
                </Td>
                <Td>
                  <span className="flex items-center gap-3">
                    <Rate value={rateShare(r.rate)} />
                    <span className="whitespace-nowrap text-mini tabular-nums text-tinta-muted">
                      {r.present} dari {report.schoolDays} hari
                    </span>
                  </span>
                </Td>
                <Td>
                  <Count value={r.late} />
                </Td>
                <Td>
                  <span title={`Sakit ${r.leave.sakit}, izin ${r.leave.izin}, dinas ${r.leave.dinas}`}>
                    <Count value={leaveDays(r.leave)} />
                    <span className="sr-only"> hari (sakit {r.leave.sakit}, izin {r.leave.izin}, dinas {r.leave.dinas})</span>
                  </span>
                </Td>
                <Td>
                  <Count value={r.noRecord} tone={r.noRecord > 0 ? 'alpa' : undefined} />
                </Td>
                <Td>
                  <Count value={r.substitutionsTaken} />
                </Td>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <p className="m-0 text-small text-tinta-muted">
        Kehadiran = hari absen (termasuk terlambat) dibagi hari sekolah. “Tanpa catatan” berarti tidak absen dan tidak ada izin; sistem tidak menyebutnya alpa, jadi tanyakan dulu ke gurunya.
      </p>
    </section>
  );
}
