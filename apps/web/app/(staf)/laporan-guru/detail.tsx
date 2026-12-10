'use client';

import type { TeacherReportRow } from '@absah/contracts';
import { Chip, EmptyState, SegmentedControl, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { shortDate } from '@/lib/journal';
import { clockLabel, TEACHER_DAY_LABELS } from '@/lib/teacher';

type Day = NonNullable<TeacherReportRow['days']>[number];

const TONE: Record<Day['status'], ComponentProps<typeof Chip>['tone']> = { present: 'hadir', late: 'telat', sakit: 'sakit', izin: 'izin', dinas: 'papan', none: 'neutral' };

/** One teacher's school days of the month, the latest first. */
export function TeacherDays({ days, timezone }: { days: Day[]; timezone: string }) {
  const [onlyOpen, setOnlyOpen] = useState(false);
  const missing = days.filter((d) => d.status === 'none').length;
  const rows = [...days].filter((d) => !onlyOpen || d.status === 'none').sort((a, b) => b.date.localeCompare(a.date));

  return (
    <section className="flex flex-col gap-3">
      <SegmentedControl
        label="Tampilkan"
        value={onlyOpen ? 'tanpa' : 'semua'}
        onChange={(v) => setOnlyOpen(v === 'tanpa')}
        options={[
          { value: 'semua', label: 'Semua hari', count: days.length },
          { value: 'tanpa', label: 'Tanpa catatan', count: missing },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState kind={onlyOpen ? 'done' : 'empty'} title={onlyOpen ? 'Semua hari ada catatannya.' : 'Belum ada hari sekolah pada bulan ini.'} />
      ) : (
        <Table caption="Rincian harian" className="min-w-120" dense>
          <TableHead>
            <TableRow>
              <Th>Tanggal</Th>
              <Th>Status</Th>
              <Th>Masuk</Th>
              <Th>Pulang</Th>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((d) => (
              <TableRow key={d.date}>
                <Th scope="row" className="whitespace-nowrap">
                  {shortDate(d.date)}
                </Th>
                <Td>
                  <Chip tone={TONE[d.status]}>{TEACHER_DAY_LABELS[d.status]}</Chip>
                </Td>
                <Td className="tabular-nums">{d.checkedInAt ? clockLabel(d.checkedInAt, timezone) : '–'}</Td>
                <Td className="tabular-nums">{d.checkedOutAt ? clockLabel(d.checkedOutAt, timezone) : '–'}</Td>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
