'use client';

import { InvoiceList, SUBSCRIPTION_TIERS } from '@absah/contracts';
import { Badge, Card, DataCard, DataHeader, EmptyState, ErrorState, messages, PageMain, SkeletonRows, StatCard, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import { CalendarClock, ChevronRight, ReceiptText, Users } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { dateLabel, INVOICE_STATUS_LABELS, monthLabel, rupiah, tariffSentence } from '@/lib/billing';
import { useWorkspace } from '@/lib/workspace';

const t = messages.subscription;

/** Absah's monthly invoices to the school (BIL): a tariff by tier (SUBSCRIPTION_TIERS), pro rata per day. */
export default function TagihanPage() {
  const { schoolId } = useWorkspace();
  const [list, setList] = useState<InvoiceList | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!schoolId) return;
    api('/billing/invoices', InvoiceList, { schoolId })
      .then((l) => {
        setError(null);
        setList(l);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat tagihan.'));
  }, [schoolId]);
  useEffect(load, [load]);

  const items = list?.items ?? [];
  const unpaid = items.filter((i) => i.status === 'issued');
  const latest = items[0];

  return (
    <PageMain width="full">
      <DataHeader title="Tagihan Absah" subtitle="Biaya langganan Absah untuk sekolah Anda. Tagihan terbit tanggal 1 untuk bulan sebelumnya." />

      {list && items.length > 0 && (
        <ul aria-label="Ringkasan tagihan" className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-3">
          <li className="flex">
            <StatCard className="flex-1" title="Belum dibayar" tone={unpaid.length > 0 ? 'telat' : 'hadir'} icon={ReceiptText} value={rupiah(unpaid.reduce((n, i) => n + i.total, 0))} note={unpaid.length > 0 ? `${unpaid.length} tagihan menunggu pembayaran` : 'Semua tagihan lunas'} />
          </li>
          <li className="flex">
            <StatCard className="flex-1" title="Jatuh tempo terdekat" tone="izin" icon={CalendarClock} value={unpaid.length > 0 ? dateLabel([...unpaid].sort((a, b) => a.dueOn.localeCompare(b.dueOn))[0]!.dueOn) : '–'} note="Tagihan dibayar admin sekolah" />
          </li>
          <li className="flex">
            <StatCard className="flex-1" title="Siswa ditagih bulan terakhir" tone="papan" icon={Users} value={latest?.studentCount ?? '–'} unit="siswa" note={latest ? monthLabel(latest.month) : undefined} />
          </li>
        </ul>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <DataCard title="Semua tagihan" {...(list ? { aside: `${items.length} bulan` } : {})}>
          {error && <ErrorState headingLevel="h3" title={error} onRetry={load} />}
          {!list && !error && <SkeletonRows count={3} />}
          {list && items.length === 0 && <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada tagihan." />}
          {items.length > 0 && (
            <Table caption="Tagihan Absah per bulan" bare dense className="min-w-[36rem]">
              <TableHead>
                <tr>
                  <Th>Bulan</Th>
                  <Th className="text-right">Siswa</Th>
                  <Th className="text-right">Total</Th>
                  <Th>Status</Th>
                  <Th>
                    <span className="sr-only">Buka</span>
                  </Th>
                </tr>
              </TableHead>
              <TableBody>
                {items.map((i) => (
                  <TableRow key={i.id}>
                    <Th scope="row">
                      <Link href={`/tagihan/${i.id}`} className="text-tinta no-underline hover:text-papan hover:underline">
                        {monthLabel(i.month)}
                      </Link>
                    </Th>
                    <Td className="text-right tabular-nums">{i.studentCount}</Td>
                    <Td className="text-right tabular-nums text-isi-strong">{rupiah(i.total)}</Td>
                    <Td>
                      <span className="flex flex-wrap items-center gap-2">
                        <Badge tone={i.status === 'paid' ? 'hadir' : i.status === 'void' ? 'netral' : 'telat'}>{INVOICE_STATUS_LABELS[i.status]}</Badge>
                        {i.status === 'issued' && <span className="text-small text-tinta-muted">jatuh tempo {dateLabel(i.dueOn)}</span>}
                      </span>
                    </Td>
                    <Td className="text-right">
                      <ChevronRight aria-hidden strokeWidth={1.75} className="size-4 text-tinta-muted" />
                    </Td>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DataCard>

        <Card tone="muted" className="flex flex-col gap-2">
          <h2 className="m-0 text-body-strong">{t.howTitle}</h2>
          <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
            <li>{tariffSentence(SUBSCRIPTION_TIERS)}</li>
            <li>{t.perDay}</li>
            <li>{t.holidays}</li>
            <li>{t.rounding}</li>
          </ul>
        </Card>
      </div>
    </PageMain>
  );
}
