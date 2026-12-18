'use client';

import { Visitor, VisitorList, VisitorPhotoLink } from '@absah/contracts';
import { Avatar, Banner, Button, Card, Chip, DataHeader, DateInput, EmptyState, Field, IconButton, Input, LoadingState, PageMain, SegmentedControl } from '@absah/ui';
import { Camera, ChevronLeft, ChevronRight } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { timeIn } from '@/lib/gate';
import { shortDate } from '@/lib/journal';
import { todayIn } from '@/lib/leave';
import { useUrlState } from '@/lib/url-state';
import { matchesVisitor, orderVisitors, shiftDate, stayLabel, VISITOR_MANAGERS } from '@/lib/visitors';
import { useWorkspace } from '@/lib/workspace';
import { ToolbarSearch } from '../rekap/parts';

/** Buku tamu (GRB-11): guests who signed in at the kiosk; piket signs them out. */
function Tamu() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timezone);
  const manager = hasRole(...VISITOR_MANAGERS);
  const [params, setParams] = useUrlState();
  const asked = params.get('tanggal') ?? '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked <= today ? asked : today;
  const insideOnly = params.get('tampil') === 'di-sekolah';
  const [query, setQuery] = useState('');
  const [loaded, setLoaded] = useState<{ date: string; list: VisitorList } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  // One key per guest: a retry after a lost answer is the same sign-out.
  const [keys] = useState(() => new Map<string, string>());

  const [reloads, setReloads] = useState(0);
  const load = () => setReloads((n) => n + 1);

  // One list serves the switch's counts and both views; the day's guests are few.
  useEffect(() => {
    if (!schoolId) return;
    api(`/visitors?date=${date}&status=all`, VisitorList, { schoolId })
      .then((list) => {
        setLoaded({ date, list });
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat buku tamu.'));
  }, [schoolId, date, reloads]);

  async function signOut(v: Visitor) {
    const key = keys.get(v.id) ?? newIdempotencyKey();
    keys.set(v.id, key);
    setBusy(v.id);
    try {
      await api(`/visitors/${v.id}/leave`, Visitor, { method: 'PATCH', schoolId, idempotencyKey: key });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Coba lagi.');
    } finally {
      setBusy(null);
    }
  }

  async function showPhoto(v: Visitor) {
    // Open the tab first (a popup after an await is blocked), then point it at the 5-minute link.
    const tab = window.open('', '_blank');
    try {
      const link = await api(`/visitors/${v.id}/photo`, VisitorPhotoLink, { schoolId });
      if (tab) tab.location.href = link.url;
    } catch (err) {
      tab?.close();
      setError(err instanceof ApiError ? err.message : 'Foto tidak bisa dibuka.');
    }
  }

  const goDate = (next: string) => setParams({ tanggal: next === today ? null : next });
  const list = loaded?.date === date ? loaded.list : null;
  const rows = orderVisitors(list?.items ?? []).filter((v) => (!insideOnly || v.leftAt === null) && matchesVisitor(v, query));
  const isToday = date === today;

  return (
    <PageMain width="full">
      <DataHeader title="Buku tamu" subtitle="Tamu yang mengisi buku tamu di gerbang. Petugas piket menandai saat mereka keluar." />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Tanggal" className="w-56">
            <DateInput type="date" value={date} max={today} onChange={(e) => e.target.value && goDate(e.target.value > today ? today : e.target.value)} />
          </Field>
          <IconButton variant="secondary" className="lg:size-9" label="Hari sebelumnya" onClick={() => goDate(shiftDate(date, -1))} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
          <IconButton variant="secondary" className="lg:size-9" label="Hari berikutnya" disabled={isToday} onClick={() => goDate(shiftDate(date, 1))} icon={<ChevronRight strokeWidth={1.75} className="size-4" />} />
          {!isToday && (
            <Button variant="secondary" onClick={() => goDate(today)}>
              Hari ini
            </Button>
          )}
        </div>
        {list && list.items.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <ToolbarSearch>
              <Input type="search" className="w-full" aria-label="Cari tamu" placeholder="Cari tamu" value={query} onChange={(e) => setQuery(e.target.value)} />
            </ToolbarSearch>
            <SegmentedControl
              label="Tampilkan"
              value={insideOnly ? 'di-sekolah' : 'semua'}
              onChange={(v) => setParams({ tampil: v === 'semua' ? null : v })}
              options={[
                { value: 'semua', label: 'Semua', count: list.items.length },
                { value: 'di-sekolah', label: 'Masih di sekolah', count: list.inside },
              ]}
            />
          </div>
        )}
      </div>
      {error && <Banner kind="error">{error}</Banner>}
      {!list && !error && <LoadingState variant="cards" />}
      {list && (
        <p className="m-0 text-isi text-tinta-muted" role="status">
          {list.inside} tamu masih di sekolah. {list.items.length} tamu tercatat pada {shortDate(date)}.
        </p>
      )}
      {list &&
        (list.items.length === 0 ? (
          <EmptyState kind="empty" title={isToday ? 'Belum ada tamu hari ini.' : 'Belum ada tamu pada tanggal ini.'}>
            Tamu yang mengisi buku tamu di gerbang muncul di sini.
          </EmptyState>
        ) : rows.length === 0 ? (
          query.trim() ? (
            <EmptyState kind="search" title="Tidak ada tamu yang cocok." />
          ) : (
            <EmptyState kind="done" title="Tidak ada tamu yang masih di sekolah." />
          )
        ) : (
          <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0 xl:grid-cols-2 2xl:grid-cols-3">
            {rows.map((v) => {
              const stay = stayLabel(v, now, v.schoolDate === today);
              return (
                <Card as="li" key={v.id} aria-label={`Tamu ${v.name}`} className="flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <Avatar name={v.name} seed={v.id} size={36} />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="font-semibold">{v.name}</span>
                      {v.organization && <span className="text-small text-tinta-muted">{v.organization}</span>}
                    </div>
                    {v.leftAt ? <Chip>Sudah keluar</Chip> : v.schoolDate === today ? <Chip tone="papan">Masih di sekolah</Chip> : <Chip tone="alpa">Belum ditandai keluar</Chip>}
                  </div>
                  <p className="m-0 text-isi">
                    {v.purpose}
                    {v.host ? <span className="text-tinta-muted"> · menemui {v.host.name}</span> : null}
                  </p>
                  <p className="m-0 text-small text-tinta-muted tabular-nums">
                    Datang {timeIn(timezone, v.arrivedAt)}
                    {v.leftAt ? ` · keluar ${timeIn(timezone, v.leftAt)}` : ''}
                    {stay ? ` · ${v.leftAt ? 'selama' : 'sudah'} ${stay}` : ''}
                  </p>
                  {(v.hasPhoto || (!v.leftAt && manager)) && (
                    <div className="flex flex-wrap gap-2">
                      {!v.leftAt && manager && (
                        <Button loading={busy === v.id} disabled={busy !== null && busy !== v.id} onClick={() => void signOut(v)}>
                          Tandai keluar
                        </Button>
                      )}
                      {v.hasPhoto && (
                        <Button variant="secondary" onClick={() => void showPhoto(v)}>
                          <Camera aria-hidden strokeWidth={1.75} className="size-4" /> Lihat foto
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </ul>
        ))}
    </PageMain>
  );
}

export default function TamuPage() {
  return (
    <IfCap
      name="gate.visitors"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Buku tamu belum diaktifkan." />
        </PageMain>
      }
    >
      <Suspense>
        <Tamu />
      </Suspense>
    </IfCap>
  );
}
