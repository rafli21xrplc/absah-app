'use client';

import { MbgForecast } from '@absah/contracts';
import { Card, Chip, DateInput, EmptyState, Field, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { forecastLine } from '@/lib/mbg';

/** Prakiraan H-3 (RKP-09): what the PIC got at 13.00 for a coming school day (default three days ahead). */
export function MbgForecastSection({ schoolId, timezone }: { schoolId: string; timezone: string }) {
  const [date, setDate] = useState('');
  const [forecast, setForecast] = useState<MbgForecast | null>(null);

  useEffect(() => {
    api(`/mbg/forecast${date ? `?date=${date}` : ''}`, MbgForecast, { schoolId })
      .then(setForecast)
      .catch(() => setForecast(null));
  }, [schoolId, date]);

  return (
    <Card as="section" aria-labelledby="prakiraan" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="prakiraan" className="m-0 text-body-strong">
            Prakiraan porsi (H-3)
          </h2>
          <p className="m-0 text-small text-tinta-muted">Siswa aktif dikurangi izin yang sudah disetujui dan peserta kegiatan di luar sekolah.</p>
        </div>
        <Field label="Tanggal" className="w-56">
          <DateInput type="date" value={date || forecast?.date || ''} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      {forecast && (
        <>
          <p className="m-0 flex flex-wrap items-center gap-2 text-isi text-tinta-muted">
            {forecast.status === 'computed' && <Chip tone="hadir">{forecast.total} porsi</Chip>}
            {forecastLine(forecast, timezone)}
          </p>
          {forecast.classes.length > 0 ? (
            <Table caption="Prakiraan porsi per rombel" dense>
              <TableHead>
                <TableRow>
                  <Th>Rombel</Th>
                  <Th className="text-right">Porsi</Th>
                  <Th className="text-right">Siswa</Th>
                  <Th className="text-right">Izin</Th>
                  <Th className="text-right">Di luar sekolah</Th>
                </TableRow>
              </TableHead>
              <TableBody>
                {forecast.classes.map((c) => (
                  <TableRow key={c.classId}>
                    <Td>{c.name}</Td>
                    <Td className="text-right font-semibold tabular-nums">{c.forecast}</Td>
                    <Td className="text-right tabular-nums">{c.enrolled}</Td>
                    <Td className="text-right tabular-nums">{c.onLeave || '–'}</Td>
                    <Td className="text-right tabular-nums">{c.offCampus || '–'}</Td>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            forecast.status === 'pending' && <EmptyState bare headingLevel="p" kind="empty" title="Belum ada angka untuk tanggal ini." />
          )}
        </>
      )}
    </Card>
  );
}
