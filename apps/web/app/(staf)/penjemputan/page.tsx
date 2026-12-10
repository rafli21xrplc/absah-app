'use client';

import { PickupEvent, PickupEventList, PickupGuardian, PickupGuardianList, PickupPhotoLink, type PickupEventStatus } from '@absah/contracts';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Chip,
  DataHeader,
  Dialog,
  EmptyState,
  Input,
  LoadingState,
  PageMain,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
  type ChipTone,
} from '@absah/ui';
import { Camera, DoorOpen, ShieldAlert, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { agoLabel, matchesStudent, timeIn } from '@/lib/gate';
import { shortDate } from '@/lib/journal';
import { EVENT_STATUS_LABELS, RELATION_LABELS } from '@/lib/pickup';
import { useWorkspace } from '@/lib/workspace';
import { ToolbarSearch } from '../rekap/parts';

/** Held requests should reach the wali kelas quickly; the page refreshes itself this often. */
const REFRESH_MS = 20_000;
const STATUS_TONES: Record<PickupEventStatus, ChipTone> = { released: 'hadir', held: 'stabilo', denied: 'alpa', expired: 'neutral' };

type Ask = { kind: 'deny'; event: PickupEvent } | { kind: 'reject'; guardian: PickupGuardian };

/**
 * Penjemputan (GRB-09, GRB-10): penjemput waiting for approval, unlisted penjemput the kiosk holds,
 * and the day's check-outs. The API decides who sees what (wali kelas: own rombel).
 */
function Penjemputan() {
  const { schoolId, me } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [queue, setQueue] = useState<PickupGuardian[] | null>(null);
  const [day, setDay] = useState<{ list: PickupEventList; at: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState<Ask | null>(null);
  const [query, setQuery] = useState('');
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    if (!schoolId) return;
    let alive = true;
    const load = () =>
      Promise.all([api('/pickup-guardians?status=pending', PickupGuardianList, { schoolId }), api('/pickups', PickupEventList, { schoolId })])
        .then(([q, d]) => {
          if (!alive) return;
          setQueue(q.items);
          setDay({ list: d, at: Date.now() });
        })
        .catch((err: unknown) => alive && setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat penjemputan.'));
    void load();
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [schoolId, reloads]);

  async function act(id: string, path: string, schema: typeof PickupGuardian | typeof PickupEvent, done: string) {
    setBusy(id);
    setError(null);
    try {
      await api(path, schema, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey() });
      setNotice(done);
      setReloads((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Coba lagi.');
    } finally {
      setBusy(null);
      setAsking(null);
    }
  }

  async function photo(id: string, path: string) {
    try {
      const link = await api(path, PickupPhotoLink, { schoolId });
      setPhotos((p) => ({ ...p, [id]: link.url }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Foto tidak bisa dibuka.');
    }
  }

  const items = day?.list.items ?? [];
  const held = items.filter((e) => e.status === 'held');
  const rest = items.filter((e) => e.status !== 'held');
  const released = rest.filter((e) => e.status === 'released').length;
  const shown = rest.filter((e) => matchesStudent({ name: `${e.studentName} ${e.pickupName}`, className: e.className ?? '' }, query));
  const now = day?.at ?? 0;

  const photoOf = (id: string, name: string) =>
    photos[id] ? (
      // eslint-disable-next-line @next/next/no-img-element -- 5-minute presigned link, not optimizable
      <img src={photos[id]} alt={`Foto ${name}`} className="h-40 w-auto max-w-full rounded-ubin border border-hairline object-cover" />
    ) : null;

  return (
    <PageMain width="full">
      <DataHeader title="Penjemputan" subtitle="Penjemput yang menunggu di gerbang, penjemput baru dari orang tua, dan siswa yang sudah pulang hari ini." />
      {error && <Banner kind="error">{error}</Banner>}
      {notice && (
        <Banner kind="info" title="Tersimpan">
          {notice}
        </Banner>
      )}
      {!day && !error && <LoadingState variant="cards" label="Memuat penjemputan" />}
      {day && queue && (
        <>
          <div role="group" aria-label="Ringkasan penjemputan" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard title="Menunggu di gerbang" tone={held.length > 0 ? 'telat' : 'netral'} icon={ShieldAlert} value={held.length} unit="penjemput" note="Penjemput tidak terdaftar" />
            <StatCard title="Penjemput baru" tone="izin" icon={UserPlus} value={queue.length} unit="menunggu" note="Didaftarkan orang tua" />
            <StatCard
              title="Sudah pulang"
              tone="hadir"
              icon={DoorOpen}
              value={released}
              unit="siswa"
              className="col-span-2 sm:col-span-1"
              note={`Diperbarui pukul ${timeIn(timezone, new Date(now).toISOString())}`}
            />
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-2 xl:items-start">
            <Card as="section" aria-labelledby="ditahan" tone={held.length > 0 ? 'active' : 'default'} className="flex min-w-0 flex-col gap-3">
              <h2 id="ditahan" className="m-0 text-body-strong">
                Penjemput tidak terdaftar menunggu
              </h2>
              {held.length === 0 ? (
                <EmptyState bare headingLevel="p" kind="done" title="Tidak ada yang menunggu.">
                  Bila orang yang tidak terdaftar datang menjemput, tablet gerbang menahan siswa dan permintaannya muncul di sini.
                </EmptyState>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {held.map((e) => (
                    <li key={e.id} aria-label={`Menunggu: ${e.pickupName}`} className="flex flex-col gap-3 rounded-ubin border border-hairline p-3">
                      <div className="flex items-start gap-3">
                        <Avatar name={e.pickupName} seed={e.id} size={36} />
                        <p className="m-0 min-w-0 flex-1">
                          <strong>{e.pickupName}</strong> ingin menjemput <strong>{e.studentName}</strong>
                          <span className="block text-small text-tinta-muted">
                            {e.className ?? 'Tanpa rombel'} · pukul {timeIn(timezone, e.requestedAt)} · {agoLabel(e.requestedAt, now)}
                          </span>
                        </p>
                        <Chip tone="stabilo">Menunggu</Chip>
                      </div>
                      {photoOf(e.id, e.pickupName)}
                      <div className="flex flex-wrap gap-2">
                        <Button loading={busy === e.id} disabled={busy !== null} onClick={() => void act(e.id, `/pickups/${e.id}/allow`, PickupEvent, `${e.studentName} boleh pulang bersama ${e.pickupName}.`)}>
                          Izinkan pulang
                        </Button>
                        <Button variant="secondary" disabled={busy !== null} onClick={() => setAsking({ kind: 'deny', event: e })}>
                          Tolak
                        </Button>
                        {e.hasPhoto && !photos[e.id] && (
                          <Button variant="secondary" onClick={() => void photo(e.id, `/pickups/${e.id}/photo`)}>
                            <Camera aria-hidden strokeWidth={1.75} className="size-4" /> Lihat foto
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card as="section" aria-labelledby="persetujuan" className="flex min-w-0 flex-col gap-3">
              <h2 id="persetujuan" className="m-0 text-body-strong">
                Penjemput baru dari orang tua
              </h2>
              {queue.length === 0 ? (
                <EmptyState bare headingLevel="p" kind="done" title="Tidak ada yang menunggu persetujuan.">
                  Orang tua mendaftarkan penjemput lewat portal. Setelah disetujui, tablet gerbang mengenali mereka.
                </EmptyState>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {queue.map((g) => (
                    <li key={g.id} aria-label={`Penjemput baru ${g.name}`} className="flex flex-col gap-3 rounded-ubin border border-hairline p-3">
                      <div className="flex items-start gap-3">
                        <Avatar name={g.name} seed={g.id} size={36} />
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="font-semibold">{g.name}</span>
                          <span className="text-small text-tinta-muted">
                            untuk {g.studentName} ({g.className ?? 'tanpa rombel'}) · {g.phone}
                          </span>
                          <span className="text-small text-tinta-muted">{g.validUntil ? `Berlaku sampai ${shortDate(g.validUntil)}` : 'Berlaku tanpa batas waktu'}</span>
                        </div>
                        <Chip tone="papan">{RELATION_LABELS[g.relation]}</Chip>
                      </div>
                      {photoOf(g.id, g.name)}
                      <div className="flex flex-wrap gap-2">
                        <Button loading={busy === g.id} disabled={busy !== null} onClick={() => void act(g.id, `/pickup-guardians/${g.id}/approve`, PickupGuardian, `${g.name} disetujui sebagai penjemput ${g.studentName}.`)}>
                          Setujui
                        </Button>
                        <Button variant="secondary" disabled={busy !== null} onClick={() => setAsking({ kind: 'reject', guardian: g })}>
                          Tolak
                        </Button>
                        {g.hasPhoto && !photos[g.id] && (
                          <Button variant="secondary" onClick={() => void photo(g.id, `/pickup-guardians/${g.id}/photo`)}>
                            <Camera aria-hidden strokeWidth={1.75} className="size-4" /> Lihat foto
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <section aria-labelledby="hari-ini" className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="hari-ini" className="m-0 text-body-strong">
                Siswa yang sudah dijemput hari ini
              </h2>
              {rest.length > 0 && (
                <ToolbarSearch>
                  <Input type="search" className="w-full" aria-label="Cari siswa atau penjemput" placeholder="Cari siswa atau penjemput" value={query} onChange={(e) => setQuery(e.target.value)} />
                </ToolbarSearch>
              )}
            </div>
            {rest.length === 0 ? (
              <EmptyState kind="empty" title="Belum ada siswa yang dijemput.">
                Siswa yang pulang lewat tablet gerbang tercatat di sini.
              </EmptyState>
            ) : shown.length === 0 ? (
              <EmptyState kind="search" title="Tidak ada yang cocok." />
            ) : (
              <Table caption="Daftar penjemputan hari ini" sticky dense>
                <TableHead>
                  <TableRow>
                    <Th>Siswa</Th>
                    <Th>Penjemput</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Jam</Th>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {shown.map((e) => (
                    <TableRow key={e.id}>
                      <Td>
                        <span className="flex items-center gap-3">
                          <Avatar name={e.studentName} seed={e.studentId} size={30} />
                          <span className="flex flex-col">
                            <span className="font-semibold">{e.studentName}</span>
                            <span className="text-small text-tinta-muted">{e.className ?? '–'}</span>
                          </span>
                        </span>
                      </Td>
                      <Td>
                        <span className="flex flex-wrap items-center gap-2">
                          {e.pickupName}
                          {!e.listed && <Chip>Tidak terdaftar</Chip>}
                        </span>
                        {e.decidedVia && <span className="block text-small text-tinta-muted">Diputuskan {e.decidedVia === 'guardian' ? 'orang tua' : 'sekolah'}</span>}
                      </Td>
                      <Td>
                        <Chip tone={STATUS_TONES[e.status]}>{EVENT_STATUS_LABELS[e.status]}</Chip>
                      </Td>
                      <Td className="text-right tabular-nums">{timeIn(timezone, e.checkedOutAt ?? e.requestedAt)}</Td>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
        </>
      )}
      <Dialog
        open={asking !== null}
        onOpenChange={(open) => !open && busy === null && setAsking(null)}
        alert
        title={asking?.kind === 'deny' ? `Tolak ${asking.event.pickupName}?` : `Tolak ${asking?.guardian.name ?? ''} sebagai penjemput?`}
        description={
          asking?.kind === 'deny'
            ? `${asking.event.studentName} tetap di sekolah. Hubungi orang tua bila perlu.`
            : 'Orang ini tidak dikenali tablet gerbang. Orang tua bisa mendaftarkan penjemput lain.'
        }
        actions={
          <Button
            loading={busy !== null}
            onClick={() => {
              if (asking?.kind === 'deny') void act(asking.event.id, `/pickups/${asking.event.id}/deny`, PickupEvent, `Penjemputan oleh ${asking.event.pickupName} ditolak.`);
              else if (asking) void act(asking.guardian.id, `/pickup-guardians/${asking.guardian.id}/reject`, PickupGuardian, `${asking.guardian.name} ditolak sebagai penjemput.`);
            }}
          >
            Ya, tolak
          </Button>
        }
      />
    </PageMain>
  );
}

export default function PenjemputanPage() {
  return (
    <IfCap
      name="gate.pickup"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Penjemputan resmi belum diaktifkan." />
        </PageMain>
      }
    >
      <Penjemputan />
    </IfCap>
  );
}
