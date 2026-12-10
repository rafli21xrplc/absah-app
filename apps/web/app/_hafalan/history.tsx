'use client';

import { MemorizationLogList, surahLabel } from '@absah/contracts';
import { Banner, Chip, cx, EmptyState, LoadingState } from '@absah/ui';
import { BookOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { memorizationSummary } from '@/lib/memorization';

const dayLabel = (date: string) => new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${date}T00:00:00Z`));

/** Setoran hafalan of one student, newest first (KEG-03); shared by staff and portal. reload bumps to refetch. */
export function HafalanHistory({ schoolId, studentId, reload = 0, className }: { schoolId: string; studentId: string; reload?: number; className?: string }) {
  const [list, setList] = useState<MemorizationLogList | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api(`/memorization-logs?studentId=${studentId}`, MemorizationLogList, { schoolId })
      .then(setList)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat hafalan.'));
  }, [schoolId, studentId, reload]);

  if (error) return <Banner kind="error">{error}</Banner>;
  // Another student's answer is not shown while the new one loads.
  if (!list || list.studentId !== studentId) return <LoadingState variant="rows" label="Memuat riwayat hafalan" />;
  const first = list.name.split(/\s+/)[0] ?? list.name;
  const sum = memorizationSummary(list.items);
  return (
    <section className={cx('flex min-w-0 flex-col gap-3', className)} aria-label={`Hafalan ${first}`}>
      <h2 className="m-0 text-body-strong">Hafalan {first}</h2>
      {list.items.length === 0 ? (
        <EmptyState bare headingLevel="p" kind="empty" icon={BookOpen} title="Belum ada setoran." />
      ) : (
        <>
          <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ['Setoran', String(sum.count)],
              ['Surah', String(sum.surahs)],
              ['Ayat', String(sum.ayat)],
              ['Rata-rata nilai', sum.averageScore === null ? '–' : sum.averageScore.toLocaleString('id-ID')],
            ].map(([label, value]) => (
              <div key={label} className="rounded-ubin bg-ubin px-3 py-2">
                <dt className="text-small text-tinta-muted">{label}</dt>
                <dd className="m-0 text-h2 tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {list.items.map((l) => (
              <li key={l.id} className="flex flex-col gap-1 rounded-ubin border border-hairline p-3">
                <span className="flex flex-wrap items-center gap-2">
                  <strong>{surahLabel(l.surah, l.ayatFrom, l.ayatTo)}</strong>
                  {l.juz ? <Chip square>juz {l.juz}</Chip> : null}
                  {l.score !== null ? <Chip tone={l.score >= 75 ? 'hadir' : 'telat'}>nilai {l.score}</Chip> : null}
                </span>
                <span className="text-small text-tinta-muted">
                  {dayLabel(l.date)}
                  {l.listener ? ` · disimak ${l.listener.name}` : ''}
                </span>
                {l.note ? <span className="text-isi">{l.note}</span> : null}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
