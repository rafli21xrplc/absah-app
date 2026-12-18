'use client';

import type { JournalEntry } from '@absah/contracts';
import { Card, Chip, EmptyState, Field, Input, SegmentedControl, Select, buttonStyles, cx } from '@absah/ui';
import Link from 'next/link';
import { useState } from 'react';
import { byDate, dayHeading, entryState, journalCounts, LESSON_FILLERS, type EntryState } from '@/lib/journal';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { ToolbarSearch } from '../rekap/parts';

const STATE_TEXT: Record<Exclude<EntryState, 'topic'>, string> = { noTopic: 'Diisi tanpa topik', open: 'Presensi belum diisi', missed: 'Tidak diisi' };

const FILTERS = {
  semua: { label: 'Semua jam', keep: () => true },
  belum: { label: 'Belum ada topik', keep: (e: JournalEntry) => !e.topic },
  ada: { label: 'Sudah ada topik', keep: (e: JournalEntry) => Boolean(e.topic) },
} as const;
type Filter = keyof typeof FILTERS;

function Line({ entry }: { entry: JournalEntry }) {
  const { me, hasRole } = useWorkspace();
  const state = entryState(entry);
  // A topic goes in with the attendance, so it can be added until the lesson is locked.
  const editable = (entry.status === 'open' || entry.status === 'submitted') && (entry.teacher?.id === me.user.id || hasRole(...LESSON_FILLERS));
  const action = state === 'topic' ? 'Ubah' : state === 'open' ? 'Isi presensi' : 'Tambah topik';
  const where = `${entry.className}${entry.period ? ` jam ${entry.period.number}` : ''}`;

  return (
    <li className="flex flex-col gap-2 border-t border-hairline py-3 first:border-t-0 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex shrink-0 items-baseline gap-2 sm:w-28 sm:flex-col sm:gap-0">
        <span className="text-body-strong">{entry.period ? `Jam ${entry.period.number}` : 'Tanpa jam'}</span>
        {entry.period && (
          <span className="text-mini tabular-nums text-tinta-muted">
            {entry.period.startsAt}–{entry.period.endsAt}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:w-72">
        <Chip square tone="papan">
          {entry.className}
        </Chip>
        <span className="text-small font-semibold">{entry.subject?.name ?? 'Tanpa mapel'}</span>
      </div>
      <p className={cx('m-0 min-w-0 flex-1 break-words text-body', state !== 'topic' && 'text-small', state === 'missed' ? 'font-semibold text-alpa' : state !== 'topic' && 'text-tinta-muted')}>
        {entry.topic ?? (state === 'topic' ? '' : STATE_TEXT[state])}
        {state === 'noTopic' && entry.status === 'locked' ? ', sudah dikunci' : ''}
      </p>
      {editable && (
        <Link className={cx(buttonStyles({ variant: state === 'topic' ? 'ghost' : 'secondary' }), 'self-start no-underline sm:self-auto')} href={`/sesi/${entry.sessionId}`} aria-label={`${action}: ${where}, ${dayHeading(entry.schoolDate)}`}>
          {action}
        </Link>
      )}
    </li>
  );
}

/** One teacher's month, newest day first. */
export function JournalEntries({ entries }: { entries: JournalEntry[] }) {
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');
  const classes = [...new Set(entries.map((e) => e.className))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  const rombel = classes.find((c) => c === params.get('rombel')) ?? '';
  const inClass = entries.filter((e) => !rombel || e.className === rombel);
  const filter: Filter = (Object.keys(FILTERS) as Filter[]).find((f) => f === params.get('tampil')) ?? 'semua';
  const needle = query.trim().toLocaleLowerCase('id');
  const days = byDate(inClass.filter((e) => FILTERS[filter].keep(e) && (!needle || `${e.topic ?? ''} ${e.subject?.name ?? ''}`.toLocaleLowerCase('id').includes(needle))));

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <ToolbarSearch>
          <Input type="search" className="w-full" aria-label="Cari topik atau mapel" placeholder="Cari topik atau mapel" value={query} onChange={(e) => setQuery(e.target.value)} />
        </ToolbarSearch>
        {classes.length > 1 && (
          <Field label="Rombel" className="w-48 [&>label]:sr-only">
            <Select value={rombel} onChange={(e) => setParams({ rombel: e.target.value || null })}>
              <option value="">Semua rombel</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <SegmentedControl
          label="Tampilkan"
          value={filter}
          onChange={(v) => setParams({ tampil: v === 'semua' ? null : v })}
          options={(Object.keys(FILTERS) as Filter[]).map((f) => ({ value: f, label: FILTERS[f].label, count: inClass.filter(FILTERS[f].keep).length }))}
        />
      </div>
      {days.length === 0 && <EmptyState kind="search" title="Tidak ada jam pelajaran yang cocok." />}
      {days.map((day) => {
        // The note speaks of the whole day, whatever the filter shows.
        const counts = journalCounts(inClass.filter((e) => e.schoolDate === day.date));
        return (
          <Card key={day.date} as="section" aria-labelledby={`hari-${day.date}`} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`hari-${day.date}`} className="m-0 text-body-strong">
                {dayHeading(day.date)}
              </h2>
              <span className="text-small text-tinta-muted">
                {counts.topic} dari {counts.total} jam ada topik
              </span>
            </div>
            <ul className="m-0 flex list-none flex-col p-0">
              {day.entries.map((e) => (
                <Line key={e.sessionId} entry={e} />
              ))}
            </ul>
          </Card>
        );
      })}
    </section>
  );
}
