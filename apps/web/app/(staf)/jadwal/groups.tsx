'use client';

import { LearningGroup, LearningGroupDetail, ScheduleConflictDetail, StudentList, type LearningGroupDetail as Detail } from '@absah/contracts';
import { Banner, Button, Card, Chip, EmptyState, Field, IconButton, Input, LoadingState, Select, Table, TableBody, TableHead, TableRow, Td, Th, cx, fill, messages } from '@absah/ui';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { useWorkspace } from '@/lib/workspace';
import { conflictText } from './grid';
import type { ScheduleData } from './page';

const t = messages.schedule;
const Conflicts = z.object({ conflicts: z.array(ScheduleConflictDetail) });
type Member = Detail['members'][number];

/** Members of one group: tick students per rombel, save the whole list (PUT replaces it). */
function MembersEditor({ groupId, data, canEdit, onSaved }: { groupId: string; data: ScheduleData; canEdit: boolean; onSaved: () => Promise<void> }) {
  const { schoolId } = useWorkspace();
  const [group, setGroup] = useState<Detail | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [classId, setClassId] = useState('');
  const [roster, setRoster] = useState<{ classId: string; items: Member[] } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [conflicts, setConflicts] = useState<ScheduleConflictDetail[]>([]);
  const [busy, setBusy] = useState(false);
  const key = useRef<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    api(`/learning-groups/${groupId}`, LearningGroupDetail, { schoolId })
      .then((g) => {
        setGroup(g);
        setMembers(g.members);
      })
      .catch(() => setMessage({ ok: false, text: t.membersFailed }));
  }, [schoolId, groupId]);

  useEffect(() => {
    if (!schoolId || !classId) return;
    let alive = true;
    api(`/students?classId=${classId}&limit=100`, StudentList, { schoolId })
      .then((l) => alive && setRoster({ classId, items: l.items.flatMap((s) => (s.enrollment ? [{ enrollmentId: s.enrollment.id, studentId: s.id, name: s.name, className: s.enrollment.className }] : [])) }))
      .catch(() => alive && setMessage({ ok: false, text: t.rosterFailed }));
    return () => {
      alive = false;
    };
  }, [schoolId, classId]);

  const change = (next: (prev: Member[]) => Member[]) => {
    key.current = null; // another list = another request
    setMessage(null);
    setMembers(next);
  };
  const toggle = (m: Member, on: boolean) => change((prev) => (on ? [...prev, m] : prev.filter((x) => x.enrollmentId !== m.enrollmentId)));

  async function save() {
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setMessage(null);
    setConflicts([]);
    try {
      await api(`/learning-groups/${groupId}/members`, LearningGroupDetail, { method: 'PUT', schoolId, idempotencyKey: key.current, body: { enrollmentIds: members.map((m) => m.enrollmentId) } });
      key.current = null;
      setMessage({ ok: true, text: fill(t.membersSaved, { n: members.length }) });
      await onSaved();
    } catch (err) {
      const details = err instanceof ApiError && err.code === 'SCHEDULE_CONFLICT' ? Conflicts.safeParse(err.body.details) : null;
      if (details?.success) setConflicts(details.data.conflicts);
      else setMessage({ ok: false, text: err instanceof ApiError ? err.message : t.saveFailed });
    } finally {
      setBusy(false);
    }
  }

  if (!group) return message ? <Banner kind="error">{message.text}</Banner> : <LoadingState />;
  const chosen = new Set(members.map((m) => m.enrollmentId));
  const list = roster?.classId === classId ? roster.items : null;
  const rest = list?.filter((m) => !chosen.has(m.enrollmentId)) ?? [];
  return (
    <Card as="section" aria-label={`Anggota ${group.name}`} className="flex flex-col gap-4">
      <h2 className="m-0 text-h2">{fill(t.membersTitle, { name: group.name, n: members.length })}</h2>
      {members.length === 0 ? (
        <p className="m-0 text-small text-tinta-muted">{t.noMembers}</p>
      ) : (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {members.map((m) => (
            <li key={m.enrollmentId} className="flex items-center gap-2 rounded-full bg-ubin py-1 pl-3 pr-1 text-small">
              <span className="font-semibold">{m.name}</span>
              <span className="text-mini text-tinta-muted">{m.className}</span>
              {canEdit && <IconButton className="size-8 rounded-full" label={`Keluarkan ${m.name}`} icon={<X strokeWidth={2} className="size-3" />} onClick={() => toggle(m, false)} />}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t.addFromClass} className="w-60">
              <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">{t.pickClass}</option>
                {data.classes.items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            {rest.length > 0 && (
              <Button type="button" variant="secondary" onClick={() => change((prev) => [...prev, ...rest])}>
                {fill(t.addAll, { n: rest.length })}
              </Button>
            )}
          </div>
          {classId && !list && <LoadingState />}
          {list && (
            <fieldset className="m-0 min-w-0 border-0 p-0">
              <legend className="sr-only">{t.classRoster}</legend>
              <div className="grid gap-1 md:grid-cols-2 xl:grid-cols-3">
                {list.map((m) => (
                  <label key={m.enrollmentId} className={cx('flex min-h-11 cursor-pointer items-center gap-3 rounded-ubin px-3 text-small', chosen.has(m.enrollmentId) ? 'bg-papan-soft font-semibold' : 'bg-ubin')}>
                    <input type="checkbox" className="m-0 size-4 accent-papan" checked={chosen.has(m.enrollmentId)} onChange={(e) => toggle(m, e.target.checked)} />
                    {m.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <Button className="self-start" onClick={() => void save()} loading={busy}>
            {t.saveMembers}
          </Button>
        </>
      )}
      {conflicts.length > 0 && (
        <div role="alert" className="flex flex-col gap-1 rounded-md border border-alpa bg-alpa-soft p-3 text-body text-tinta">
          <p className="m-0 text-body-strong">{t.conflictTitle}</p>
          <ul className="m-0 pl-5">
            {conflicts.map((c, i) => (
              <li key={i}>{conflictText(c)}</li>
            ))}
          </ul>
        </div>
      )}
      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={cx('m-0 text-small font-semibold', message.ok ? 'text-papan' : 'text-alpa')}>
          {message.text}
        </p>
      )}
    </Card>
  );
}

/** Kelompok belajar (AKD-10): mapel pilihan or moving class across rombel; lessons go in the grid. */
export function GroupsTab({ data, canEdit, onChanged }: { data: ScheduleData; canEdit: boolean; onChanged: () => Promise<void> }) {
  const { schoolId } = useWorkspace();
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const key = useRef<string | null>(null);

  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    const body = { name: String(form.get('name') ?? '').trim(), subjectId: String(form.get('subject') ?? ''), teacherId: String(form.get('teacher') ?? '') || null };
    api('/learning-groups', LearningGroup, { method: 'POST', schoolId, idempotencyKey: key.current, body })
      .then(async (g) => {
        key.current = null;
        formEl.reset();
        await onChanged();
        setOpen(g.id);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : t.saveFailed))
      .finally(() => setBusy(false));
  };

  return (
    <section className="flex flex-col gap-4">
      <p className="m-0 text-small text-tinta-muted">{t.groupsNote}</p>
      <div className={cx('grid items-start gap-4', canEdit && 'xl:grid-cols-[minmax(0,1fr)_22rem]')}>
        <div className="flex min-w-0 flex-col gap-4">
          {data.groups.length === 0 ? (
            <EmptyState kind="empty" title={t.groupsEmpty} />
          ) : (
            <Table caption={t.tabGroups} dense>
              <TableHead>
                <TableRow>
                  <Th>{t.groupColName}</Th>
                  <Th>{t.subjectLabel}</Th>
                  <Th>{t.teacherLabel}</Th>
                  <Th>{t.groupColMembers}</Th>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.groups.map((g) => (
                  <TableRow key={g.id}>
                    <Th scope="row">
                      <Button type="button" variant="secondary" size="36" aria-pressed={open === g.id} onClick={() => setOpen(g.id)}>
                        {g.name}
                      </Button>
                    </Th>
                    <Td>{g.subject.name}</Td>
                    <Td>{g.teacher?.name ?? <span className="text-tinta-muted">{t.noTeacher}</span>}</Td>
                    <Td>
                      <Chip>{g.memberCount}</Chip>
                    </Td>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {open && <MembersEditor key={open} groupId={open} data={data} canEdit={canEdit} onSaved={onChanged} />}
        </div>
        {canEdit && (
          <Card>
            <form className="flex flex-col gap-3" onSubmit={create} onChange={() => (key.current = null)} aria-label={t.newGroup}>
              <h2 className="m-0 text-h2">{t.newGroup}</h2>
              <Field label={t.groupName}>
                <Input name="name" required minLength={2} maxLength={80} placeholder="Fisika A" />
              </Field>
              <Field label={t.subjectLabel}>
                <Select name="subject" required>
                  {data.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t.teacherLabel}>
                <Select name="teacher">
                  <option value="">{t.noTeacher}</option>
                  {data.teachers.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {tc.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {data.subjects.length === 0 && <p className="m-0 text-small text-tinta-muted">{t.groupsNeedSubject}</p>}
              <Button variant="stabilo" type="submit" loading={busy} disabled={data.subjects.length === 0}>
                {t.createGroup}
              </Button>
              {error && (
                <p role="alert" className="m-0 text-body text-alpa">
                  {error}
                </p>
              )}
            </form>
          </Card>
        )}
      </div>
    </section>
  );
}
