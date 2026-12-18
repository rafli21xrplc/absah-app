'use client';

import { JournalResponse } from '@absah/contracts';
import { Banner, Button, DataHeader, DateInput, EmptyState, Field, IconButton, LoadingState, PageMain, Spinner, buttonStyles, cx } from '@absah/ui';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { byTeacher, JOURNAL_MANAGERS, journalCounts, monthFrom, monthIn, monthLabel, shiftMonth } from '@/lib/journal';
import { percent } from '@/lib/report';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { Figures } from '../rekap/parts';
import { useReport } from '../rekap/period';
import { useJournalDownload } from './download';
import { JournalEntries } from './entries';
import { NO_TEACHER, TeacherOverview } from './overview';

const number = (n: number) => n.toLocaleString('id-ID');

/**
 * Jurnal mengajar (PRS-09): the topics written when filling each lesson, for one month. A guru sees
 * their own; wakasek, kepsek and admin see every teacher first, then one teacher's lines (?guru=).
 */
function Jurnal() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const current = monthIn(timezone);
  const [params, setParams] = useUrlState();
  const month = monthFrom(params.get('bulan'), current);
  const { data, error } = useReport(`/teaching-journal?month=${month}`, JournalResponse);
  const { download, downloading, failed } = useJournalDownload(month);
  const manager = hasRole(...JOURNAL_MANAGERS);

  const teachers = byTeacher(data?.entries ?? []);
  const wanted = manager ? params.get('guru') : null;
  const index = wanted ? teachers.findIndex((t) => (t.teacher?.id ?? 'none') === wanted) : -1;
  // A guru gets only their own lines from the API; a manager picks one teacher.
  const person = manager ? teachers[index] : teachers[0];
  const overview = manager && !wanted;
  const entries = overview ? (data?.entries ?? []) : (person?.entries ?? []);
  const counts = journalCounts(entries);
  const personName = person ? person.teacher?.name || NO_TEACHER : null;

  const hrefOf = (teacher: string | null) => {
    const next = new URLSearchParams();
    if (month !== current) next.set('bulan', month);
    if (teacher) next.set('guru', teacher);
    const query = next.toString();
    return query ? `/jurnal?${query}` : '/jurnal';
  };
  const goMonth = (next: string) => setParams({ bulan: next === current ? null : next });
  const goTeacher = (offset: -1 | 1) => {
    const next = teachers[index + offset];
    if (next) setParams({ guru: next.teacher?.id ?? 'none', rombel: null });
  };

  const subtitle = [monthLabel(month), data ? `${number(counts.topic)} dari ${number(counts.total)} jam pelajaran sudah ada topiknya` : null].filter(Boolean).join(' · ');
  const own = teachers.find((t) => t.teacher?.id === me.user.id);

  return (
    <PageMain width="full">
      <div className="flex flex-col gap-2">
        {wanted && (
          <Link className="self-start text-small font-semibold text-tinta-muted no-underline hover:text-papan" href={hrefOf(null)}>
            ← Semua guru
          </Link>
        )}
        <DataHeader
          title={manager && wanted && personName ? `Jurnal ${personName}` : 'Jurnal mengajar'}
          subtitle={subtitle}
          actions={
            !overview && person?.teacher ? (
              <Button disabled={downloading !== null} onClick={() => download(person.teacher?.id ?? '')}>
                {downloading ? <Spinner size={16} /> : <Download aria-hidden strokeWidth={1.75} className="size-4" />}
                {downloading ? 'Menyiapkan…' : 'Unduh Excel'}
              </Button>
            ) : overview && own ? (
              <Link className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')} href={hrefOf(me.user.id)}>
                Jurnal saya
              </Link>
            ) : undefined
          }
        />
      </div>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Bulan" className="w-52">
            <DateInput type="month" value={month} max={current} onChange={(e) => e.target.value && goMonth(monthFrom(e.target.value, current))} />
          </Field>
          <IconButton variant="secondary" className="lg:size-9" label="Bulan sebelumnya" onClick={() => goMonth(shiftMonth(month, -1))} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
          <IconButton variant="secondary" className="lg:size-9" label="Bulan berikutnya" disabled={month >= current} onClick={() => goMonth(shiftMonth(month, 1))} icon={<ChevronRight strokeWidth={1.75} className="size-4" />} />
          {month !== current && (
            <Button variant="secondary" onClick={() => goMonth(current)}>
              Bulan ini
            </Button>
          )}
        </div>
        {manager && index >= 0 && (
          <div className="flex items-center gap-2">
            <IconButton variant="secondary" className="lg:size-9" label="Guru sebelumnya" disabled={index <= 0} onClick={() => goTeacher(-1)} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
            <span className="text-small text-tinta-muted">
              Guru {index + 1} dari {teachers.length}
            </span>
            <IconButton variant="secondary" className="lg:size-9" label="Guru berikutnya" disabled={index >= teachers.length - 1} onClick={() => goTeacher(1)} icon={<ChevronRight strokeWidth={1.75} className="size-4" />} />
          </div>
        )}
      </div>

      {error && <Banner kind="error">{error}</Banner>}
      {failed && <Banner kind="error">Berkas tidak bisa diunduh. Coba lagi.</Banner>}
      {!data && !error && <LoadingState variant="table" />}

      {data && entries.length === 0 && (
        <EmptyState
          kind="empty"
          title={wanted ? 'Guru ini tidak punya jam pelajaran pada bulan ini.' : 'Belum ada jam pelajaran pada bulan ini.'}
          action={
            <Button variant="secondary" onClick={() => goMonth(shiftMonth(month, -1))}>
              Lihat bulan sebelumnya
            </Button>
          }
        />
      )}

      {data && entries.length > 0 && (
        <>
          {/* On a phone the subtitle and the filter carry these counts, and the lines should be in view. */}
          <div className="hidden md:block">
            <Figures
              label="Ringkasan jurnal"
              figures={[
                { label: 'Ada topik', value: percent(counts.rate), note: `${number(counts.topic)} dari ${number(counts.total)} jam`, tone: 'papan' },
                { label: 'Diisi tanpa topik', value: number(counts.noTopic), note: `dari ${number(counts.total)} jam`, tone: 'telat' },
                { label: 'Tidak diisi', value: number(counts.missed), note: `dari ${number(counts.total)} jam`, tone: 'alpa' },
                { label: 'Belum diisi', value: number(counts.open), note: 'masih bisa diisi' },
              ]}
            />
          </div>
          {overview ? (
            <TeacherOverview entries={entries} hrefOf={hrefOf} onDownload={download} downloading={downloading} />
          ) : (
            <JournalEntries key={`${month}:${person?.teacher?.id ?? 'none'}`} entries={entries} />
          )}
          <p className="m-0 text-small text-tinta-muted">Topik ditulis di kotak &quot;Topik hari ini&quot; saat mengirim presensi, dan bisa diubah sampai sesinya dikunci.</p>
        </>
      )}
    </PageMain>
  );
}

export default function JurnalPage() {
  return (
    <Suspense>
      <Jurnal />
    </Suspense>
  );
}
