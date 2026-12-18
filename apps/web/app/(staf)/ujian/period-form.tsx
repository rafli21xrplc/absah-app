'use client';

import { FeeTypeList } from '@absah/contracts';
import { Banner, Button, cx, DateInput, Field, Input } from '@absah/ui';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { periodBody, periodProblem, ruleSummary, type PeriodForm } from '@/lib/exam';
import { useWorkspace } from '@/lib/workspace';
import { ToggleCard } from './exam-parts';

/**
 * The name, dates and rule of an exam period (UJN-01/02): the minimum attendance and/or the bills that must be paid.
 * Shared by "Ujian baru" and "Ubah aturan"; it only checks what the API checks too and hands the form to onSubmit.
 */
export function PeriodFormFields({
  initial,
  submitLabel,
  busy,
  error,
  onSubmit,
  onEdit,
  extraActions,
}: {
  initial: PeriodForm;
  submitLabel: string;
  busy: boolean;
  error: string | null;
  onSubmit: (form: PeriodForm) => void;
  onEdit?: () => void;
  extraActions?: ReactNode;
}) {
  const { schoolId } = useWorkspace();
  const [form, setForm] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const [fees, setFees] = useState<FeeTypeList['items']>([]);

  // The fee types the paid rule can be limited to; a school without student billing simply has none to pick.
  useEffect(() => {
    if (!schoolId) return;
    api('/student-billing/fee-types', FeeTypeList, { schoolId }).then((r) => setFees(r.items)).catch(() => undefined);
  }, [schoolId]);

  const change = (fields: Partial<PeriodForm>) => {
    onEdit?.();
    setProblem(null);
    setForm((f) => ({ ...f, ...fields }));
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = periodProblem(form);
    if (found) return setProblem(found);
    onSubmit(form);
  }

  const body = periodBody(form);
  const min = body.minAttendance !== null && Number.isInteger(body.minAttendance) && body.minAttendance > 0 ? body.minAttendance : null;
  const preview = form.useMin && min === null ? 'Isi persen kehadiran minimal.' : ruleSummary({ ...body, minAttendance: min });

  return (
    <form onSubmit={submit} aria-label={submitLabel} className="flex flex-col gap-4">
      <Field label="Nama ujian">
        <Input value={form.name} maxLength={80} placeholder="PTS Ganjil" onChange={(e) => change({ name: e.target.value })} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Tanggal mulai">
          <DateInput type="date" value={form.startsOn} onChange={(e) => change({ startsOn: e.target.value })} />
        </Field>
        <Field label="Tanggal selesai">
          <DateInput type="date" value={form.endsOn} onChange={(e) => change({ endsOn: e.target.value })} />
        </Field>
      </div>
      <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
        <legend className="mb-2 p-0 text-small font-semibold text-tinta">Syarat boleh ujian</legend>
        <ToggleCard checked={form.useMin} onChange={(useMin) => change({ useMin })} title="Kehadiran minimal" hint="Siswa dengan kehadiran di bawah batas belum boleh ujian.">
          <Field label="Persen kehadiran minimal" className="max-w-40">
            <Input inputMode="numeric" value={form.minText} maxLength={3} onChange={(e) => change({ minText: e.target.value })} />
          </Field>
          <label className="flex cursor-pointer items-center gap-2 text-small [&>input]:size-4 [&>input]:accent-papan">
            <input type="checkbox" checked={form.excusedCounts} onChange={(e) => change({ excusedCounts: e.target.checked })} /> Sakit dan izin dihitung hadir
          </label>
          <Field label="Hitung kehadiran mulai" optional hint="Kosong: dari awal tahun ajaran." className="max-w-60">
            <DateInput type="date" value={form.attendanceFrom} onChange={(e) => change({ attendanceFrom: e.target.value })} />
          </Field>
        </ToggleCard>
        <ToggleCard checked={form.requirePaid} onChange={(requirePaid) => change({ requirePaid })} title="Tagihan yang jatuh tempo sebelum ujian harus lunas" hint="Nominalnya tidak pernah ditampilkan ke wali kelas, hanya jumlah cicilan.">
          {fees.length > 0 && (
            <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
              <legend className="mb-2 p-0 text-small text-tinta-muted">Jenis tagihan yang dihitung (kosong = semua)</legend>
              {fees.map((f) => {
                const on = form.feeTypeIds.includes(f.id);
                return (
                  <label
                    key={f.id}
                    className={cx(
                      'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3 text-small font-semibold lg:min-h-8 [&>input]:size-4 [&>input]:accent-papan',
                      on ? 'border-papan bg-papan-soft text-papan' : 'border-garis text-tinta-muted',
                    )}
                  >
                    <input type="checkbox" checked={on} onChange={(e) => change({ feeTypeIds: e.target.checked ? [...form.feeTypeIds, f.id] : form.feeTypeIds.filter((x) => x !== f.id) })} /> {f.name}
                  </label>
                );
              })}
            </fieldset>
          )}
        </ToggleCard>
      </fieldset>
      <p className="m-0 rounded-md bg-ubin px-3 py-2 text-small text-tinta-muted">
        <span className="font-semibold text-tinta">Berlaku: </span>
        {preview}
      </p>
      {(problem ?? error) && <Banner kind="error">{problem ?? error}</Banner>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {submitLabel}
        </Button>
        {extraActions}
      </div>
    </form>
  );
}
