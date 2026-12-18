'use client';

import { ClassListItem } from '@absah/contracts';
import { Banner, Chip, EmptyState, Input, SegmentedControl, Select, Table, TableBody, TableHead, TableRow, Td, Th, fill, messages } from '@absah/ui';
import { useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { useWorkspace } from '@/lib/workspace';
import type { ScheduleData } from './page';

const t = messages.schedule;

/** Wali kelas per rombel; each change is saved at once. */
export function HomeroomTable({ data, canEdit, onSaved }: { data: ScheduleData; canEdit: boolean; onSaved: () => Promise<void> }) {
  const { schoolId } = useWorkspace();
  const [saving, setSaving] = useState<string | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'open'>('all');

  async function assign(classId: string, className: string, teacherId: string | null) {
    setSaving(classId);
    setStatus(null);
    try {
      const updated = await api(`/classes/${classId}`, ClassListItem, {
        method: 'PATCH',
        body: { homeroomTeacherId: teacherId },
        schoolId,
        idempotencyKey: newIdempotencyKey(),
      });
      setStatus({ ok: true, text: fill(t.homeroomDone, { name: className, teacher: updated.homeroomTeacher?.name ?? 'belum ditentukan' }) });
      await onSaved();
    } catch (err) {
      setStatus({ ok: false, text: err instanceof ApiError ? err.message : t.saveFailed });
    } finally {
      setSaving(null);
    }
  }

  const classes = data.classes.items;
  const missing = classes.filter((c) => !c.homeroomTeacher).length;
  const needle = query.trim().toLocaleLowerCase('id');
  const shown = classes.filter((c) => (filter === 'all' || !c.homeroomTeacher) && `${c.name} ${c.homeroomTeacher?.name ?? ''}`.toLocaleLowerCase('id').includes(needle));
  /** The other rombel of this rombel's wali kelas: allowed, but worth seeing. */
  const also = (c: ScheduleData['classes']['items'][number]) => classes.filter((o) => o.id !== c.id && c.homeroomTeacher && o.homeroomTeacher?.id === c.homeroomTeacher.id).map((o) => o.name);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-64">
            <Input type="search" aria-label={t.homeroomSearch} placeholder={t.homeroomSearch} value={query} onChange={(e) => setQuery(e.target.value)} className="w-full" />
          </div>
          <SegmentedControl
            label={t.homeroomFilter}
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: t.homeroomAll, count: classes.length },
              { value: 'open', label: t.homeroomOpen, count: missing },
            ]}
          />
        </div>
        <Chip tone={missing > 0 ? 'telat' : 'papan'}>{fill(t.homeroomFilled, { n: classes.length - missing, total: classes.length })}</Chip>
      </div>
      {status &&
        (status.ok ? (
          <p role="status" className="m-0 text-small font-semibold text-papan">
            {status.text}
          </p>
        ) : (
          <Banner kind="error">{status.text}</Banner>
        ))}
      {shown.length === 0 ? (
        <EmptyState kind="search" title={t.homeroomNone} />
      ) : (
        <Table caption={t.homeroomTable} className="min-w-96" dense>
          <TableHead>
            <TableRow>
              <Th>{t.homeroomClass}</Th>
              <Th>{t.homeroomStudents}</Th>
              <Th>{t.homeroomTeacher}</Th>
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map((c) => (
              <TableRow key={c.id}>
                <Th scope="row">
                  <Chip square tone="papan">
                    {c.name}
                  </Chip>
                </Th>
                <Td className="tabular-nums">{c.activeStudents}</Td>
                <Td>
                  <div className="flex flex-wrap items-center gap-3">
                    {canEdit ? (
                      <div className="w-full max-w-xs">
                        <Select aria-label={fill(t.homeroomOf, { name: c.name })} value={c.homeroomTeacher?.id ?? ''} disabled={saving === c.id} onChange={(e) => void assign(c.id, c.name, e.target.value || null)} className="w-full">
                          <option value="">{t.noTeacher}</option>
                          {data.teachers.map((tc) => (
                            <option key={tc.id} value={tc.id}>
                              {tc.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                    ) : (
                      <span className={c.homeroomTeacher ? undefined : 'text-tinta-muted'}>{c.homeroomTeacher?.name ?? t.noTeacher}</span>
                    )}
                    {also(c).length > 0 && <Chip tone="telat">{fill(t.homeroomAlso, { names: also(c).join(', ') })}</Chip>}
                  </div>
                </Td>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
