'use client';

import { SchoolMembersResponse, TppkMemberList } from '@absah/contracts';
import { Avatar, Badge, Banner, Button, Card, cx, DataCard, DataHeader, EmptyState, ErrorState, PageMain, SearchBox, SkeletonRows } from '@absah/ui';
import { Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { reportUrl, staffCandidates } from '@/lib/tppk';
import { useWorkspace } from '@/lib/workspace';
import { TppkOff } from '../parts';

/**
 * Tim TPPK (admin): who is on the team, at least 3 (warned, not enforced), and the QR poster for the
 * report form. Being admin gives no access to reports; every change is told to the whole team.
 */
export default function TimTppkPage() {
  return (
    <IfCap name="student.tppk" fallback={<TppkOff />}>
      <Team />
    </IfCap>
  );
}

function Team() {
  const { schoolId, isAdmin, me } = useWorkspace();
  const school = me.schools.find((s) => s.id === schoolId);
  const [team, setTeam] = useState<TppkMemberList | null>(null);
  const [staff, setStaff] = useState<{ userId: string; name: string }[]>([]);
  const [chosen, setChosen] = useState<Set<string> | null>(null);
  const [query, setQuery] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Built in the browser only (the origin), after mount, so server and client render alike.
  const [poster, setPoster] = useState<{ link: string; qr: string } | null>(null);

  const load = useCallback(() => {
    if (!schoolId) return;
    api('/tppk/members', TppkMemberList, { schoolId })
      .then((t) => {
        setLoadError(null);
        setTeam(t);
      })
      .catch((err: unknown) => setLoadError(err instanceof ApiError ? err.message : 'Tidak bisa memuat tim TPPK.'));
  }, [schoolId]);
  useEffect(load, [load]);

  useEffect(() => {
    if (!schoolId || !isAdmin) return;
    api('/school/members', SchoolMembersResponse, { schoolId })
      .then((m) => setStaff(staffCandidates(m.items)))
      .catch(() => undefined);
  }, [schoolId, isAdmin]);

  useEffect(() => {
    if (!schoolId) return;
    const link = reportUrl(window.location.origin, schoolId);
    void QRCode.toDataURL(link, { margin: 1, width: 480 }).then((qr) => setPoster({ link, qr }));
  }, [schoolId]);

  const selected = chosen ?? new Set(team?.items.map((m) => m.userId) ?? []);
  const toggle = (userId: string) => {
    const next = new Set(selected);
    if (next.has(userId)) next.delete(userId);
    else next.add(userId);
    setNotice(null);
    setChosen(next);
  };

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const saved = await api('/tppk/members', TppkMemberList, { method: 'PUT', schoolId, idempotencyKey: newIdempotencyKey(), body: { userIds: [...selected] } });
      setTeam(saved);
      setChosen(null);
      setNotice('Tim TPPK tersimpan. Semua anggota diberi tahu perubahannya.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  const q = query.trim().toLowerCase();
  const candidates = staff.filter((s) => !q || s.name.toLowerCase().includes(q));
  const added = chosen ? [...chosen].filter((id) => !team?.items.some((m) => m.userId === id)).length : 0;
  const removed = chosen ? (team?.items.filter((m) => !chosen.has(m.userId)).length ?? 0) : 0;

  return (
    <PageMain width="full">
      <DataHeader title="Tim TPPK" subtitle="Laporan dan kasus hanya bisa dibuka oleh anggota tim, termasuk bagi admin dan kepala sekolah." />
      {loadError && <ErrorState title={loadError} onRetry={load} />}
      {notice && (
        <Banner kind="info" title="Tersimpan">
          <span role="status">{notice}</span>
        </Banner>
      )}
      {team?.belowMinimum && (
        <Banner kind="warning" title="Anggota belum cukup">
          <span role="note">
            Tim TPPK sebaiknya minimal {team.minimum} orang. Saat ini {team.items.length}.
          </span>
        </Banner>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <DataCard title="Anggota" {...(team ? { aside: `${team.items.length} orang` } : {})}>
            {!team && !loadError && <SkeletonRows count={3} />}
            {team && team.items.length === 0 && <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada anggota." />}
            {team && team.items.length > 0 && (
              <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 md:grid-cols-2 2xl:grid-cols-3">
                {team.items.map((m) => (
                  <li key={m.userId} className="box-border flex min-w-0 items-center gap-3 rounded-md border border-garis bg-kapur-raised p-3">
                    <Avatar name={m.name} seed={m.userId} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-isi-strong">{m.name}</span>
                      {m.canBeNotified ? <span className="text-small text-tinta-muted">Menerima pemberitahuan WhatsApp</span> : <span className="text-small text-telat">Belum punya nomor WhatsApp</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </DataCard>

          {isAdmin && (
            <DataCard title="Ubah anggota" aside="Centang guru atau staf yang masuk tim" toolbar={<SearchBox label="Cari guru atau staf" value={query} onChange={setQuery} className="w-56" />}>
              <fieldset aria-label="Pilih anggota TPPK" className="m-0 grid max-h-[26rem] min-w-0 grid-cols-1 content-start gap-2 overflow-y-auto border-0 p-0 sm:grid-cols-2 2xl:grid-cols-3">
                {candidates.map((s) => {
                  const on = selected.has(s.userId);
                  return (
                    <label
                      key={s.userId}
                      className={cx(
                        'box-border flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-isi [&>input]:size-4 [&>input]:shrink-0 [&>input]:accent-papan',
                        on ? 'border-papan bg-papan-tipis' : 'border-garis bg-kapur-raised',
                      )}
                    >
                      <input type="checkbox" checked={on} onChange={() => toggle(s.userId)} />
                      <span className="min-w-0 truncate">{s.name}</span>
                    </label>
                  );
                })}
                {candidates.length === 0 && <p className="m-0 text-small text-tinta-muted">Tidak ada guru atau staf dengan nama itu.</p>}
              </fieldset>
              {error && <Banner kind="error">{error}</Banner>}
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline pt-3">
                <span className="mr-auto text-small text-tinta-muted">
                  {chosen ? `${selected.size} dipilih · ${added} ditambah · ${removed} dikeluarkan` : 'Belum ada perubahan'}
                </span>
                {chosen && (
                  <Button variant="ghost" type="button" onClick={() => setChosen(null)}>
                    Batal
                  </Button>
                )}
                <Button variant="stabilo" disabled={busy || chosen === null} onClick={() => void save()}>
                  {busy ? 'Menyimpan…' : 'Simpan tim'}
                </Button>
              </div>
            </DataCard>
          )}
        </div>

        <Card as="section" aria-labelledby="poster" className="flex flex-col items-center gap-3 text-center">
          <h2 id="poster" className="m-0 self-start text-body-strong">
            Poster kanal lapor
          </h2>
          <p className="m-0 self-start text-left text-small text-tinta-muted">Cetak dan tempel di tempat yang mudah dilihat siswa. Laporan dari QR ini langsung ke tim TPPK.</p>
          <div className="box-border flex w-full flex-col items-center gap-2 rounded-md border border-dashed border-garis bg-kapur p-4">
            <strong className="text-body-strong">Lapor ke TPPK {school?.name}</strong>
            {poster ? (
              // eslint-disable-next-line @next/next/no-img-element -- a generated data: URL
              <img src={poster.qr} alt="QR kanal lapor TPPK" width={200} height={200} className="rounded-md" />
            ) : (
              <span aria-hidden className="block size-[200px] rounded-md bg-garis" />
            )}
            <span data-testid="report-link" className="break-all text-small text-tinta-muted">
              {poster?.link}
            </span>
            <Badge tone="netral">Boleh tanpa nama</Badge>
          </div>
          <Button variant="secondary" className="self-stretch" onClick={() => window.print()}>
            <Printer aria-hidden strokeWidth={1.75} className="size-4" /> Cetak poster
          </Button>
        </Card>
      </div>
    </PageMain>
  );
}
