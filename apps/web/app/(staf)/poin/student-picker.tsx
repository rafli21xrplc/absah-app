'use client';

import { Avatar, Button, Chip, Field, Input, Spinner } from '@absah/ui';
import { useEffect, useState } from 'react';
import type { z } from 'zod';
import { api } from '@/lib/api';

export interface PickedStudent {
  enrollmentId: string;
  name: string;
  className: string;
}

/**
 * Finds a student by name (two letters or more) through a search endpoint the caller names. The picked student
 * is shown with a button to change; `onPick(null)` clears it. Enter picks the only result.
 */
export function StudentPicker<S extends z.ZodType<{ items: PickedStudent[] }>>({
  schoolId,
  path,
  schema,
  student,
  onPick,
  error,
}: {
  schoolId: string | null;
  path: string;
  schema: S;
  student: PickedStudent | null;
  onPick: (s: PickedStudent | null) => void;
  /** What is wrong with the choice, shown under the search box. */
  error?: string;
}) {
  const [query, setQuery] = useState('');
  // The answer is kept with the words it answers, so a slow reply to "ad" is never shown for "adi".
  const [found, setFound] = useState<{ q: string; items: PickedStudent[] } | null>(null);
  const q = query.trim();
  const searching = q.length >= 2;

  useEffect(() => {
    if (!schoolId || q.length < 2 || student) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api(`${path}?q=${encodeURIComponent(q)}`, schema, { schoolId, signal: controller.signal })
        .then((r) => setFound({ q, items: r.items }))
        .catch(() => undefined);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [schoolId, path, schema, q, student]);

  if (student) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-small font-semibold text-tinta">Siswa</span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-kontrol border border-garis-kuat bg-ubin p-2 pl-3">
          <Avatar name={student.name} seed={student.enrollmentId} size={36} />
          <span className="min-w-32 flex-1 font-semibold">{student.name}</span>
          <Chip square tone="papan">
            {student.className}
          </Chip>
          <Button variant="secondary" type="button" className="max-sm:w-full" onClick={() => onPick(null)}>
            Ganti siswa
          </Button>
        </div>
      </div>
    );
  }

  const items = found && found.q === q ? found.items : null;
  const pick = (s: PickedStudent) => {
    setQuery('');
    setFound(null);
    onPick(s);
  };
  return (
    <div className="flex flex-col gap-2">
      <Field label="Cari siswa" hint={searching ? undefined : 'Ketik minimal 2 huruf nama.'} error={error}>
        <Input
          type="search"
          className="w-full"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && items?.length === 1 && items[0]) {
              e.preventDefault();
              pick(items[0]);
            }
          }}
          placeholder="Nama siswa"
          autoComplete="off"
        />
      </Field>
      {searching && (
        <div aria-live="polite">
          {items === null ? (
            <p className="m-0 flex items-center gap-2 text-small text-tinta-muted">
              <Spinner size={16} /> Mencari…
            </p>
          ) : items.length === 0 ? (
            <p className="m-0 text-small text-tinta-muted">Tidak ada siswa aktif bernama “{q}”.</p>
          ) : (
            <ul aria-label="Hasil pencarian" className="m-0 flex list-none flex-col overflow-hidden rounded-kontrol border border-garis-kuat p-0">
              {items.map((s) => (
                <li key={s.enrollmentId} className="border-b border-garis last:border-b-0">
                  <button
                    type="button"
                    className="flex min-h-11 w-full cursor-pointer items-center gap-3 border-0 bg-kapur-raised px-3 py-2 text-left font-[inherit] text-isi text-tinta hover:bg-ubin"
                    onClick={() => pick(s)}
                  >
                    <Avatar name={s.name} seed={s.enrollmentId} size={30} />
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{s.name}</span>
                      <span className="text-tinta-muted"> · {s.className}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
