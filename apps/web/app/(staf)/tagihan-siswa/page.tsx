'use client';

import { BillingClassList, BillingRecap, FeeTypeList, StudentBill, StudentBillList, type BillStatus } from '@absah/contracts';
import {
  Badge,
  Button,
  buttonStyles,
  cx,
  DataCard,
  DataHeader,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageMain,
  Pagination,
  PersonCell,
  SearchBox,
  SegmentedControl,
  Select,
  SkeletonRows,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Textarea,
  Th,
  usePaged,
} from '@absah/ui';
import { AlarmClock, Banknote, CircleDollarSign, FilePlus2, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { dateLabel, rupiah } from '@/lib/billing';
import { BILL_STATUS_LABELS, billState, STUDENT_BILLING_MANAGING, STUDENT_BILLING_READING } from '@/lib/student-billing';
import { useWorkspace } from '@/lib/workspace';
import { BillingGate, BillingNav } from './billing-nav';

const PAGE = 20;

/** Tagihan siswa (TGH-01): the bills of the school, for the bendahara and admin to run, kepsek and wakasek to read. */
export default function TagihanSiswaPage() {
  return (
    <BillingGate roles={STUDENT_BILLING_READING} who="bendahara dan pimpinan sekolah">
      <Bills />
    </BillingGate>
  );
}

function Bills() {
  const { schoolId, hasRole } = useWorkspace();
  const manage = hasRole(...STUDENT_BILLING_MANAGING);
  const [status, setStatus] = useState<BillStatus | 'all'>('open');
  const [overdue, setOverdue] = useState(false);
  const [feeTypeId, setFeeTypeId] = useState('');
  const [classId, setClassId] = useState('');
  const [period, setPeriod] = useState('');
  const [query, setQuery] = useState('');
  const [fees, setFees] = useState<FeeTypeList['items']>([]);
  const [classes, setClasses] = useState<BillingClassList['items']>([]);
  const [recap, setRecap] = useState<BillingRecap | null>(null);
  const [list, setList] = useState<StudentBillList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<StudentBill | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    api('/student-billing/fee-types?includeInactive=true', FeeTypeList, { schoolId }).then((r) => setFees(r.items)).catch(() => undefined);
    api('/student-billing/classes', BillingClassList, { schoolId }).then((r) => setClasses(r.items)).catch(() => undefined);
  }, [schoolId]);

  const loadRecap = useCallback(() => {
    if (!schoolId) return;
    api('/student-billing/recap', BillingRecap, { schoolId }).then(setRecap).catch(() => undefined);
  }, [schoolId]);
  useEffect(loadRecap, [loadRecap]);

  const load = useCallback(() => {
    if (!schoolId) return;
    const q = new URLSearchParams({ limit: '200' });
    if (status !== 'all') q.set('status', status);
    if (overdue) q.set('overdue', 'true');
    if (feeTypeId) q.set('feeTypeId', feeTypeId);
    if (classId) q.set('classId', classId);
    if (period.trim()) q.set('period', period.trim());
    api(`/student-billing/bills?${q}`, StudentBillList, { schoolId })
      .then((r) => {
        setError(null);
        setList(r);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat tagihan.'));
  }, [schoolId, status, overdue, feeTypeId, classId, period]);
  useEffect(load, [load]);

  const q = query.trim().toLowerCase();
  const shown = useMemo(() => (list?.items ?? []).filter((b) => !q || b.student.name.toLowerCase().includes(q) || b.title.toLowerCase().includes(q)), [list, q]);
  const paged = usePaged(shown, PAGE);
  const filtered = Boolean(overdue || feeTypeId || classId || period.trim() || q);
  const bills = recap?.bills;

  return (
    <PageMain width="full">
      <DataHeader
        title="Tagihan siswa"
        subtitle="Tagihan yang terbit, siapa yang sudah membayar, dan yang lewat jatuh tempo."
        {...(manage
          ? {
              actions: (
                <Link className={cx(buttonStyles({ size: '48' }), 'no-underline')} href="/tagihan-siswa/terbitkan">
                  <FilePlus2 aria-hidden strokeWidth={1.75} className="size-4" /> Terbitkan
                  <span className="sr-only"> tagihan baru</span>
                </Link>
              ),
            }
          : {})}
      />
      <BillingNav />

      {bills && (
        <ul aria-label="Ringkasan tagihan" className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 xl:grid-cols-4">
          <li className="flex">
            <StatCard className="flex-1" title="Ditagih" tone="papan" icon={CircleDollarSign} value={rupiah(bills.billed)} note={`${bills.count} tagihan aktif`} />
          </li>
          <li className="flex">
            <StatCard className="flex-1" title="Terbayar" tone="hadir" icon={Wallet} value={rupiah(bills.paid)} meter={bills.billed > 0 ? bills.paid / bills.billed : null} note={bills.billed > 0 ? `${Math.round((bills.paid / bills.billed) * 100)}% dari yang ditagih` : 'Belum ada tagihan'} />
          </li>
          <li className="flex">
            <StatCard className="flex-1" title="Belum dibayar" tone="telat" icon={Banknote} value={rupiah(bills.outstanding)} note="Sisa dari tagihan yang belum lunas" />
          </li>
          <li className="flex">
            <StatCard className="flex-1" title="Lewat jatuh tempo" tone={bills.overdue > 0 ? 'alpa' : 'netral'} icon={AlarmClock} value={rupiah(bills.overdue)} note={recap ? `Bulan ini masuk ${rupiah(recap.received.amount)}` : 'Cicilan yang tanggalnya sudah lewat'} />
          </li>
        </ul>
      )}

      <DataCard
        title="Daftar tagihan"
        {...(list ? { aside: list.items.length < list.total ? `menampilkan ${list.items.length} dari ${list.total}` : `${shown.length} tagihan` } : {})}
        toolbar={
          <>
            <SearchBox label="Cari siswa atau tagihan" value={query} onChange={setQuery} className="w-56" />
            <SegmentedControl
              label="Status"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'open', label: BILL_STATUS_LABELS.open },
                { value: 'paid', label: BILL_STATUS_LABELS.paid },
                { value: 'void', label: BILL_STATUS_LABELS.void },
                { value: 'all', label: 'Semua' },
              ]}
            />
          </>
        }
        {...(shown.length > PAGE ? { footer: <Pagination page={paged.page} pageCount={paged.pageCount} total={paged.total} size={PAGE} onPage={paged.setPage} /> } : {})}
      >
        <form aria-label="Saring tagihan" className="flex flex-wrap items-center gap-2" onSubmit={(e) => e.preventDefault()}>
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
          <label className="flex items-center gap-2 text-small text-tinta-muted">
            Rombel
            <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">Semua rombel</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex items-center gap-2 text-small text-tinta-muted">
            Periode
            <Input value={period} maxLength={40} placeholder="2026-11" className="w-32" onChange={(e) => setPeriod(e.target.value)} />
          </label>
          <label
            className={cx(
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3 text-small font-semibold lg:min-h-8 [&>input]:size-4 [&>input]:accent-alpa',
              overdue ? 'border-alpa bg-alpa-soft text-alpa' : 'border-garis text-tinta-muted',
            )}
          >
            <input type="checkbox" checked={overdue} onChange={(e) => setOverdue(e.target.checked)} /> Hanya yang lewat jatuh tempo
          </label>
        </form>

        {error && <ErrorState headingLevel="h3" title={error} onRetry={load} />}
        {!list && !error && <SkeletonRows count={5} />}
        {list && shown.length === 0 && (
          <EmptyState
            bare
            headingLevel="h3"
            kind={filtered || status !== 'all' ? 'search' : 'empty'}
            title={filtered || status !== 'all' ? 'Tidak ada tagihan yang cocok.' : 'Belum ada tagihan.'}
            {...(manage && !filtered && status === 'all'
              ? {
                  action: (
                    <Link className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')} href="/tagihan-siswa/terbitkan">
                      Terbitkan tagihan pertama
                    </Link>
                  ),
                }
              : {})}
          />
        )}
        {shown.length > 0 && (
          <Table caption="Tagihan siswa" bare dense sticky className="min-w-[64rem]">
            <TableHead>
              <tr>
                <Th>Siswa</Th>
                <Th>Tagihan</Th>
                <Th className="text-right">Total</Th>
                <Th className="w-48">Terbayar</Th>
                <Th>Jatuh tempo</Th>
                <Th>Status</Th>
                {manage && (
                  <Th>
                    <span className="sr-only">Tindakan</span>
                  </Th>
                )}
              </tr>
            </TableHead>
            <TableBody>
              {paged.slice.map((b) => (
                <TableRow key={b.id}>
                  <Th scope="row">
                    <PersonCell name={b.student.name} detail={b.student.className} />
                  </Th>
                  <Td>
                    <span className="flex min-w-0 flex-col">
                      <span className="whitespace-nowrap text-isi-strong">{b.title}</span>
                      <span className="whitespace-nowrap text-small text-tinta-muted">
                        {b.feeType.name} · {b.period}
                        {b.installments.length > 1 && ` · ${b.installments.length} cicilan`}
                      </span>
                    </span>
                  </Td>
                  <Td className="text-right tabular-nums">{rupiah(b.total)}</Td>
                  <Td>
                    <span className="flex flex-col gap-1">
                      <span className="text-small tabular-nums">{rupiah(b.paid)}</span>
                      <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-kapur">
                        <span className={cx('block h-full rounded-full', b.status === 'paid' ? 'bg-hadir' : 'bg-papan')} style={{ width: `${b.total > 0 ? Math.round((b.paid / b.total) * 100) : 0}%` }} />
                      </span>
                    </span>
                  </Td>
                  <Td className={cx('whitespace-nowrap', b.overdue && 'font-semibold text-alpa')}>{dateLabel(b.dueOn)}</Td>
                  <Td>
                    <span className="flex flex-col items-start gap-1">
                      <Badge tone={b.status === 'paid' ? 'hadir' : b.status === 'void' ? 'netral' : b.overdue ? 'alpa' : 'telat'}>{billState(b)}</Badge>
                      {b.voidReason && <span className="text-small text-tinta-muted">{b.voidReason}</span>}
                    </span>
                  </Td>
                  {manage && (
                    <Td className="text-right">
                      {b.status === 'open' && b.paid === 0 && (
                        <Button variant="ghost" type="button" onClick={() => setVoiding(b)}>
                          Batalkan
                        </Button>
                      )}
                    </Td>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>

      {voiding && (
        <VoidDialog
          bill={voiding}
          schoolId={schoolId}
          onClose={() => setVoiding(null)}
          onDone={() => {
            setVoiding(null);
            load();
            loadRecap();
          }}
        />
      )}
    </PageMain>
  );
}

/** "Batalkan" asks for the reason in a dialog; a bill with a payment is refused by the API (has_payments). */
function VoidDialog({ bill, schoolId, onClose, onDone }: { bill: StudentBill; schoolId: string | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [key] = useState(newIdempotencyKey);

  async function confirm() {
    if (!reason.trim()) return setError('Tulis alasan membatalkan.');
    setBusy(true);
    setError(null);
    try {
      await api(`/student-billing/bills/${bill.id}/void`, StudentBill, { method: 'POST', schoolId, idempotencyKey: key, body: { reason: reason.trim() } });
      onDone();
    } catch (err) {
      setError(
        err instanceof ApiError && (err.body.details as { reason?: string } | undefined)?.reason === 'has_payments'
          ? 'Tagihan yang sudah dibayar tidak bisa dibatalkan.'
          : err instanceof ApiError
            ? err.message
            : 'Belum tersimpan. Periksa sinyal.',
      );
      setBusy(false);
    }
  }

  return (
    <Dialog
      alert
      open
      onOpenChange={(open) => !open && onClose()}
      title="Batalkan tagihan ini?"
      description={`${bill.student.name} · ${bill.title} · ${rupiah(bill.total)}. Tagihan yang dibatalkan tetap tercatat dengan alasannya.`}
      actions={
        <Button variant="danger" disabled={busy} onClick={() => void confirm()}>
          Ya, batalkan
        </Button>
      }
    >
      <Field label="Alasan" {...(error ? { error } : {})}>
        <Textarea value={reason} maxLength={200} rows={3} placeholder="Misalnya: salah terbit" onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Dialog>
  );
}
