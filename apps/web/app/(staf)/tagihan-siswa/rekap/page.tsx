'use client';

import { BillingRecap, FeeTypeList } from '@absah/contracts';
import { Badge, Banner, cx, DataCard, DataHeader, DateInput, EmptyState, ErrorState, PageMain, Select, SkeletonRows, StatCard, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import { AlarmClock, Banknote, CircleDollarSign, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { dateLabel, monthLabel, rupiah } from '@/lib/billing';
import { STUDENT_BILLING_READING } from '@/lib/student-billing';
import { useWorkspace } from '@/lib/workspace';
import { BillingGate, BillingNav } from '../billing-nav';

/** Rekap pembayaran (TGH-04): what came in during a month and what is still owed per rombel. JSON only on the API for now. */
export default function RekapTagihanPage() {
  return (
    <BillingGate roles={STUDENT_BILLING_READING} who="bendahara dan pimpinan sekolah">
      <Recap />
    </BillingGate>
  );
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function Recap() {
  const { schoolId } = useWorkspace();
  const [month, setMonth] = useState('');
  const [feeTypeId, setFeeTypeId] = useState('');
  const [fees, setFees] = useState<FeeTypeList['items']>([]);
  const [loaded, setLoaded] = useState<{ key: string; data: BillingRecap } | null>(null);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const [reloads, setReloads] = useState(0);
  const key = `${schoolId}|${month}|${feeTypeId}|${reloads}`;

  useEffect(() => {
    if (!schoolId) return;
    api('/student-billing/fee-types?includeInactive=true', FeeTypeList, { schoolId }).then((r) => setFees(r.items)).catch(() => undefined);
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    const q = new URLSearchParams();
    if (month) q.set('month', month);
    if (feeTypeId) q.set('feeTypeId', feeTypeId);
    api(`/student-billing/recap${q.size ? `?${q}` : ''}`, BillingRecap, { schoolId })
      .then((data) => setLoaded({ key, data }))
      .catch((err: unknown) => setFailed({ key, message: err instanceof ApiError ? err.message : 'Tidak bisa memuat rekap.' }));
  }, [schoolId, month, feeTypeId, key]);

  // Only the answer to the current question is shown, never the previous month's while the next one loads.
  const recap = loaded?.key === key ? loaded.data : null;
  const error = failed?.key === key ? failed.message : null;
  const maxDay = Math.max(1, ...(recap?.received.days.map((d) => d.amount) ?? []));
  const classes = [...(recap?.bills.classes ?? [])].sort((a, b) => b.outstanding - a.outstanding || a.className.localeCompare(b.className));

  return (
    <PageMain width="full">
      <DataHeader
        title="Rekap pembayaran"
        subtitle="Uang yang masuk dalam sebulan, dan yang masih belum dibayar per rombel."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-small text-tinta-muted">
              Bulan
              <DateInput type="month" value={month || recap?.month || ''} onChange={(e) => setMonth(e.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-small text-tinta-muted">
              Jenis
              <Select value={feeTypeId} onChange={(e) => setFeeTypeId(e.target.value)}>
                <option value="">Semua jenis</option>
                {fees.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        }
      />
      <BillingNav />

      {error && <ErrorState title={error} onRetry={() => setReloads((n) => n + 1)} />}
      {!recap && !error && <SkeletonRows count={4} />}
      {recap && (
        <>
          <ul aria-label="Ringkasan pembayaran" className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 xl:grid-cols-4">
            <li className="flex">
              <StatCard
                className="flex-1"
                title={`Uang masuk ${monthLabel(recap.month)}`}
                tone="hadir"
                icon={Wallet}
                value={rupiah(recap.received.amount)}
                parts={[
                  { value: recap.received.count, label: 'pembayaran' },
                  { value: `${pct(recap.received.qris, recap.received.amount)}%`, label: 'lewat QRIS' },
                ]}
              />
            </li>
            <li className="flex">
              <StatCard className="flex-1" title="Ditagih" tone="papan" icon={CircleDollarSign} value={rupiah(recap.bills.billed)} note={`${recap.bills.count} tagihan, tanpa yang dibatalkan`} />
            </li>
            <li className="flex">
              <StatCard
                className="flex-1"
                title="Belum dibayar"
                tone="telat"
                icon={Banknote}
                value={rupiah(recap.bills.outstanding)}
                meter={recap.bills.billed > 0 ? recap.bills.paid / recap.bills.billed : null}
                note={`${pct(recap.bills.paid, recap.bills.billed)}% sudah terbayar`}
              />
            </li>
            <li className="flex">
              <StatCard className="flex-1" title="Lewat jatuh tempo" tone={recap.bills.overdue > 0 ? 'alpa' : 'netral'} icon={AlarmClock} value={rupiah(recap.bills.overdue)} note="Cicilan yang tanggalnya sudah lewat" />
            </li>
          </ul>

          {recap.received.flagged > 0 && (
            <Banner kind="warning" title={`${recap.received.flagged} pembayaran perlu diperiksa`}>
              Uangnya masuk tetapi tidak dihitung (cicilan sudah lunas atau tagihan dibatalkan). Periksa bersama penyedia pembayaran.
            </Banner>
          )}

          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_26rem]">
            <DataCard title="Belum dibayar per rombel" aside={`${classes.length} rombel, yang paling banyak tunggakan di atas`}>
              {classes.length === 0 ? (
                <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada tagihan." />
              ) : (
                <Table caption="Belum dibayar per rombel" bare dense sticky className="min-w-[48rem]">
                  <TableHead>
                    <tr>
                      <Th>Rombel</Th>
                      <Th className="text-right">Tagihan</Th>
                      <Th className="text-right">Ditagih</Th>
                      <Th className="w-44">Terbayar</Th>
                      <Th className="text-right">Belum dibayar</Th>
                      <Th className="text-right">Lewat tempo</Th>
                    </tr>
                  </TableHead>
                  <TableBody>
                    {classes.map((c) => (
                      <TableRow key={c.classId}>
                        <Th scope="row" className="whitespace-nowrap">
                          {c.className}
                        </Th>
                        <Td className="text-right tabular-nums">{c.count}</Td>
                        <Td className="text-right tabular-nums">{rupiah(c.billed)}</Td>
                        <Td>
                          <span className="flex items-center gap-2">
                            <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-kapur">
                              <span className="block h-full rounded-full bg-hadir" style={{ width: `${pct(c.paid, c.billed)}%` }} />
                            </span>
                            <span className="w-10 text-right text-small tabular-nums">{pct(c.paid, c.billed)}%</span>
                          </span>
                        </Td>
                        <Td className={cx('text-right tabular-nums', c.outstanding > 0 && 'text-isi-strong')}>{rupiah(c.outstanding)}</Td>
                        <Td className="text-right">{c.overdue > 0 ? <Badge tone="alpa">{rupiah(c.overdue)}</Badge> : <span className="tabular-nums text-tinta-muted">{rupiah(0)}</span>}</Td>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </DataCard>

            <DataCard title={`Uang masuk, ${monthLabel(recap.month)}`} aside={`VA ${rupiah(recap.received.va)} · QRIS ${rupiah(recap.received.qris)}`}>
              {recap.received.days.length === 0 ? (
                <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada pembayaran pada bulan ini." />
              ) : (
                <ul aria-label="Uang masuk per hari" className="m-0 flex list-none flex-col gap-1 p-0">
                  {recap.received.days.map((d) => (
                    <li key={d.date} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-1.5 text-small hover:bg-papan-tipis">
                      <span className="whitespace-nowrap">{dateLabel(d.date)}</span>
                      <span aria-hidden className="h-2 overflow-hidden rounded-full bg-kapur">
                        <span className="block h-full rounded-full bg-papan" style={{ width: `${Math.round((d.amount / maxDay) * 100)}%` }} />
                      </span>
                      <span className="text-right tabular-nums">
                        <span className="text-isi-strong">{rupiah(d.amount)}</span>
                        <span className="text-tinta-muted"> · {d.count}×</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </DataCard>
          </div>
        </>
      )}
    </PageMain>
  );
}
