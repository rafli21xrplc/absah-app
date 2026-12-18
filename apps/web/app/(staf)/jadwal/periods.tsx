'use client';

import { DAY_NAMES, SchedulePeriodsResponse } from '@absah/contracts';
import { Button, Card, DateInput, Field, IconButton, Input, cx, fill, messages } from '@absah/ui';
import { Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { periodIssues, toMinutes, type PeriodTime } from '@/lib/schedule-view';
import { useWorkspace } from '@/lib/workspace';

const t = messages.schedule;
const WEEK = [1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];

type Days = Record<number, PeriodTime[]>;

const toTime = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const dotted = (hhmm: string) => hhmm.replace(':', '.');
const requestDays = (days: Days) => WEEK.filter((d) => (days[d] ?? []).length > 0).map((day) => ({ day, periods: days[day] ?? [] }));

/** `count` back-to-back periods of `minutes` from `start`. */
export function generatePeriods(start: string, minutes: number, count: number): PeriodTime[] {
  return Array.from({ length: count }, (_, i) => ({
    number: i + 1,
    startsAt: toTime(toMinutes(start) + i * minutes),
    endsAt: toTime(toMinutes(start) + (i + 1) * minutes),
  }));
}

/** Jam pelajaran per weekday, one card a day. Saving replaces all days; a day without rows has no lessons. */
export function PeriodsEditor({ initial, canEdit, onSaved }: { initial: SchedulePeriodsResponse; canEdit: boolean; onSaved: () => Promise<void> }) {
  const { schoolId } = useWorkspace();
  const [stored, setStored] = useState<Days>(() => Object.fromEntries(initial.days.map((d) => [d.day, d.periods])));
  const [days, setDays] = useState<Days>(stored);
  const [start, setStart] = useState('07:00');
  const [minutes, setMinutes] = useState(40);
  const [count, setCount] = useState(8);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const saveKey = useRef<string | null>(null);
  const dirty = JSON.stringify(requestDays(days)) !== JSON.stringify(requestDays(stored));

  const edit = (next: Days) => {
    saveKey.current = null;
    setMessage(null);
    setDays((prev) => ({ ...prev, ...next }));
  };
  const fillWeekdays = () => edit(Object.fromEntries(WEEKDAYS.map((day) => [day, generatePeriods(start, minutes, count)])));
  const copyMonday = () => edit(Object.fromEntries(WEEKDAYS.slice(1).map((day) => [day, (days[1] ?? []).map((p) => ({ ...p }))])));

  async function save() {
    saveKey.current ??= newIdempotencyKey();
    setBusy(true);
    setMessage(null);
    try {
      await api('/schedule/periods', SchedulePeriodsResponse, { method: 'PUT', body: { days: requestDays(days) }, schoolId, idempotencyKey: saveKey.current });
      saveKey.current = null;
      setStored(days);
      setMessage({ ok: true, text: t.periodsSaved });
      await onSaved();
    } catch (err) {
      const details = err instanceof ApiError && Array.isArray(err.body.details) ? (err.body.details as { message?: string }[]) : [];
      const first = details.find((d) => typeof d.message === 'string')?.message;
      setMessage({ ok: false, text: first ?? (err instanceof ApiError ? err.message : t.saveFailed) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-4">
      {canEdit && (
        <Card as="section" aria-labelledby="isi-cepat" className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="isi-cepat" className="m-0 text-h2">
              {t.quickTitle}
            </h2>
            <p className="m-0 text-small text-tinta-muted">{t.quickHint}</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t.quickStart} className="w-40">
              <DateInput type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label={t.quickMinutes} className="w-32">
              <Input type="number" min={20} max={90} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
            </Field>
            <Field label={t.quickCount} className="w-32">
              <Input type="number" min={1} max={14} value={count} onChange={(e) => setCount(Number(e.target.value))} />
            </Field>
            <Button type="button" variant="secondary" onClick={fillWeekdays}>
              {t.quickFill}
            </Button>
            {(days[1] ?? []).length > 0 && (
              <Button type="button" variant="secondary" onClick={copyMonday}>
                {t.copyMonday}
              </Button>
            )}
          </div>
        </Card>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {WEEK.map((day) => {
          const rows = days[day] ?? [];
          const name = DAY_NAMES[day] ?? '';
          const issues = periodIssues(rows);
          const set = (i: number, patch: Partial<PeriodTime>) => edit({ [day]: rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
          const first = rows[0];
          const last = rows[rows.length - 1];
          return (
            <Card key={day} role="group" aria-labelledby={`hari-${day}`} className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 id={`hari-${day}`} className="m-0 text-body-strong">
                  {name}
                </h3>
                <span className="text-mini font-semibold text-tinta-muted">{first && last ? fill(t.daySummary, { n: rows.length, from: dotted(first.startsAt), to: dotted(last.endsAt) }) : t.dayEmpty}</span>
              </div>
              {rows.map((r, i) => {
                const previous = rows[i - 1];
                const gap = previous ? toMinutes(r.startsAt) - toMinutes(previous.endsAt) : 0;
                return (
                  <div key={i} className="flex flex-col gap-2">
                    {gap > 0 && <p className="m-0 rounded-ubin bg-ubin py-1 text-center text-mini font-semibold text-tinta-muted">{fill(t.gapMinutes, { n: gap })}</p>}
                    <div className="grid grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2">
                      <span className="text-small font-semibold text-tinta-muted">Jam {r.number}</span>
                      <DateInput type="time" className="w-full min-w-0" disabled={!canEdit} aria-label={`${name} jam ${r.number} mulai`} value={r.startsAt} onChange={(e) => set(i, { startsAt: e.target.value })} />
                      <DateInput type="time" className="w-full min-w-0" disabled={!canEdit} aria-label={`${name} jam ${r.number} selesai`} value={r.endsAt} onChange={(e) => set(i, { endsAt: e.target.value })} />
                      {canEdit && <IconButton className="lg:size-9" label={fill(t.removePeriod, { day: name, n: r.number })} icon={<Trash2 strokeWidth={1.75} className="size-4" />} onClick={() => edit({ [day]: rows.filter((_, j) => j !== i) })} />}
                    </div>
                    {issues[i] && (
                      <p role="alert" className="m-0 text-mini font-semibold text-alpa">
                        {issues[i]}
                      </p>
                    )}
                  </div>
                );
              })}
              {canEdit && (
                <Button
                  type="button"
                  variant="secondary"
                  className="self-start"
                  onClick={() => {
                    const startsAt = last ? last.endsAt : start;
                    edit({ [day]: [...rows, { number: (last?.number ?? 0) + 1, startsAt, endsAt: toTime(toMinutes(startsAt) + minutes) }] });
                  }}
                >
                  <Plus aria-hidden strokeWidth={2} className="size-4" /> {t.addPeriod}
                </Button>
              )}
            </Card>
          );
        })}
      </div>

      {message && (
        <p className={message.ok ? 'm-0 text-small font-semibold text-papan' : 'm-0 text-body text-alpa'} role={message.ok ? 'status' : 'alert'}>
          {message.text}
        </p>
      )}
      {canEdit && (
        // With unsaved changes it stays in reach at the bottom of the screen while the six days scroll; otherwise it covers nothing.
        <div className={cx('card-surface flex flex-wrap items-center justify-between gap-3 rounded-kartu border border-hairline bg-kapur-raised px-4 py-3', dirty && 'sticky bottom-3 z-30')}>
          <span className="text-small font-semibold text-tinta-muted">{dirty ? t.unsaved : t.noChanges}</span>
          <div className="flex flex-wrap gap-2">
            {dirty && (
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  saveKey.current = null;
                  setMessage(null);
                  setDays(stored);
                }}
              >
                {t.revert}
              </Button>
            )}
            <Button type="button" loading={busy} onClick={() => void save()}>
              {t.savePeriods}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
