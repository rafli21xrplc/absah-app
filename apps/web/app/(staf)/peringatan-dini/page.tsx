'use client';

import { EarlyWarningList, type EarlyWarning, type EarlyWarningKind } from '@absah/contracts';
import { Avatar, Banner, Chip, DataHeader, EmptyState, Input, LoadingState, PageMain, SegmentedControl, Table, TableBody, TableHead, TableRow, Td, type ChipTone } from '@absah/ui';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { IfCap } from '@/lib/capabilities';
import { daysCount, EARLY_WARNING_HINTS, kindCounts, rangeFrom, spanLabel, studentsOf, WARNING_RANGES } from '@/lib/early-warning';
import { shortDate } from '@/lib/journal';
import { EARLY_WARNING_LABELS, POINT_PROFILE_READERS } from '@/lib/ksw';
import { parseSort, sortRows } from '@/lib/report';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { Count, SortTh, ToolbarSearch } from '../rekap/parts';
import { useReport } from '../rekap/period';

const TONE: Record<EarlyWarningKind, ChipTone> = { consecutive_alpa: 'alpa', repeated_late: 'telat', bolos_jam: 'telat', pkl_absence: 'izin' };

const SORT_BY: Record<string, (w: EarlyWarning) => string | number | null> = {
  siswa: (w) => w.student.name,
  kelas: (w) => w.student.className,
  pola: (w) => EARLY_WARNING_LABELS[w.kind],
  hari: (w) => daysCount(w),
  dicatat: (w) => w.date,
};

/** Peringatan dini (KSW-04): raised each evening after 18.00 from a student's recent attendance. */
function PeringatanDini() {
  const { schoolId, hasRole } = useWorkspace();
  const profiles = hasRole(...POINT_PROFILE_READERS);
  const [params, setParams] = useUrlState();
  const days = rangeFrom(params.get('hari'));
  const kind = (params.get('pola') ?? 'semua') as EarlyWarningKind | 'semua';
  const sort = parseSort(params.get('urut'));
  const [query, setQuery] = useState('');
  const { data, error } = useReport(schoolId ? `/early-warnings?days=${days}` : null, EarlyWarningList);

  const items = data?.items ?? [];
  const kinds = kindCounts(items);
  const active: EarlyWarningKind | 'semua' = kinds.some((k) => k.kind === kind) ? kind : 'semua';
  const needle = query.trim().toLocaleLowerCase('id');
  const rows = sortRows(
    items.filter((w) => (active === 'semua' || w.kind === active) && (!needle || `${w.student.name} ${w.student.className}`.toLocaleLowerCase('id').includes(needle))),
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
      <DataHeader title="Siswa perlu perhatian" subtitle="Dicari otomatis tiap sore, setelah pukul 18.00, dari kehadiran siswa." />
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl
          label="Periode"
          value={String(days)}
          onChange={(v) => setParams({ hari: v === '14' ? null : v })}
          options={WARNING_RANGES.map((r) => ({ value: String(r), label: `${r} hari` }))}
        />
        {items.length > 0 && (
          <>
            <ToolbarSearch>
              <Input type="search" className="w-full" aria-label="Cari siswa" placeholder="Cari siswa atau kelas" value={query} onChange={(e) => setQuery(e.target.value)} />
            </ToolbarSearch>
            {kinds.length > 1 && (
              <SegmentedControl
                label="Pola"
                value={active}
                onChange={(v) => setParams({ pola: v === 'semua' ? null : v })}
                options={[{ value: 'semua', label: 'Semua', count: items.length }, ...kinds.map((k) => ({ value: k.kind, label: EARLY_WARNING_LABELS[k.kind], count: k.count }))]}
              />
            )}
          </>
        )}
      </div>
      {error && <Banner kind="error">Tidak bisa memuat daftar siswa yang perlu perhatian.</Banner>}
      {!data && !error && <LoadingState variant="table" />}
      {data &&
        (items.length === 0 ? (
          <EmptyState kind="done" title={`Tidak ada siswa yang perlu perhatian dalam ${days} hari terakhir.`}>
            Daftar ini terisi sendiri bila ada siswa yang alpa berturut-turut, sering terlambat, atau membolos.
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState kind="search" title="Tidak ada siswa yang cocok." />
        ) : (
          <section className="flex flex-col gap-3">
            <p className="m-0 text-small text-tinta-muted">
              {rows.length} peringatan untuk {studentsOf(rows)} siswa dalam {days} hari terakhir.
            </p>
            <Table caption={`Siswa perlu perhatian, ${days} hari terakhir`} className="min-w-180" sticky dense>
              <TableHead>
                <TableRow>
                  {head('siswa', 'Siswa', true)}
                  {head('kelas', 'Kelas', true)}
                  {head('pola', 'Pola', true)}
                  {head('hari', 'Kejadian')}
                  {head('dicatat', 'Dicatat')}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((w) => (
                  <TableRow key={w.id} aria-label={`${w.student.name} ${EARLY_WARNING_LABELS[w.kind]}`}>
                    <Td>
                      <span className="flex items-center gap-3">
                        <span className="hidden sm:inline-flex">
                          <Avatar name={w.student.name} seed={w.student.enrollmentId} size={30} />
                        </span>
                        {profiles ? (
                          <Link className="w-36 font-semibold sm:w-auto" href={`/poin/${w.student.enrollmentId}`}>
                            {w.student.name}
                          </Link>
                        ) : (
                          <span className="w-36 font-semibold sm:w-auto">{w.student.name}</span>
                        )}
                      </span>
                    </Td>
                    <Td>
                      <Chip square tone="papan">
                        {w.student.className}
                      </Chip>
                    </Td>
                    <Td>
                      <Chip tone={TONE[w.kind]}>{EARLY_WARNING_LABELS[w.kind]}</Chip>
                    </Td>
                    <Td>
                      <span className="flex flex-col">
                        <span className="tabular-nums">
                          <Count value={daysCount(w)} /> hari
                        </span>
                        <span className="text-mini text-tinta-muted">{spanLabel(w)}</span>
                      </span>
                    </Td>
                    <Td className="whitespace-nowrap">{shortDate(w.date)}</Td>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <ul className="m-0 flex list-none flex-col gap-1 p-0 text-small text-tinta-muted">
              {kinds.map((k) => (
                <li key={k.kind}>
                  <strong className="font-semibold text-tinta">{EARLY_WARNING_LABELS[k.kind]}</strong>: {EARLY_WARNING_HINTS[k.kind]}.
                </li>
              ))}
            </ul>
          </section>
        ))}
    </PageMain>
  );
}

export default function PeringatanDiniPage() {
  return (
    <IfCap
      name="student.early_warning"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Fitur ini belum diaktifkan." />
        </PageMain>
      }
    >
      <Suspense>
        <PeringatanDini />
      </Suspense>
    </IfCap>
  );
}
