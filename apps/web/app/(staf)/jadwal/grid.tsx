'use client';

import { DAY_NAMES, ScheduleConflictDetail, ScheduleResponse, ScheduleSlot, Subject } from '@absah/contracts';
import { Banner, Button, Card, Chip, Drawer, EmptyState, ErrorState, Field, IconButton, Input, Select, SkeletonRows, WeekGrid, cx, fill, messages, tintClasses, type WeekGridRow } from '@absah/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { todayIn } from '@/lib/leave';
import { commonTime, subjectLoad, usualTeacher } from '@/lib/schedule-view';
import { useWorkspace } from '@/lib/workspace';
import type { ScheduleData } from './page';

const t = messages.schedule;
const dotted = (hhmm: string) => hhmm.replace(':', '.');
const range = (p: { startsAt: string; endsAt: string }) => `${dotted(p.startsAt)}–${dotted(p.endsAt)}`;

const Conflicts = z.object({ conflicts: z.array(ScheduleConflictDetail) });
const NEW_SUBJECT = '__new__';

/** "Pak Andi sudah mengajar VII A" / "2 siswa (ADI, BUDI) sudah ada pelajaran di Informatika A". */
export function conflictText(c: ScheduleConflictDetail): string {
  if (c.kind === 'teacher') return `${c.teacher ?? 'Guru ini'} sudah mengajar ${c.with} di jam ini.`;
  if (c.kind === 'owner') return `${c.with} sudah punya pelajaran di jam ini.`;
  const names = c.students.join(', ') + (c.studentCount > c.students.length ? `, dan ${c.studentCount - c.students.length} lainnya` : '');
  return `${c.studentCount} siswa (${names}) sudah ada pelajaran di ${c.with} pada jam ini.`;
}

interface Cell {
  owner: string;
  day: number;
  period: number;
}

/** What the drawer holds while it is open. */
interface Draft {
  subject: string;
  newName: string;
  teacher: string;
  /** The teacher was picked by hand, so choosing a mapel no longer suggests one. */
  teacherPicked: boolean;
  until: number;
}

/** "class:<id>" or "group:<id>": whose lessons the grid shows. */
export type Owner = `${'class' | 'group'}:${string}`;
const ownerOf = (value: Owner) => {
  const [type, id] = value.split(':') as ['class' | 'group', string];
  return { type, id };
};

/** The rombel and groups in the order of the picker; `wanted` (from the address bar) when it exists, else the first. */
export function pickOwner(data: ScheduleData, wanted: string | null): { owners: Owner[]; owner: Owner | null } {
  const owners: Owner[] = [...data.classes.items.map((c) => `class:${c.id}` as const), ...data.groups.map((g) => `group:${g.id}` as const)];
  return { owners, owner: owners.find((o) => o === wanted) ?? owners[0] ?? null };
}

/**
 * Weekly grid of one rombel or learning group (AKD-10): days across, jam down. A cell opens the lesson in a drawer, which can fill
 * several jam in a row; a clash is said in the drawer, in words, with who is already teaching. Not here because the server has no
 * endpoint: Terbitkan jadwal, Per guru, Per ruang.
 */
export function ScheduleGrid({
  data,
  canEdit,
  wanted,
  onOwner,
  onChanged,
}: {
  data: ScheduleData;
  canEdit: boolean;
  wanted: string | null;
  onOwner: (owner: Owner) => void;
  onChanged: () => Promise<void>;
}) {
  const { schoolId, me } = useWorkspace();
  const { owners, owner } = pickOwner(data, wanted);
  const [loaded, setLoaded] = useState<{ owner: Owner; slots: ScheduleSlot[] | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<Cell | null>(null);
  const [draft, setDraft] = useState<Draft>({ subject: '', newName: '', teacher: '', teacherPicked: false, until: 0 });
  const [error, setError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<ScheduleConflictDetail[]>([]);
  const [saved, setSaved] = useState<{ owner: Owner; text: string } | null>(null);
  const [partly, setPartly] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const actionKey = useRef<string | null>(null);

  useEffect(() => {
    if (!schoolId || !owner) return;
    let alive = true;
    const { type, id } = ownerOf(owner);
    api(`/schedule?${type === 'class' ? 'classId' : 'groupId'}=${id}`, ScheduleResponse, { schoolId })
      .then((r) => alive && setLoaded({ owner, slots: r.slots }))
      .catch(() => alive && setLoaded({ owner, slots: null }));
    return () => {
      alive = false;
    };
  }, [schoolId, owner, attempt]);

  const days = data.periods.days.filter((d) => d.periods.length > 0);
  if (days.length === 0) return <EmptyState kind="empty" title={t.noPeriods} />;
  if (!owner) return <EmptyState kind="empty" title={messages.classes.empty} />;

  // Lessons of another rombel are never shown under this name: until its own answer arrives, it is loading.
  const mine = loaded?.owner === owner ? loaded : null;
  const slots = mine?.slots ?? [];
  const cell = selected?.owner === owner ? selected : null;
  const at = (day: number, period: number) => slots.find((s) => s.day === day && s.period === period);
  const lesson = cell ? at(cell.day, cell.period) : undefined;
  const laterPeriods = cell ? (days.find((d) => d.day === cell.day)?.periods.filter((p) => p.number >= cell.period) ?? []) : [];
  const replaced = cell ? slots.filter((s) => s.day === cell.day && s.period > cell.period && s.period <= draft.until) : [];

  const numbers = [...new Set(days.flatMap((d) => d.periods.map((p) => p.number)))].sort((a, b) => a - b);
  const times = numbers.map((n) => commonTime(days.flatMap((d) => d.periods.filter((p) => p.number === n))));
  const rows: WeekGridRow[] = numbers.map((n, i) => {
    const time = times[i];
    const before = times[i - 1];
    return {
      number: n,
      ...(time ? { time: range(time) } : {}),
      ...(time && before && time.startsAt > before.endsAt ? { breakBefore: fill(t.breakRow, { from: dotted(before.endsAt), to: dotted(time.startsAt) }) } : {}),
      cells: days.map((d) => {
        const period = d.periods.find((p) => p.number === n);
        if (!period) return null;
        const s = at(d.day, n);
        return {
          time: range(period),
          ...(s ? { subject: s.subject.name, seed: s.subject.id } : {}),
          ...(s?.teacher ? { teacher: s.teacher.name } : {}),
          label: fill(t.cellOf, { day: DAY_NAMES[d.day] ?? '', n, subject: s ? s.subject.name : t.emptyCell }),
          selected: cell?.day === d.day && cell.period === n,
        };
      }),
    };
  });

  const total = days.reduce((sum, d) => sum + d.periods.length, 0);
  const filled = slots.filter((s) => days.some((d) => d.day === s.day && d.periods.some((p) => p.number === s.period))).length;
  const load = subjectLoad(slots);
  const noTeacher = slots.filter((s) => !s.teacher).length;
  // 1 = Senin, the same count as the API's school days.
  const weekday = (new Date(`${todayIn(me.schools.find((x) => x.id === schoolId)?.timezone ?? 'Asia/Jakarta')}T00:00:00Z`).getUTCDay() + 6) % 7 + 1;
  const todayIndex = days.findIndex((d) => d.day === weekday);

  const index = owners.indexOf(owner);
  const go = (to: number) => {
    const next = owners[to];
    if (next) onOwner(next);
  };

  function pick(dayIndex: number, period: number) {
    const day = days[dayIndex];
    if (!day || !owner) return;
    const current = at(day.day, period);
    actionKey.current = null;
    setSelected({ owner, day: day.day, period });
    setDraft({
      subject: current?.subject.id ?? (data.subjects.length > 0 ? '' : NEW_SUBJECT),
      newName: '',
      teacher: current?.teacher?.id ?? '',
      teacherPicked: Boolean(current?.teacher),
      until: period,
    });
    setError(null);
    setConflicts([]);
    setPartly([]);
    setSaved(null);
  }

  /** Another choice is another request: it gets a new idempotency key. */
  const change = (patch: Partial<Draft>) => {
    actionKey.current = null;
    setDraft((prev) => ({ ...prev, ...patch }));
  };
  const chooseSubject = (subject: string) => change({ subject, ...(draft.teacherPicked ? {} : { teacher: usualTeacher(slots, subject) ?? '' }) });

  async function run(action: (key: string) => Promise<void>) {
    actionKey.current ??= newIdempotencyKey(); // retries of the same click reuse the key
    setBusy(true);
    setError(null);
    setConflicts([]);
    setPartly([]);
    try {
      await action(actionKey.current);
      actionKey.current = null;
    } catch (err) {
      const details = err instanceof ApiError && err.code === 'SCHEDULE_CONFLICT' ? Conflicts.safeParse(err.body.details) : null;
      if (details?.success) setConflicts(details.data.conflicts);
      else setError(err instanceof ApiError ? err.message : t.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!cell) return;
    if (!draft.subject) return setError(t.subjectRequired);
    const { type: ownerType, id: ownerId } = ownerOf(owner);
    const wantedPeriods = laterPeriods.map((p) => p.number).filter((n) => n === cell.period || n <= draft.until);
    void run(async (key) => {
      let subjectId = draft.subject;
      let name = data.subjects.find((s) => s.id === subjectId)?.name ?? lesson?.subject.name ?? '';
      if (subjectId === NEW_SUBJECT) {
        const created = await api('/subjects', Subject, { method: 'POST', body: { name: draft.newName.trim() }, schoolId, idempotencyKey: `${key}-subject` });
        subjectId = created.id;
        name = created.name;
        await onChanged();
      }
      const done: number[] = [];
      try {
        for (const period of wantedPeriods) {
          const body = { ownerType, ownerId, day: cell.day, period, subjectId, teacherId: draft.teacher || null };
          const slot = await api('/schedule/slots', ScheduleSlot, { method: 'PUT', body, schoolId, idempotencyKey: period === cell.period ? key : `${key}-${period}` });
          setLoaded((prev) => (prev?.owner === owner ? { owner, slots: [...(prev.slots ?? []).filter((s) => !(s.day === slot.day && s.period === slot.period)), slot] } : prev));
          done.push(period);
        }
      } catch (err) {
        setPartly(done);
        throw err;
      }
      const day = DAY_NAMES[cell.day] ?? '';
      const last = done[done.length - 1] ?? cell.period;
      setSaved({ owner, text: done.length > 1 ? fill(t.savedRange, { day, from: cell.period, to: last, subject: name }) : fill(t.savedOne, { day, n: cell.period, subject: name }) });
      setSelected(null);
    });
  };

  const remove = () => {
    if (!lesson || !cell) return;
    void run(async (key) => {
      await api(`/schedule/slots/${lesson.id}`, z.null(), { method: 'DELETE', schoolId, idempotencyKey: `${key}-remove` });
      setLoaded((prev) => (prev?.owner === owner ? { owner, slots: (prev.slots ?? []).filter((s) => s.id !== lesson.id) } : prev));
      setSaved({ owner, text: fill(t.removed, { day: DAY_NAMES[cell.day] ?? '', n: cell.period }) });
      setSelected(null);
    });
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-end gap-1">
          <Field label={data.groups.length > 0 ? t.ownerOrGroupLabel : t.ownerLabel} className="w-60">
            <Select value={owner} onChange={(e) => onOwner(e.target.value as Owner)}>
              {data.classes.items.map((c) => (
                <option key={c.id} value={`class:${c.id}`}>
                  {c.name}
                </option>
              ))}
              {data.groups.length > 0 && (
                <optgroup label={t.groupsOptgroup}>
                  {data.groups.map((g) => (
                    <option key={g.id} value={`group:${g.id}`}>
                      {g.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
          </Field>
          <IconButton variant="secondary" className="lg:size-9" label={t.previousOwner} disabled={index <= 0} onClick={() => go(index - 1)} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
          <IconButton variant="secondary" className="lg:size-9" label={t.nextOwner} disabled={index >= owners.length - 1} onClick={() => go(index + 1)} icon={<ChevronRight strokeWidth={1.75} className="size-4" />} />
        </div>
        {mine?.slots && (
          <div className="flex flex-wrap gap-2">
            <Chip tone="papan">{fill(t.filledOf, { n: filled, total })}</Chip>
            <Chip>{fill(t.subjectCount, { n: load.length })}</Chip>
            {noTeacher > 0 && <Chip tone="telat">{fill(t.withoutTeacher, { n: noTeacher })}</Chip>}
          </div>
        )}
      </div>

      {saved?.owner === owner && (
        <p role="status" className="m-0 text-small font-semibold text-papan">
          {saved.text}
        </p>
      )}

      {!mine && <SkeletonRows count={6} />}
      {mine && !mine.slots && (
        <ErrorState
          title={t.slotsFailed}
          onRetry={() => {
            setLoaded(null);
            setAttempt((n) => n + 1);
          }}
        >
          {messages.data.loadFailedBody}
        </ErrorState>
      )}
      {mine?.slots && (
        <>
          {canEdit && <p className="m-0 text-small text-tinta-muted">{t.gridHint}</p>}
          <WeekGrid label={t.gridLabel} days={days.map((d) => DAY_NAMES[d.day] ?? '')} rows={rows} disabled={!canEdit} {...(todayIndex >= 0 ? { todayIndex } : {})} onPick={pick} />
          <Card as="section" aria-labelledby="beban-mapel" className="flex flex-col gap-3">
            <h2 id="beban-mapel" className="m-0 text-h2">
              {t.loadTitle}
            </h2>
            {load.length === 0 ? (
              <p className="m-0 text-small text-tinta-muted">{t.loadEmpty}</p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0 md:grid-cols-2 xl:grid-cols-3">
                {load.map((row) => (
                  <li key={row.id} className="flex items-center gap-3 rounded-ubin bg-ubin p-2">
                    <span className={cx('inline-flex h-9 min-w-14 shrink-0 items-center justify-center rounded-md px-2 text-mini font-bold tabular-nums', tintClasses(row.id))}>{fill(t.loadHours, { n: row.hours })}</span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-small font-bold">{row.name}</span>
                      <span className="truncate text-mini text-tinta-muted">{row.teachers.join(', ') || t.noTeacher}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      {canEdit && (
        <Drawer
          open={cell !== null}
          onOpenChange={(open) => !open && !busy && setSelected(null)}
          title={cell ? fill(t.drawerTitle, { day: DAY_NAMES[cell.day] ?? '', n: cell.period }) : t.drawerTitle}
          onSubmit={save}
          actions={
            <>
              {lesson && (
                <Button type="button" variant="secondary" disabled={busy} onClick={remove}>
                  {t.clear}
                </Button>
              )}
              <Button type="submit" loading={busy}>
                {t.save}
              </Button>
            </>
          }
        >
          {cell && (
            <>
              <Field label={t.subjectLabel}>
                <Select value={draft.subject} onChange={(e) => chooseSubject(e.target.value)}>
                  {data.subjects.length > 0 && <option value="">{t.pickSubject}</option>}
                  {data.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                  <option value={NEW_SUBJECT}>{t.newSubjectOption}</option>
                </Select>
              </Field>
              {draft.subject === NEW_SUBJECT && (
                <Field label={t.newSubjectLabel}>
                  <Input value={draft.newName} onChange={(e) => change({ newName: e.target.value })} required minLength={2} maxLength={80} autoComplete="off" />
                </Field>
              )}
              <Field label={t.teacherLabel}>
                <Select value={draft.teacher} onChange={(e) => change({ teacher: e.target.value, teacherPicked: true })}>
                  <option value="">{t.noTeacher}</option>
                  {data.teachers.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {tc.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {laterPeriods.length > 1 && (
                <Field label={t.untilLabel} hint={t.untilHint}>
                  <Select value={String(draft.until)} onChange={(e) => change({ until: Number(e.target.value) })}>
                    {laterPeriods.map((p) => (
                      <option key={p.number} value={p.number}>
                        {`${p.number} · ${range(p)}`}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              {replaced.length > 0 && (
                <Banner kind="info">{fill(t.replaces, { list: [...replaced].sort((a, b) => a.period - b.period).map((s) => fill(t.replacesItem, { n: s.period, subject: s.subject.name })).join(', ') })}</Banner>
              )}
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
          {partly.length > 0 && <p className="m-0 text-small text-tinta">{fill(t.partlySaved, { list: partly.join(', ') })}</p>}
          {error && (
            <p role="alert" className="m-0 text-body text-alpa">
              {error}
            </p>
          )}
        </Drawer>
      )}
    </section>
  );
}
