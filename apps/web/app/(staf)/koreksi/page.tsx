'use client';

import { Correction, CorrectionList } from '@absah/contracts';
import { Banner, Button, DataHeader, Dialog, EmptyState, Field, Input, LoadingState, PageMain, SegmentedControl, Textarea } from '@absah/ui';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { CORRECTION_DECIDERS } from '@/lib/attendance';
import { countStates, groupRequests, mayDecide, searchText, type CorrectionState } from '@/lib/corrections';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { ToolbarSearch } from '../rekap/parts';
import { RequestCard } from './request-card';

const VIEWS = ['pending', 'approved', 'rejected', 'all'] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak', all: 'Semua' };

const plural = (n: number) => `${n} koreksi`;

/** Corrections to locked sessions: wakasek and kepsek decide, others follow their own (PRS-05). */
function Koreksi() {
  const { schoolId, me, hasRole } = useWorkspace();
  const userId = me.user.id;
  const decider = hasRole(...CORRECTION_DECIDERS);
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [params, setParams] = useUrlState();
  const view: View = VIEWS.find((v) => v === params.get('tampil')) ?? 'pending';
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Correction[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Correction[] | null>(null);
  const [note, setNote] = useState('');
  const [now] = useState(() => Date.now());

  // One list serves the counts and every view: the school's whole queue is small next to a month of sessions.
  const fetchItems = useCallback(() => api('/corrections?status=all', CorrectionList, { schoolId }).then((r) => r.items), [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    fetchItems()
      .then(setItems)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat koreksi.'));
  }, [schoolId, fetchItems]);

  /** One by one: each decision writes attendance, so a failure stops the rest and says how far it got. */
  async function decide(list: Correction[], approve: boolean, text?: string) {
    setBusy(true);
    setError(null);
    setDone(null);
    let decided = 0;
    try {
      for (const c of list) {
        await api(`/corrections/${c.id}/decide`, Correction, { method: 'POST', body: { approve, ...(text ? { note: text } : {}) }, schoolId, idempotencyKey: newIdempotencyKey() });
        decided += 1;
      }
      setDone(`${plural(decided)} ${approve ? 'disetujui' : 'ditolak'}.`);
    } catch (err) {
      const reason = err instanceof ApiError ? err.message : 'Tidak bisa menyimpan keputusan. Coba lagi.';
      setError(decided > 0 ? `${plural(decided)} sudah ${approve ? 'disetujui' : 'ditolak'}, sisanya belum. ${reason}` : reason);
    } finally {
      // Also after a failure: someone else may have decided it meanwhile.
      await fetchItems().then(setItems).catch(() => undefined);
      setBusy(false);
    }
  }

  const counts = countStates(items ?? []);
  const needle = query.trim().toLocaleLowerCase('id');
  const shown = (items ?? []).filter((c) => (view === 'all' || c.status === view) && (!needle || searchText(c).includes(needle)));
  const requests = groupRequests(shown, view !== 'pending');
  const waitingForMe = decider ? (items ?? []).filter((c) => mayDecide(c, userId)).length : 0;
  const subtitle = !items ? undefined : decider ? (waitingForMe > 0 ? `${plural(waitingForMe)} menunggu keputusan Anda` : counts.pending > 0 ? `${plural(counts.pending)} menunggu orang lain` : 'Tidak ada yang menunggu keputusan') : `${counts.pending} dari ${counts.all} pengajuan menunggu keputusan`;

  return (
    <PageMain width="full">
      <DataHeader title={decider ? 'Koreksi presensi' : 'Koreksi yang saya ajukan'} {...(subtitle ? { subtitle } : {})} />

      {error && <Banner kind="error">{error}</Banner>}
      {done && <Banner kind="info" title="Tersimpan">{done}</Banner>}
      {!items && !error && <LoadingState variant="table" />}

      {items && counts.all === 0 && (
        <EmptyState kind="done" title="Tidak ada koreksi.">
          {decider ? 'Permintaan guru untuk mengubah presensi yang sudah dikunci akan muncul di sini.' : 'Presensi yang sudah dikunci diubah lewat sesinya: buka sesi itu, lalu ketuk "Ajukan koreksi".'}
        </EmptyState>
      )}

      {items && counts.all > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <ToolbarSearch>
              <Input type="search" className="w-full" aria-label="Cari siswa, rombel, atau guru" placeholder="Cari siswa, rombel, atau guru" value={query} onChange={(e) => setQuery(e.target.value)} />
            </ToolbarSearch>
            <SegmentedControl
              label="Tampilkan"
              value={view}
              onChange={(v) => setParams({ tampil: v === 'pending' ? null : v })}
              options={VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v], count: v === 'all' ? counts.all : counts[v satisfies CorrectionState] }))}
            />
          </div>
          {requests.length === 0 ? (
            needle ? (
              <EmptyState kind="search" title="Tidak ada koreksi yang cocok." />
            ) : (
              <EmptyState
                kind="done"
                title={view === 'pending' ? 'Tidak ada koreksi yang menunggu.' : `Belum ada koreksi yang ${VIEW_LABELS[view].toLowerCase()}.`}
                action={
                  <Button variant="secondary" onClick={() => setParams({ tampil: 'all' })}>
                    Lihat semua koreksi
                  </Button>
                }
              />
            )
          ) : (
            <div className="grid items-start gap-3 xl:grid-cols-2">
              {requests.map((r) => (
                <RequestCard
                  key={r.key}
                  request={r}
                  userId={userId}
                  decider={decider}
                  timezone={timezone}
                  now={now}
                  busy={busy}
                  onApprove={(list) => void decide(list, true)}
                  onReject={(list) => {
                    setNote('');
                    setRejecting(list);
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}

      <Dialog
        open={rejecting !== null}
        onOpenChange={(open) => !open && setRejecting(null)}
        title="Tolak koreksi"
        description={`${plural(rejecting?.length ?? 0)} akan ditolak dan presensinya tidak berubah.`}
        actions={
          <Button
            variant="danger"
            loading={busy}
            onClick={() => {
              const list = rejecting ?? [];
              setRejecting(null);
              void decide(list, false, note.trim());
            }}
          >
            Tolak
          </Button>
        }
      >
        <Field label="Catatan untuk yang mengajukan" optional hint="Misalnya: surat izin belum diterima.">
          <Textarea rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </Dialog>
    </PageMain>
  );
}

export default function KoreksiPage() {
  return (
    <Suspense>
      <Koreksi />
    </Suspense>
  );
}
