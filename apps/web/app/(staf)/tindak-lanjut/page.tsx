'use client';

import { FollowupTask, FollowupTaskList, type FollowupStatus } from '@absah/contracts';
import { Avatar, Banner, Button, Card, Chip, DataHeader, Dialog, EmptyState, Field, LoadingState, PageMain, SegmentedControl, Textarea, Input } from '@absah/ui';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { ago } from '@/lib/corrections';
import { countTasks, groupTasks, matchesTask, type TaskGroup } from '@/lib/followups';
import { FOLLOWUP_CLOSERS, POINT_PROFILE_READERS } from '@/lib/ksw';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { ToolbarSearch } from '../rekap/parts';

const VIEWS = ['open', 'done'] as const satisfies readonly FollowupStatus[];
const VIEW_LABELS: Record<FollowupStatus, string> = { open: 'Belum selesai', done: 'Selesai' };

const plural = (n: number) => `${n} tugas`;

/** Tugas tindak lanjut (KSW-03): made when a student's pelanggaran points cross a threshold; the wali kelas or BK closes it. */
function TindakLanjut() {
  const { schoolId, hasRole } = useWorkspace();
  const closer = hasRole(...FOLLOWUP_CLOSERS);
  const profiles = hasRole(...POINT_PROFILE_READERS);
  const [params, setParams] = useUrlState();
  const view: FollowupStatus = VIEWS.find((v) => v === params.get('tampil')) ?? 'open';
  const [query, setQuery] = useState('');
  const [tasks, setTasks] = useState<FollowupTask[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [closing, setClosing] = useState<FollowupTask[] | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());

  // One list serves the switch's counts and both views: the API caps it at 200 per status.
  const load = useCallback(() => {
    if (!schoolId) return;
    api('/followup-tasks', FollowupTaskList, { schoolId })
      .then((r) => {
        setTasks(r.items);
        setError(null);
      })
      .catch(() => setError('Tidak bisa memuat tugas tindak lanjut.'));
  }, [schoolId]);
  useEffect(load, [load]);

  async function complete(list: FollowupTask[]) {
    setBusy(true);
    setError(null);
    setDone(null);
    let finished = 0;
    let conflict = false;
    try {
      for (const task of list) {
        try {
          await api(`/followup-tasks/${task.id}/complete`, FollowupTask, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body: note.trim() ? { note } : {} });
          finished += 1;
        } catch (err) {
          if (!(err instanceof ApiError && err.status === 409)) throw err;
          conflict = true;
        }
      }
      setDone(`${plural(finished)} ditandai selesai.${conflict ? ' Sisanya sudah selesai lebih dulu.' : ''}`);
      setClosing(null);
      setNote('');
    } catch {
      setError(finished > 0 ? `${plural(finished)} tersimpan, sisanya belum. Periksa sinyal, lalu coba lagi.` : 'Belum tersimpan. Periksa sinyal, lalu kirim lagi.');
      setClosing(null);
    } finally {
      setBusy(false);
      load();
    }
  }

  const counts = { open: countTasks(tasks ?? [], 'open'), done: countTasks(tasks ?? [], 'done') };
  const groups = groupTasks(tasks ?? [], view).filter((g) => matchesTask(g, query));
  const open = (list: FollowupTask[]) => {
    setNote('');
    setClosing(list);
  };

  return (
    <PageMain width="full">
      <DataHeader title="Tugas tindak lanjut" subtitle="Siswa yang poin pelanggarannya mencapai ambang. Selesaikan setelah tindakannya dilakukan." />
      <div className="flex flex-wrap items-center gap-3">
        <ToolbarSearch>
          <Input type="search" className="w-full" aria-label="Cari siswa" placeholder="Cari siswa atau tindakan" value={query} onChange={(e) => setQuery(e.target.value)} />
        </ToolbarSearch>
        <SegmentedControl
          label="Tampilkan"
          value={view}
          onChange={(v) => setParams({ tampil: v === 'open' ? null : v })}
          options={VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v], count: tasks ? counts[v].tasks : undefined }))}
        />
      </div>
      {done && (
        <Banner kind="info" title="Tersimpan">
          {done}
        </Banner>
      )}
      {error && <Banner kind="error">{error}</Banner>}
      {!tasks && !error && <LoadingState variant="cards" />}
      {tasks &&
        (groups.length === 0 ? (
          query.trim() ? (
            <EmptyState kind="search" title="Tidak ada tugas yang cocok." />
          ) : (
            <EmptyState kind="done" title={view === 'open' ? 'Tidak ada tugas yang menunggu.' : 'Belum ada tugas selesai.'}>
              {view === 'open' ? 'Tugas baru muncul saat poin pelanggaran seorang siswa mencapai ambang.' : undefined}
            </EmptyState>
          )
        ) : (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-small text-tinta-muted">
              {plural(groups.reduce((n, g) => n + g.tasks.length, 0))} untuk {groups.length} siswa
              {view === 'open' && groups.length > 1 ? ', yang paling berat di atas' : ''}.
            </p>
            {groups.map((g) => (
              <StudentTasks key={g.student.enrollmentId} group={g} view={view} now={now} closer={closer} profile={profiles} onClose={open} />
            ))}
          </div>
        ))}

      <Dialog
        open={closing !== null}
        onOpenChange={(o) => !o && setClosing(null)}
        title={closing && closing.length > 1 ? `Selesaikan ${plural(closing.length)}` : `Selesaikan: ${closing?.[0]?.label ?? ''}`}
        description={closing?.[0] ? `${closing[0].student.name}. Tulis apa yang sudah dilakukan${closing.length > 1 ? '; catatan yang sama dipakai untuk semua tugas ini' : ''}.` : undefined}
        actions={
          <Button loading={busy} onClick={() => void complete(closing ?? [])}>
            Tandai selesai
          </Button>
        }
      >
        <Field label="Yang sudah dilakukan" optional>
          <Textarea value={note} maxLength={500} rows={3} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </Dialog>
    </PageMain>
  );
}

function StudentTasks({ group, view, now, closer, profile, onClose }: { group: TaskGroup; view: FollowupStatus; now: number; closer: boolean; profile: boolean; onClose: (tasks: FollowupTask[]) => void }) {
  const { student, tasks, points } = group;
  return (
    <Card as="article" aria-label={`Tugas ${student.name}`} className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center gap-3">
        <Avatar name={student.name} seed={student.enrollmentId} size={36} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="m-0 text-isi-strong">{profile ? <Link href={`/poin/${student.enrollmentId}`}>{student.name}</Link> : student.name}</h2>
          <p className="m-0 flex flex-wrap items-center gap-2 text-small text-tinta-muted">
            <Chip square tone="papan">
              {student.className}
            </Chip>
            {points} poin pelanggaran
          </p>
        </div>
        {view === 'open' && closer && tasks.length > 1 && (
          <Button variant="secondary" className="max-sm:w-full" onClick={() => onClose(tasks)}>
            Selesaikan semua ({tasks.length})
          </Button>
        )}
      </header>
      <ul className="m-0 flex list-none flex-col divide-y divide-garis p-0">
        {tasks.map((t) => (
          <li key={t.id} aria-label={`${student.name} ${t.label}`} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone={t.status === 'done' ? 'hadir' : 'telat'}>{t.label}</Chip>
                <span className="text-small text-tinta-muted">ambang {t.minPoints} poin</span>
              </div>
              <p className="m-0 text-isi">{t.action}</p>
              <p className="m-0 text-small text-tinta-muted">
                {t.status === 'done' ? (
                  <>
                    Selesai oleh {t.completedBy?.name ?? '—'}
                    {t.completedAt ? `, ${ago(t.completedAt, now)}` : ''}
                    {t.note ? ` · ${t.note}` : ''}
                  </>
                ) : (
                  <>Muncul {ago(t.createdAt, now)}</>
                )}
              </p>
            </div>
            {t.status === 'open' && closer && (
              <Button variant="outline" onClick={() => onClose([t])}>
                Selesaikan
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function TindakLanjutPage() {
  return (
    <IfCap
      name="student.points"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Poin kesiswaan belum diaktifkan." />
        </PageMain>
      }
    >
      <Suspense>
        <TindakLanjut />
      </Suspense>
    </IfCap>
  );
}
