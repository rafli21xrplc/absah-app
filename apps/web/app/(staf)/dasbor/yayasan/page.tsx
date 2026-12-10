'use client';

import { CollectionDashboardList, type CollectionDashboard } from '@absah/contracts';
import { Badge, buttonStyles, cx, DataCard, DataHeader, EmptyState, ErrorState, LoadingState, PageMain, StatCard, Table, TableBody, TableHead, TableRow, Td, Th, TrendBarChart, type TrendPoint } from '@absah/ui';
import { AlertTriangle, ArrowLeft, ClipboardCheck, School, UtensilsCrossed, UserCheck } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { barWidth, schoolsByAttention } from '@/lib/dashboard';
import { percent } from '@/lib/report';

const shortDate = (iso: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
const monthYear = (iso: string) => new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
const barTone = (rate: number | null) => (rate === null ? 'bg-garis' : rate >= 0.9 ? 'bg-hadir' : rate >= 0.8 ? 'bg-telat' : 'bg-alpa');

/** One yayasan / collection: the totals, the trend of all its schools together, and each school, lowest attendance first. */
function Collection({ c }: { c: CollectionDashboard }) {
  const t = c.totals;
  const trend: TrendPoint[] = c.trend.map((p) => ({ label: String(Number(p.date.slice(8, 10))), title: shortDate(p.date), value: p.presentRate }));
  const rates = c.trend.flatMap((p) => (p.presentRate === null ? [] : [p.presentRate]));
  const lowest = rates.length > 0 ? Math.min(...rates) : 1;
  // Same axis rule as the school dashboard: 90-100 while every day is above 90%, else from the tenth below.
  const axisMin = lowest >= 0.9 ? 0.9 : Math.max(0, Math.floor(lowest * 10) / 10);

  return (
    <section aria-labelledby={`y-${c.id}`} className="flex flex-col gap-4">
      <h2 id={`y-${c.id}`} className="m-0 flex items-center gap-2 text-h2">
        <School aria-hidden strokeWidth={1.75} className="size-5 text-papan" /> {c.name}
      </h2>
      <ul aria-label={`Ringkasan ${c.name}`} className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 xl:grid-cols-4">
        <li className="flex">
          <StatCard className="flex-1" title="Kehadiran hari ini" tone="hadir" icon={UserCheck} value={percent(t.attendance.presentRate)} meter={t.attendance.presentRate} note={`${t.attendance.present} dari ${t.attendance.days} siswa di ${t.schools} sekolah`} />
        </li>
        <li className="flex">
          <StatCard className="flex-1" title="Pengisian sesi" tone="papan" icon={ClipboardCheck} value={percent(t.sessions.fillRate)} meter={t.sessions.fillRate} note={`${t.sessions.filled} dari ${t.sessions.total} sesi`} />
        </li>
        {t.atRiskStudents !== null && (
          <li className="flex">
            <StatCard className="flex-1" title="Siswa berisiko (7 hari)" tone={t.atRiskStudents > 0 ? 'alpa' : 'netral'} icon={AlertTriangle} value={t.atRiskStudents} unit="siswa" note="Dari peringatan dini tiap sekolah" />
          </li>
        )}
        {t.mbg && (
          <li className="flex">
            <StatCard className="flex-1" title="MBG hari ini" tone="izin" icon={UtensilsCrossed} value={t.mbg.present} unit="porsi" note={`dari ${t.mbg.enrolled} penerima`} />
          </li>
        )}
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_32rem]">
        <DataCard title="Per sekolah" aside="Kehadiran terendah di atas">
          {c.schools.length === 0 ? (
            <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada sekolah yang bisa dihitung." />
          ) : (
            <Table caption={`Sekolah di ${c.name}`} bare dense className="min-w-[40rem]">
              <TableHead>
                <tr>
                  <Th>Sekolah</Th>
                  <Th className="w-56">Kehadiran</Th>
                  <Th className="text-right">Sesi diisi</Th>
                  <Th className="text-right">Berisiko</Th>
                </tr>
              </TableHead>
              <TableBody>
                {schoolsByAttention(c.schools).map((s) => (
                  <TableRow key={s.schoolId}>
                    <Th scope="row">{s.name}</Th>
                    <Td>
                      <span className="flex items-center gap-2">
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-kapur" role="img" aria-label={`Kehadiran ${s.name}: ${percent(s.attendance.presentRate)}`}>
                          <span className={cx('block h-full rounded-full', barTone(s.attendance.presentRate))} style={{ width: `${barWidth(s.attendance.presentRate)}%` }} />
                        </span>
                        <span className="w-12 text-right tabular-nums text-isi-strong">{percent(s.attendance.presentRate)}</span>
                      </span>
                    </Td>
                    <Td className="text-right tabular-nums">{percent(s.sessions.fillRate)}</Td>
                    <Td className="text-right">{s.atRiskStudents === null ? <span className="text-tinta-muted">–</span> : s.atRiskStudents > 0 ? <Badge tone="alpa">{s.atRiskStudents}</Badge> : <span className="tabular-nums">0</span>}</Td>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DataCard>
        {trend.length > 0 && (
          <DataCard title="Tren kehadiran" aside={`${trend.length} hari sekolah terakhir`}>
            <TrendBarChart data={trend} min={axisMin} {...(c.trend[0] ? { caption: monthYear(c.trend[0].date) } : {})} />
          </DataCard>
        )}
      </div>
    </section>
  );
}

/** Pantauan yayasan (RKP-06): the schools of a collection where the person leads, each read in its own tenant by the API. */
export default function DasborYayasanPage() {
  const [data, setData] = useState<CollectionDashboardList | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api('/dashboard/collections', CollectionDashboardList)
      .then((d) => {
        setError(null);
        setData(d);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Pantauan yayasan belum bisa dimuat.'));
  }, []);
  useEffect(load, [load]);

  return (
    <PageMain width="full">
      <DataHeader
        title="Pantauan yayasan"
        subtitle="Semua sekolah yayasan tempat Anda memimpin, dihitung dari data tiap sekolah."
        actions={
          <Link className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')} href="/dasbor">
            <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Pantauan sekolah
          </Link>
        }
      />
      {error && <ErrorState title={error} onRetry={load} />}
      {!data && !error && <LoadingState variant="cards" label="Memuat pantauan yayasan" />}
      {data && data.items.length === 0 && (
        <EmptyState kind="empty" title="Anda belum memimpin sekolah yang tergabung dalam yayasan.">
          Hanya sekolah tempat Anda kepala sekolah, wakil, atau admin yang dihitung.
        </EmptyState>
      )}
      {data?.items.map((c) => <Collection key={c.id} c={c} />)}
    </PageMain>
  );
}
