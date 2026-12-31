'use client';

import { InvoiceDetail, Payment, PaymentList, type PaymentMethod } from '@absah/contracts';
import { Badge, Banner, Button, buttonStyles, Card, cx, DataCard, DataHeader, ErrorState, LoadingState, PageMain, Pagination, PersonCell, SearchBox, StatCard, Table, TableBody, TableHead, TableRow, Td, Th, usePaged } from '@absah/ui';
import { ArrowLeft, CalendarDays, CheckCircle2, CreditCard, QrCode, Users } from 'lucide-react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { use, useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { BILLING_PAYERS, dateLabel, groupDigits, INVOICE_STATUS_LABELS, monthLabel, PAYMENT_STATUS_LABELS, rupiah, share } from '@/lib/billing';
import { timeIn } from '@/lib/gate';
import { useWorkspace } from '@/lib/workspace';

const PAGE = 25;
const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');

/** Polls faster while the gateway opens the VA/QR, slower while waiting for the money. */
const POLL_OPENING_MS = 2000;
const POLL_WAITING_MS = 10_000;

function InvoiceView({ id }: { id: string }) {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const payer = hasRole(...BILLING_PAYERS);
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [qr, setQr] = useState<{ text: string; src: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [reloads, setReloads] = useState(0);

  const load = useCallback(
    () => (schoolId ? Promise.all([api(`/billing/invoices/${id}`, InvoiceDetail, { schoolId }), api(`/billing/invoices/${id}/payments`, PaymentList, { schoolId })]) : Promise.resolve(null)),
    [schoolId, id],
  );
  const show = useCallback((data: [InvoiceDetail, PaymentList] | null) => {
    if (!data) return;
    setInvoice(data[0]);
    setPayment(data[1].items[0] ?? null);
  }, []);

  useEffect(() => {
    load()
      .then(show)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat tagihan.'));
    // reloads: "Coba lagi" asks again.
  }, [load, show, reloads]);

  // Keep the screen current while a payment is open: the worker opens it, the gateway reports the money.
  const open = invoice?.status === 'issued' && (payment?.status === 'requested' || payment?.status === 'pending');
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => void load().then(show).catch(() => undefined), payment?.status === 'requested' ? POLL_OPENING_MS : POLL_WAITING_MS);
    return () => clearInterval(timer);
  }, [open, payment?.status, load, show]);

  useEffect(() => {
    let live = true;
    const text = payment?.status === 'pending' ? payment.qrString : null;
    if (!text) return;
    void QRCode.toDataURL(text, { margin: 1, width: 320 }).then((src) => {
      if (live) setQr({ text, src });
    });
    return () => {
      live = false;
    };
  }, [payment]);

  async function pay(method: PaymentMethod) {
    if (!schoolId) return;
    setBusy(true);
    setError(null);
    try {
      setPayment(await api(`/billing/invoices/${id}/payments`, Payment, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body: { method } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Pembayaran belum bisa dibuat. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  const q = query.trim().toLowerCase();
  const lines = useMemo(() => (invoice?.lines ?? []).filter((l) => !q || (l.name ?? '').toLowerCase().includes(q) || (l.nisn ?? '').includes(q)), [invoice, q]);
  const paged = usePaged(lines, PAGE);
  const back = (
    <Link className={linkButton} href="/tagihan">
      <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Semua tagihan
    </Link>
  );

  if (!invoice) {
    return (
      <PageMain width="full">
        <DataHeader title="Tagihan" actions={back} />
        {error ? <ErrorState title={error} onRetry={() => setReloads((n) => n + 1)} /> : <LoadingState variant="detail" label="Memuat tagihan" />}
      </PageMain>
    );
  }

  return (
    <PageMain width="full">
      <DataHeader title={`Tagihan ${monthLabel(invoice.month)}`} subtitle={invoice.status === 'issued' ? `Jatuh tempo ${dateLabel(invoice.dueOn)}` : INVOICE_STATUS_LABELS[invoice.status]} actions={back} />
      {error && <Banner kind="error">{error}</Banner>}

      <ul aria-label="Ringkasan tagihan" className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-3">
        <li className="flex">
          <StatCard className="flex-1" title="Total" tone={invoice.status === 'paid' ? 'hadir' : 'telat'} icon={CreditCard} value={rupiah(invoice.total)} note={INVOICE_STATUS_LABELS[invoice.status]} />
        </li>
        <li className="flex">
          <StatCard className="flex-1" title="Siswa" tone="papan" icon={Users} value={invoice.studentCount} unit="siswa" note={`${invoice.billedDays} hari-siswa`} />
        </li>
        <li className="flex">
          <StatCard className="flex-1" title="Hari dalam bulan" tone="izin" icon={CalendarDays} value={invoice.daysInMonth} unit="hari" note={invoice.exemptDays > 0 ? `${invoice.exemptDays} hari libur akhir tahun tidak ditagih` : 'Semua hari ditagih'} />
        </li>
      </ul>
      <p className="m-0 text-small text-tinta-muted">
        {rupiah(invoice.unitPrice)} × {invoice.billedDays} hari-siswa ÷ {invoice.daysInMonth} hari
        {invoice.exemptDays > 0 ? `, ${invoice.exemptDays} hari libur akhir tahun tidak ditagih` : ''}. Dibulatkan di total.
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <DataCard
          title="Rincian per siswa"
          aside={`${lines.length} siswa`}
          toolbar={<SearchBox label="Cari nama atau NISN" value={query} onChange={setQuery} className="w-56" />}
          {...(lines.length > PAGE ? { footer: <Pagination page={paged.page} pageCount={paged.pageCount} total={paged.total} size={PAGE} onPage={paged.setPage} /> } : {})}
        >
          <Table caption="Rincian per siswa" bare dense sticky className="min-w-[32rem]">
            <TableHead>
              <tr>
                <Th>Nama</Th>
                <Th className="text-right">Hari</Th>
                <Th className="text-right">Biaya</Th>
              </tr>
            </TableHead>
            <TableBody>
              {paged.slice.map((l, i) => (
                <TableRow key={l.studentId ?? i}>
                  <Th scope="row">
                    <PersonCell name={l.name ?? 'Siswa terhapus'} detail={l.nisn ? `NISN ${l.nisn}` : 'NISN -'} />
                  </Th>
                  <Td className="text-right tabular-nums">{l.days}</Td>
                  <Td className="text-right tabular-nums">{share(l.amount)}</Td>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataCard>

        <aside aria-label="Pembayaran" className="flex flex-col gap-4 xl:sticky xl:top-4">
          {invoice.status === 'paid' && invoice.paidAt && (
            <Card tone="active" className="flex items-center gap-3">
              <CheckCircle2 aria-hidden strokeWidth={1.75} className="size-6 shrink-0 text-hadir" />
              <p role="status" className="m-0 text-isi-strong">
                Lunas pada {dateLabel(invoice.paidAt.slice(0, 10))}. Terima kasih.
              </p>
            </Card>
          )}
          {invoice.status === 'issued' && (
            <Card as="section" aria-labelledby="bayar" className="flex flex-col gap-3">
              <h2 id="bayar" className="m-0 text-body-strong">
                Pembayaran
              </h2>
              {payment && (
                <div role="status" className="flex flex-col items-center gap-2 rounded-md border border-garis bg-kapur p-3 text-center">
                  <span className="flex items-center gap-2 text-small">
                    {payment.method === 'va' ? 'Virtual Account' : 'QRIS'}
                    <Badge tone={payment.status === 'paid' ? 'hadir' : payment.status === 'pending' ? 'izin' : payment.status === 'requested' ? 'netral' : 'alpa'}>{PAYMENT_STATUS_LABELS[payment.status]}</Badge>
                  </span>
                  {payment.status === 'pending' && payment.vaNumber && (
                    <span className="flex flex-col items-center gap-1">
                      <span className="text-small text-tinta-muted">{payment.vaBank}</span>
                      <strong data-testid="va-number" className="text-h2 tabular-nums tracking-wide">
                        {groupDigits(payment.vaNumber)}
                      </strong>
                      <span className="text-small">{rupiah(payment.amount)}</span>
                    </span>
                  )}
                  {payment.status === 'pending' && qr && qr.text === payment.qrString && (
                    // eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing to optimize
                    <img src={qr.src} alt="QRIS pembayaran tagihan" width={240} height={240} className="rounded-md" />
                  )}
                  {payment.status === 'pending' && payment.expiresAt && <span className="text-small text-tinta-muted">Bayar sebelum pukul {timeIn(timezone, payment.expiresAt)} besok.</span>}
                  {payment.status === 'requested' && <span className="text-small text-tinta-muted">Sedang dibuat, tunggu sebentar…</span>}
                </div>
              )}
              {payer ? (
                <div className="flex flex-col gap-2">
                  <Button variant="stabilo" disabled={busy || payment?.status === 'requested'} onClick={() => void pay('va')}>
                    <CreditCard aria-hidden strokeWidth={1.75} className="size-4" /> Bayar lewat Virtual Account
                  </Button>
                  <Button variant="secondary" disabled={busy || payment?.status === 'requested'} onClick={() => void pay('qris')}>
                    <QrCode aria-hidden strokeWidth={1.75} className="size-4" /> Bayar lewat QRIS
                  </Button>
                </div>
              ) : (
                <p className="m-0 text-small text-tinta-muted">Pembayaran dilakukan oleh admin sekolah.</p>
              )}
            </Card>
          )}
        </aside>
      </div>
    </PageMain>
  );
}

export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <InvoiceView id={id} />;
}
