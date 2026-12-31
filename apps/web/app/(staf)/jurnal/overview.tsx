'use client';

import type { JournalEntry } from '@absah/contracts';
import { Avatar, Button, EmptyState, Input, SegmentedControl, Spinner, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import { Download } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { byTeacher, journalCounts } from '@/lib/journal';
import { parseSort, sortRows } from '@/lib/report';
import { useUrlState } from '@/lib/url-state';
import { Count, Rate, SortTh, ToolbarSearch } from '../rekap/parts';

export const NO_TEACHER = 'Tanpa guru';

function rowsOf(entries: JournalEntry[]) {
  return byTeacher(entries).map((g) => ({ key: g.teacher?.id ?? 'none', teacher: g.teacher, name: g.teacher?.name || NO_TEACHER, counts: journalCounts(g.entries) }));
}
type Row = ReturnType<typeof rowsOf>[number];

const SORT_BY: Record<string, (r: Row) => string | number | null> = {
  guru: (r) => r.name,
  jam: (r) => r.counts.total,
  topik: (r) => r.counts.rate,
  tanpa: (r) => r.counts.noTopic,
  kosong: (r) => r.counts.missed,
};

/** Every teacher's month at a glance (wakasek, kepsek, admin): who writes topics, and one tap to their lines. */
export function TeacherOverview({
  entries,
  hrefOf,
  onDownload,
  downloading,
}: {
  entries: JournalEntry[];
  hrefOf: (teacher: string) => string;
  onDownload: (teacherId: string) => void;
  downloading: string | null;
}) {
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');
  const all = rowsOf(entries);
  const incomplete = all.filter((r) => r.counts.topic < r.counts.total);
  const onlyIncomplete = params.get('tampil') === 'belum';
  const sort = parseSort(params.get('urut'));
  const needle = query.trim().toLocaleLowerCase('id');
  const rows = sortRows(
    (onlyIncomplete ? incomplete : all).filter((r) => !needle || r.name.toLocaleLowerCase('id').includes(needle)),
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
          value={onlyIncomplete ? 'belum' : 'semua'}
          onChange={(v) => setParams({ tampil: v === 'belum' ? v : null })}
          options={[
            { value: 'semua', label: 'Semua guru', count: all.length },
            { value: 'belum', label: 'Topik belum lengkap', count: incomplete.length },
          ]}
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState kind="search" title="Tidak ada guru yang cocok." />
      ) : (
        <Table caption="Jurnal per guru" className="min-w-180" sticky dense>
          <TableHead>
            <TableRow>
              {head('guru', 'Guru', true)}
              {head('jam', 'Jam pelajaran')}
              {head('topik', 'Ada topik')}
              {head('tanpa', 'Tanpa topik')}
              {head('kosong', 'Tidak diisi')}
              <Th>Berkas</Th>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.key}>
                <Td>
                  <Link className="flex items-center gap-3 text-tinta no-underline hover:underline" href={hrefOf(r.key)}>
                    <Avatar name={r.name} seed={r.key} size={36} />
                    <span className="font-semibold">{r.name}</span>
                  </Link>
                </Td>
                <Td className="tabular-nums">{r.counts.total}</Td>
                <Td>
                  <span className="flex items-center gap-3">
                    <Rate value={r.counts.rate} />
                    <span className="whitespace-nowrap text-mini tabular-nums text-tinta-muted">
                      {r.counts.topic} dari {r.counts.total}
                    </span>
                  </span>
                </Td>
                <Td>
                  <Count value={r.counts.noTopic} />
                </Td>
                <Td>
                  <Count value={r.counts.missed} tone="alpa" />
                </Td>
                <Td>
                  {r.teacher && (
                    <Button variant="ghost" size="36" aria-label={`Unduh Excel ${r.name}`} disabled={downloading !== null} onClick={() => onDownload(r.key)}>
                      {downloading === r.key ? <Spinner size={16} /> : <Download aria-hidden strokeWidth={1.75} className="size-4" />}
                      Excel
                    </Button>
                  )}
                </Td>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
