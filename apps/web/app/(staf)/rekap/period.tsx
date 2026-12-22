'use client';

import { ReportSemesterList, schoolDateAt } from '@absah/contracts';
import { cx, DateInput, DateRangeInput, Field, Select } from '@absah/ui';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { loadFailureOf, type LoadFailure } from '@/lib/load-failure';
import { periodFrom, semesterLabel, type Period } from '@/lib/report';
import { useWorkspace } from '@/lib/workspace';

/** Semesters of the active year and the period chosen in the URL (null while loading). */
export function usePeriod(): { period: Period | null; semesters: ReportSemesterList['items'] } {
  const { schoolId, me } = useWorkspace();
  const params = useSearchParams();
  const [loaded, setLoaded] = useState<{ semesters: ReportSemesterList['items']; today: string } | null>(null);
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';

  useEffect(() => {
    if (!schoolId) return;
    api('/reports/semesters', ReportSemesterList, { schoolId })
      .catch(() => ({ items: [] }))
      .then((list) => setLoaded({ semesters: list.items, today: schoolDateAt(timezone, Date.now()) }))
      .catch(() => undefined);
  }, [schoolId, timezone]);

  if (!loaded) return { period: null, semesters: [] };
  return { period: periodFrom(new URLSearchParams(params.toString()), loaded.semesters, loaded.today), semesters: loaded.semesters };
}

/** GET one report for the current path; a new path shows "loading" again instead of stale data. */
export function useReport<S extends z.ZodType>(path: string | null, schema: S): { data: z.infer<S> | null; error: string | null; /** Why it failed: refused, no signal, or broken (UI-KEADAAN-01). */ failure: LoadFailure | null; retry: () => void } {
  const { schoolId } = useWorkspace();
  const [result, setResult] = useState<{ path: string; data: z.infer<S> | null; error: string | null; failure: LoadFailure | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!schoolId || !path) return;
    api(path, schema, { schoolId })
      .then((data) => setResult({ path, data, error: null, failure: null }))
      .catch((err: unknown) => setResult({ path, data: null, error: err instanceof ApiError ? err.message : 'Tidak bisa memuat laporan.', failure: loadFailureOf(err) }));
  }, [schoolId, path, schema, attempt]);

  // "Coba lagi" shows the loading shape again, then the answer.
  const retry = () => {
    setResult(null);
    setAttempt((n) => n + 1);
  };
  return result?.path === path ? { data: result.data, error: result.error, failure: result.failure, retry } : { data: null, error: null, failure: null, retry };
}

/** Semester, today, or a date range; the choice lives in the URL so links and reloads keep it. */
export function PeriodPicker({ period, semesters, inline = false }: { period: Period; semesters: ReportSemesterList['items']; /** Label beside the control, for a one-line page head. */ inline?: boolean }) {
  const row = inline ? '!flex-row items-center !gap-2' : '';
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [custom, setCustom] = useState(!period.semesterId && period.from !== period.to);
  /** Another period keeps the page's filters and sorting. */
  const go = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const key of ['semester', 'from', 'to']) next.delete(key);
    for (const [key, value] of Object.entries(patch)) next.set(key, value);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const value = period.semesterId ?? (custom ? 'custom' : 'day');

  return (
    <>
      <Field label="Periode" className={cx(inline ? 'w-full sm:w-auto' : 'w-64', 'max-w-full', row)}>
        <Select
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            setCustom(v === 'custom');
            if (v === 'day') go({ from: period.to, to: period.to });
            else if (v !== 'custom') go({ semester: v });
          }}
        >
          {semesters.map((s) => (
            <option key={s.id} value={s.id}>
              {semesterLabel(s)}
            </option>
          ))}
          <option value="day">Satu hari</option>
          <option value="custom">Rentang tanggal</option>
        </Select>
      </Field>
      {!period.semesterId &&
        (custom ? (
          <div className={cx('flex flex-col gap-1', inline && 'w-full sm:w-auto sm:!flex-row sm:items-center sm:!gap-2')}>
            <span className="text-small font-semibold text-tinta">Rentang tanggal</span>
            <DateRangeInput aria-label="Rentang tanggal" from={period.from} to={period.to} onChange={(from, to) => from && to && go({ from, to })} />
          </div>
        ) : (
          <Field label="Tanggal" className={cx(inline ? 'w-auto' : 'w-48', 'max-w-full', row)}>
            <DateInput type="date" value={period.from} onChange={(e) => e.target.value && go({ from: e.target.value, to: e.target.value })} />
          </Field>
        ))}
    </>
  );
}
