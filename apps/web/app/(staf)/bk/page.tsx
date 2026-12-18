'use client';

import { CounselingNote, CounselingNoteList } from '@absah/contracts';
import { Banner, DataHeader, EmptyState, Input, LoadingState, PageMain, SegmentedControl } from '@absah/ui';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { countFollowUps, FOLLOW_UP_VIEWS, matchesNote, viewNotes, type FollowUpView } from '@/lib/counseling';
import { BK_WRITERS } from '@/lib/ksw';
import { todayIn } from '@/lib/leave';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { ToolbarSearch } from '../rekap/parts';
import { NewNote } from './new-note';
import { NoteCard } from './note-card';

const VIEW_LABELS: Record<FollowUpView, string> = { planned: 'Perlu tindak lanjut', done: 'Selesai', all: 'Semua' };
const EMPTY: Record<FollowUpView, string> = { planned: 'Tidak ada tindak lanjut yang menunggu.', done: 'Belum ada tindak lanjut yang selesai.', all: 'Belum ada catatan.' };

/** Catatan BK (KSW-05): the guru BK writes and follows up, the admin reads. Notes are the most private data of the school. */
function Bk() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timezone);
  const writer = hasRole(...BK_WRITERS);
  const [params, setParams] = useUrlState();
  const view: FollowUpView = FOLLOW_UP_VIEWS.find((v) => v === params.get('tampil')) ?? 'planned';
  // What is typed to search is the content of private notes: it stays in this page, never in the address.
  const [query, setQuery] = useState('');
  const [notes, setNotes] = useState<CounselingNote[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [completing, setCompleting] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  // One read serves the switch's counts and every view (each read of the notes is audited, so views must not each ask again).
  const load = useCallback(() => {
    if (!schoolId) return;
    api('/counseling-notes', CounselingNoteList, { schoolId })
      .then((r) => {
        setNotes(r.items);
        setError(null);
      })
      .catch(() => setError('Tidak bisa memuat catatan BK.'));
  }, [schoolId]);
  useEffect(load, [load]);

  async function complete(note: CounselingNote) {
    setError(null);
    setCompleting(note.id);
    try {
      await api(`/counseling-notes/${note.id}/complete`, CounselingNote, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body: {} });
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 409)) setError('Belum tersimpan. Periksa sinyal, lalu kirim lagi.');
    }
    setCompleting(null);
    load();
  }

  const counts = countFollowUps(notes ?? []);
  const rows = viewNotes(notes ?? [], view).filter((n) => matchesNote(n, query));

  return (
    <PageMain width="full">
      <DataHeader title="Catatan BK" subtitle="Hanya guru BK dan admin yang bisa membuka catatan ini. Isinya tidak pernah dikirim ke orang tua atau dicatat di tempat lain." />
      <div className={writer ? 'grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start' : 'flex flex-col gap-4'}>
        {writer && (
          <NewNote
            schoolId={schoolId}
            today={today}
            onDone={(name) => {
              setSaved(name);
              load();
            }}
          />
        )}
        <section className="flex min-w-0 flex-col gap-3" aria-label="Daftar catatan">
          {saved && (
            <Banner kind="info" title="Tersimpan">
              Catatan untuk {saved} sudah disimpan.
            </Banner>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <ToolbarSearch>
              <Input type="search" className="w-full" aria-label="Cari catatan" placeholder="Cari siswa atau isi catatan" value={query} onChange={(e) => setQuery(e.target.value)} />
            </ToolbarSearch>
            <SegmentedControl
              label="Tampilkan"
              value={view}
              onChange={(v) => setParams({ tampil: v === 'planned' ? null : v })}
              options={FOLLOW_UP_VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v], count: notes ? counts[v] : undefined }))}
            />
          </div>
          {error && <Banner kind="error">{error}</Banner>}
          {!notes && !error && <LoadingState variant="cards" />}
          {notes &&
            (rows.length === 0 ? (
              query.trim() ? (
                <EmptyState kind="search" title="Tidak ada catatan yang cocok." />
              ) : (
                <EmptyState kind={view === 'all' ? 'empty' : 'done'} title={EMPTY[view]} />
              )
            ) : (
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {rows.map((n) => (
                  <NoteCard key={n.id} note={n} today={today} timezone={timezone} now={now} canComplete={writer} completing={completing === n.id} onComplete={() => void complete(n)} />
                ))}
              </ul>
            ))}
        </section>
      </div>
    </PageMain>
  );
}

export default function BkPage() {
  return (
    <IfCap
      name="student.counseling"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Catatan BK belum diaktifkan." />
        </PageMain>
      }
    >
      <Suspense>
        <Bk />
      </Suspense>
    </IfCap>
  );
}
