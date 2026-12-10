'use client';

import { BillingClassList, FeeTypeList, IssueBillsResult, MAX_INSTALLMENTS } from '@absah/contracts';
import { Banner, Button, buttonStyles, Card, ChoiceGroup, cx, DataHeader, DateInput, Field, Input, PageMain, Select } from '@absah/ui';
import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { dateLabel, rupiah } from '@/lib/billing';
import { evenInstallments, issueProblem, issueSummary, parseRupiah, STUDENT_BILLING_MANAGING, type IssueForm } from '@/lib/student-billing';
import { useWorkspace } from '@/lib/workspace';
import { BillingGate, BillingNav } from '../billing-nav';

/** Terbitkan tagihan (TGH-01/02): one bill per student of a rombel or a whole grade; repeating it creates nothing twice. */
export default function TerbitkanPage() {
  return (
    <BillingGate roles={STUDENT_BILLING_MANAGING} who="bendahara dan admin">
      <Issue />
    </BillingGate>
  );
}

const EMPTY: IssueForm = { feeTypeId: '', period: '', amountText: '', target: 'class', classId: '', grade: '', parts: 1, dueOn: '' };

function Issue() {
  const { schoolId } = useWorkspace();
  const [fees, setFees] = useState<FeeTypeList['items']>([]);
  const [classes, setClasses] = useState<BillingClassList['items']>([]);
  const [form, setForm] = useState<IssueForm>(EMPTY);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const key = useRef<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    api('/student-billing/fee-types', FeeTypeList, { schoolId }).then((r) => setFees(r.items)).catch(() => setError('Tidak bisa memuat jenis tagihan.'));
    api('/student-billing/classes', BillingClassList, { schoolId }).then((r) => setClasses(r.items)).catch(() => setError('Tidak bisa memuat rombel.'));
  }, [schoolId]);

  const change = (fields: Partial<IssueForm>) => {
    key.current = null; // a changed form is a new action
    setDone(null);
    setForm((f) => ({ ...f, ...fields }));
  };

  const fee = fees.find((f) => f.id === form.feeTypeId);
  const amount = form.amountText.trim() === '' ? (fee?.defaultAmount ?? null) : parseRupiah(form.amountText);
  const plan = form.parts > 1 && amount && form.dueOn ? evenInstallments(amount, form.parts, form.dueOn) : null;
  const grades = [...new Set(classes.map((c) => c.grade))].sort((a, b) => a - b);
  const targetClass = classes.find((c) => c.id === form.classId);
  const gradeClasses = classes.filter((c) => String(c.grade) === form.grade.trim());
  const students = form.target === 'class' ? (targetClass?.activeStudents ?? null) : form.grade.trim() ? gradeClasses.reduce((n, c) => n + c.activeStudents, 0) : null;
  const targetLabel = form.target === 'class' ? (targetClass?.name ?? null) : form.grade.trim() ? `Kelas ${form.grade.trim()} (${gradeClasses.length} rombel)` : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = issueProblem(form) ?? (amount === null || amount < 1 ? 'Isi nominal; jenis ini belum punya nominal bawaan.' : null);
    if (problem) return setError(problem);
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    try {
      const body = {
        feeTypeId: form.feeTypeId,
        period: form.period.trim(),
        ...(title.trim() ? { title: title.trim() } : {}),
        ...(form.amountText.trim() ? { amount } : {}),
        ...(plan ? { installments: plan } : { dueOn: form.dueOn }),
        target: form.target === 'class' ? { kind: 'class' as const, classId: form.classId } : { kind: 'grade' as const, grade: Number(form.grade) },
      };
      const result = await api('/student-billing/issue', IssueBillsResult, { method: 'POST', schoolId, idempotencyKey: key.current, body });
      setDone(issueSummary(result, rupiah));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum terkirim. Periksa sinyal, lalu kirim lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageMain width="full">
      <DataHeader title="Terbitkan tagihan" subtitle="Satu tagihan untuk setiap siswa aktif di satu rombel atau satu angkatan. Diulang dengan periode yang sama, tidak ada yang dobel." />
      <BillingNav />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <form onSubmit={(e) => void submit(e)} aria-label="Terbitkan tagihan" className="flex min-w-0 flex-col gap-4">
          <Card as="section" aria-labelledby="langkah-tagihan" className="flex flex-col gap-4">
            <h2 id="langkah-tagihan" className="m-0 text-body-strong">
              1. Tagihan apa
            </h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Field label="Jenis tagihan" {...(fees.length === 0 ? { hint: 'Belum ada jenis aktif. Tambahkan di Jenis tagihan.' } : {})}>
                <Select value={form.feeTypeId} onChange={(e) => change({ feeTypeId: e.target.value })}>
                  <option value="">Pilih jenis…</option>
                  {fees.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({rupiah(f.defaultAmount)})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Periode" hint="Dengan periode yang sama, siswa yang sudah punya tagihan ini dilewati.">
                <Input value={form.period} maxLength={40} placeholder="2026-11 atau Semester 1" onChange={(e) => change({ period: e.target.value })} />
              </Field>
              <Field label="Judul di tagihan" optional hint="Kosong: memakai nama jenis dan periode.">
                <Input
                  value={title}
                  maxLength={120}
                  placeholder={fee && form.period.trim() ? `${fee.name} ${form.period.trim()}` : 'SPP November'}
                  onChange={(e) => {
                    key.current = null;
                    setDone(null);
                    setTitle(e.target.value);
                  }}
                />
              </Field>
              <Field label="Nominal per siswa" optional hint={fee ? `Kosong: nominal bawaan ${rupiah(fee.defaultAmount)}.` : 'Kosong: nominal bawaan jenis tagihan.'}>
                <Input inputMode="numeric" value={form.amountText} placeholder={fee ? String(fee.defaultAmount) : ''} onChange={(e) => change({ amountText: e.target.value })} />
              </Field>
            </div>
          </Card>

          <Card as="section" aria-labelledby="langkah-siapa" className="flex flex-col gap-4">
            <h2 id="langkah-siapa" className="m-0 text-body-strong">
              2. Penerima tagihan
            </h2>
            <ChoiceGroup
              legend="Untuk siapa"
              name="target"
              columns={2}
              value={form.target}
              onValueChange={(v) => change({ target: v as IssueForm['target'] })}
              options={[
                { value: 'class', label: 'Satu rombel', hint: 'Misalnya iuran kegiatan satu kelas.' },
                { value: 'grade', label: 'Satu angkatan', hint: 'Semua rombel di tingkat yang sama, misalnya SPP kelas 8.' },
              ]}
            />
            {form.target === 'class' ? (
              <Field label="Rombel" className="lg:max-w-120">
                <Select value={form.classId} onChange={(e) => change({ classId: e.target.value })}>
                  <option value="">Pilih rombel…</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.activeStudents} siswa)
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <div className="flex flex-col gap-2">
                <Field label="Kelas (angkatan)" className="lg:max-w-60">
                  <Input inputMode="numeric" value={form.grade} maxLength={2} placeholder={grades[0] ? String(grades[0]) : '8'} onChange={(e) => change({ grade: e.target.value })} />
                </Field>
                {grades.length > 0 && (
                  <div role="group" aria-label="Kelas yang ada" className="flex flex-wrap gap-2">
                    {grades.map((g) => (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={form.grade.trim() === String(g)}
                        onClick={() => change({ grade: String(g) })}
                        className={cx(
                          'min-h-11 cursor-pointer rounded-full border px-4 text-small font-semibold lg:min-h-8',
                          form.grade.trim() === String(g) ? 'border-papan bg-papan-soft text-papan' : 'border-garis bg-transparent text-tinta-muted hover:text-tinta',
                        )}
                      >
                        Kelas {g}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Card>

          <Card as="section" aria-labelledby="langkah-bayar" className="flex flex-col gap-4">
            <h2 id="langkah-bayar" className="m-0 text-body-strong">
              3. Cara bayar
            </h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Field label="Dibayar dalam">
                <Select value={form.parts} onChange={(e) => change({ parts: Number(e.target.value) })}>
                  <option value={1}>Sekali bayar</option>
                  {Array.from({ length: MAX_INSTALLMENTS - 1 }, (_, i) => i + 2).map((n) => (
                    <option key={n} value={n}>
                      {n} cicilan, sebulan sekali
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={form.parts > 1 ? 'Jatuh tempo cicilan pertama' : 'Jatuh tempo'}>
                <DateInput type="date" value={form.dueOn} onChange={(e) => change({ dueOn: e.target.value })} />
              </Field>
            </div>
          </Card>

          {error && <Banner kind="error">{error}</Banner>}
          {done && (
            <Card tone="active" className="flex flex-wrap items-center gap-3">
              <CheckCircle2 aria-hidden strokeWidth={1.75} className="size-6 text-hadir" />
              <p role="status" className="m-0 min-w-0 flex-1 text-isi-strong">
                {done}
              </p>
              <Link className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')} href="/tagihan-siswa">
                Lihat daftar tagihan
              </Link>
            </Card>
          )}
          <div className="card-surface flex flex-wrap items-center justify-end gap-3 rounded-kartu border border-hairline bg-kapur-raised px-4 py-3 lg:sticky lg:bottom-3 lg:z-30">
            <span className="mr-auto text-small text-tinta-muted">{students && amount ? `${students} siswa × ${rupiah(amount)}` : 'Lengkapi isian untuk melihat jumlahnya.'}</span>
            <Button type="submit" size="48" disabled={busy}>
              {busy ? 'Menerbitkan…' : 'Terbitkan'}
            </Button>
          </div>
        </form>

        <aside aria-label="Ringkasan tagihan" className="flex flex-col gap-4 xl:sticky xl:top-4">
          <Card as="section" aria-labelledby="ringkasan-terbit" className="flex flex-col gap-3">
            <h2 id="ringkasan-terbit" className="m-0 text-body-strong">
              Yang akan terbit
            </h2>
            <dl className="m-0 flex flex-col gap-2">
              <Row label="Jenis">{fee?.name ?? '–'}</Row>
              <Row label="Periode">{form.period.trim() || '–'}</Row>
              <Row label="Untuk">{targetLabel ?? '–'}</Row>
              <Row label="Siswa aktif">{students ?? '–'}</Row>
              <Row label="Per siswa">{amount ? rupiah(amount) : '–'}</Row>
              <Row label={form.parts > 1 ? 'Cicilan pertama' : 'Jatuh tempo'}>{form.dueOn ? dateLabel(form.dueOn) : '–'}</Row>
            </dl>
            <div className="flex items-baseline justify-between gap-2 border-t border-hairline pt-3">
              <span className="text-small text-tinta-muted">Paling banyak ditagih</span>
              <span className="text-h2 tabular-nums">{students && amount ? rupiah(students * amount) : '–'}</span>
            </div>
            <p className="m-0 text-small text-tinta-muted">Siswa yang sudah punya tagihan ini untuk periode yang sama dilewati, jadi jumlah sebenarnya bisa lebih kecil.</p>
          </Card>
          {plan && (
            <Card as="section" aria-labelledby="rencana-cicilan" tone="muted" className="flex flex-col gap-2">
              <h2 id="rencana-cicilan" className="m-0 text-body-strong">
                Rencana cicilan
              </h2>
              <ol aria-label="Rencana cicilan" className="m-0 flex list-none flex-col gap-1 p-0">
                {plan.map((p, i) => (
                  <li key={i} className="flex items-center gap-3 rounded-md bg-kapur-raised px-3 py-2 text-small">
                    <span className="inline-flex size-6 items-center justify-center rounded-full bg-papan-soft font-semibold text-papan">{i + 1}</span>
                    <span className="flex-1">{dateLabel(p.dueOn)}</span>
                    <span className="tabular-nums text-isi-strong">{rupiah(p.amount)}</span>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </aside>
      </div>
    </PageMain>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-small">
      <dt className="text-tinta-muted">{label}</dt>
      <dd className="m-0 min-w-0 truncate text-right text-isi-strong">{children}</dd>
    </div>
  );
}
