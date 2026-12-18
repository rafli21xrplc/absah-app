'use client';

import type { PointKind, PointRule } from '@absah/contracts';
import { cx, EmptyState, Input, messages, SegmentedControl, Spinner } from '@absah/ui';
import { CircleAlert } from 'lucide-react';
import { useState } from 'react';
import { groupRules, POINT_KIND_LABELS, signedPoints } from '@/lib/ksw';

/** More rules than this and a search box appears above the list. */
const SEARCH_FROM = 8;

/**
 * The rules a teacher can record, all in view: pelanggaran or prestasi, grouped by category, one tap on the row. The
 * points sit on the row because that is what the teacher is choosing. A real radio group, so arrow keys work.
 */
export function RulePicker({ rules, value, onChange, error }: { rules: PointRule[] | null; value: string; onChange: (id: string) => void; error?: string }) {
  const chosen = rules?.find((r) => r.id === value);
  const [asked, setKind] = useState<PointKind | null>(null);
  const [query, setQuery] = useState('');
  const count = (kind: PointKind) => rules?.filter((r) => r.kind === kind).length ?? 0;
  // Starts on pelanggaran (the common entry); a school with only prestasi opens there.
  const kind: PointKind = asked ?? (count('violation') === 0 && count('achievement') > 0 ? 'achievement' : 'violation');
  const groups = groupRules(rules ?? [], kind, query);

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
      <legend className="mb-2 p-0 text-small font-semibold text-tinta">Aturan</legend>
      {rules === null ? (
        <p className="m-0 flex items-center gap-2 text-small text-tinta-muted">
          <Spinner size={16} /> Memuat aturan…
        </p>
      ) : rules.length === 0 ? (
        <EmptyState bare headingLevel="p" kind="empty" title="Belum ada aturan poin.">
          Wakasek atau admin menambahkannya di halaman aturan.
        </EmptyState>
      ) : (
        <>
          <SegmentedControl
            label="Jenis"
            value={kind}
            onChange={setKind}
            options={(['violation', 'achievement'] as const).map((k) => ({ value: k, label: POINT_KIND_LABELS[k], count: count(k) }))}
          />
          {rules.length > SEARCH_FROM && <Input type="search" className="w-full" aria-label="Cari aturan" placeholder="Cari aturan atau kategori" value={query} onChange={(e) => setQuery(e.target.value)} />}
          {groups.length === 0 ? (
            <p className="m-0 text-small text-tinta-muted">{query.trim() ? `Tidak ada aturan “${query.trim()}”.` : `Belum ada aturan ${POINT_KIND_LABELS[kind].toLocaleLowerCase('id')}.`}</p>
          ) : (
            <div className="flex flex-col gap-4 lg:max-h-120 lg:overflow-y-auto lg:pr-1">
              {groups.map((g) => (
                <div key={g.category} className="flex flex-col gap-1.5">
                  <p className="m-0 text-mini font-semibold uppercase tracking-wide text-tinta-muted">{g.category}</p>
                  {g.rules.map((r) => (
                    <label
                      key={r.id}
                      className={cx(
                        'flex min-h-11 cursor-pointer items-center gap-3 rounded-kontrol border px-3 py-2 text-isi hover:bg-ubin',
                        r.id === value ? 'border-papan bg-papan-soft' : 'border-garis-kuat bg-kapur-raised',
                      )}
                    >
                      <input type="radio" name="aturan" className="size-5 shrink-0 accent-papan" checked={r.id === value} onChange={() => onChange(r.id)} />
                      <span className="min-w-0 flex-1">{r.name}</span>
                      <span className={cx('font-bold tabular-nums', r.points < 0 ? 'text-alpa' : 'text-hadir')}>{signedPoints(r.points)}</span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
          )}
          {chosen && chosen.kind !== kind && (
            <p className="m-0 text-small text-tinta-muted">
              Terpilih: {chosen.name} ({signedPoints(chosen.points)}), di tab {POINT_KIND_LABELS[chosen.kind].toLocaleLowerCase('id')}.
            </p>
          )}
        </>
      )}
      {error && (
        <p aria-live="polite" className="m-0 flex items-start gap-1 text-small font-semibold text-alpa">
          <CircleAlert aria-hidden strokeWidth={1.75} className="mt-px size-4 shrink-0" />
          <span>
            <span className="sr-only">{messages.field.errorLabel}: </span>
            {error}
          </span>
        </p>
      )}
    </fieldset>
  );
}
