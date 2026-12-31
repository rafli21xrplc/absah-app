'use client';

import { PklPlacement, PklPlacementList } from '@absah/contracts';
import { Avatar, Banner, Button, buttonStyles, Chip, cx, DataHeader, DateInput, Dialog, EmptyState, Field, Input, LoadingState, PageMain, SegmentedControl, Select, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import { Pencil } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import { api, ApiError, fieldError, newIdempotencyKey } from '@/lib/api';
import { normalizePhone } from '@/lib/auth';
import { IfCap } from '@/lib/capabilities';
import { dateRangeLabel, todayIn } from '@/lib/leave';
import { matchesPlacement, missingIndustryMentor, PHASE_LABELS, PKL_MANAGERS, PKL_OVERSEERS, placementCounts, placementPhase, placementTiming, type PlacementPhase, type PlacementView } from '@/lib/pkl';
import { parseSort, sortRows } from '@/lib/report';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { SortTh, ToolbarSearch } from '../rekap/parts';

const VIEWS = ['berjalan', 'akan', 'selesai', 'batal', 'semua'] as const satisfies readonly PlacementView[];
const VIEW_LABELS: Record<PlacementView, string> = { ...PHASE_LABELS, semua: 'Semua' };
const PHASE_TONE: Record<PlacementPhase, 'hadir' | 'papan' | 'neutral' | 'alpa'> = { berjalan: 'hadir', akan: 'papan', selesai: 'neutral', batal: 'alpa' };
const SORT_BY = {
  siswa: (p: PklPlacement) => p.student.name,
  dudi: (p: PklPlacement) => p.partner.name,
  periode: (p: PklPlacement) => p.endsOn,
};
const linkButton = (variant: 'stabilo' | 'primary' | 'secondary') => cx(buttonStyles({ variant }), 'no-underline');

/**
 * PKL (PKL-01): placements. Managers see every one and add, change or cancel them; a guru
 * pembimbing sees their own students (the API filters).
 */
function Pkl() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timezone);
  const manager = hasRole(...PKL_MANAGERS);
  const overseer = hasRole(...PKL_OVERSEERS);
  const [params, setParams] = useUrlState();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<PklPlacement[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<PklPlacement | null>(null);
  const [cancelling, setCancelling] = useState<PklPlacement | null>(null);
  const [busy, setBusy] = useState(false);
  const [reloads, setReloads] = useState(0);
  // One key per placement: a retry after a lost answer is the same cancel.
  const cancelKeys = useRef(new Map<string, string>());

  useEffect(() => {
    if (!schoolId) return;
    api('/pkl/placements?scope=all', PklPlacementList, { schoolId })
      .then((r) => {
        setItems(r.items);
        setError(null);
      })
      .catch(() => setError('Daftar PKL belum termuat. Muat ulang halaman.'));
  }, [schoolId, reloads]);

  async function cancel(p: PklPlacement) {
    const key = cancelKeys.current.get(p.id) ?? newIdempotencyKey();
    cancelKeys.current.set(p.id, key);
    setBusy(true);
    setError(null);
    try {
      await api(`/pkl/placements/${p.id}/cancel`, PklPlacement, { method: 'POST', schoolId, idempotencyKey: key });
      cancelKeys.current.delete(p.id);
      setNotice(`PKL ${p.student.name} di ${p.partner.name} dibatalkan.`);
      setCancelling(null);
      setReloads((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum terkirim. Periksa sinyal, lalu coba lagi.');
      setCancelling(null);
    } finally {
      setBusy(false);
    }
  }

  const counts = placementCounts(items ?? [], today);
  const asked = VIEWS.find((v) => v === params.get('tampil'));
  const view: PlacementView = asked ?? (counts.berjalan > 0 ? 'berjalan' : 'semua');
  const partner = params.get('dudi') ?? '';
  const partners = [...new Map((items ?? []).map((p) => [p.partner.id, p.partner.name])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'id'));
  const sort = parseSort(params.get('urut'));
  const rows = sortRows(
    (items ?? []).filter((p) => (view === 'semua' || placementPhase(p, today) === view) && (!partner || p.partner.id === partner) && matchesPlacement(p, query)),
    sort,
    SORT_BY,
  );
  const mentors = missingIndustryMentor(items ?? [], today);
  const head = (id: string, label: string, textual = false) => (
    <SortTh id={id} sort={sort} onSort={(urut) => setParams({ urut })} textual={textual}>
      {label}
    </SortTh>
  );

  return (
    <PageMain width="full">
      <DataHeader
        title="PKL"
        subtitle="Siswa yang magang di tempat PKL: di mana, sampai kapan, dan siapa pembimbingnya."
        actions={
          manager ? (
            <Link href="/pkl/penempatan" className={linkButton('stabilo')}>
              Tempatkan siswa
            </Link>
          ) : undefined
        }
      />
      <nav className="flex flex-wrap gap-2" aria-label="Menu PKL">
        <Link href="/pkl/tinjauan" className={linkButton('secondary')}>
          Tinjauan kehadiran
        </Link>
        <Link href="/pkl/jurnal" className={linkButton('secondary')}>
          Jurnal siswa
        </Link>
        <Link href="/pkl/penilaian" className={linkButton('secondary')}>
          Nilai dari tempat PKL
        </Link>
        {overseer && (
          <IfCap name="pkl.tracer">
            <Link href="/pkl/tracer" className={linkButton('secondary')}>
              Penelusuran alumni
            </Link>
          </IfCap>
        )}
        {overseer && (
          <Link href="/pkl/dudi" className={linkButton('secondary')}>
            Tempat PKL (DUDI)
          </Link>
        )}
      </nav>
      {error && <Banner kind="error">{error}</Banner>}
      {notice && (
        <Banner kind="info" title="Tersimpan">
          {notice}
        </Banner>
      )}
      {!items && !error && <LoadingState variant="table" />}
      {items && items.length === 0 && (
        <EmptyState kind="empty" title="Belum ada siswa PKL." action={manager ? <Link href="/pkl/penempatan" className={linkButton('primary')}>Tempatkan siswa</Link> : undefined}>
          {manager ? 'Pilih tempat PKL dan siswanya, lalu tentukan periode dan pembimbing.' : 'Siswa yang Anda bimbing akan muncul di sini.'}
        </EmptyState>
      )}
      {items && items.length > 0 && (
        <>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <ToolbarSearch>
              <Input type="search" className="w-full" aria-label="Cari siswa" placeholder="Cari siswa atau DUDI" value={query} onChange={(e) => setQuery(e.target.value)} />
            </ToolbarSearch>
            {partners.length > 1 && (
              <Field label="Tempat PKL" className="w-60">
                <Select value={partner} onChange={(e) => setParams({ dudi: e.target.value || null })}>
                  <option value="">Semua tempat PKL</option>
                  {partners.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <SegmentedControl
              label="Tampilkan"
              value={view}
              onChange={(v) => setParams({ tampil: v })}
              options={VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v], count: counts[v] }))}
            />
          </div>
          {mentors.missing > 0 && (
            <p className="m-0 text-isi text-tinta-muted" role="status">
              {mentors.missing} dari {mentors.of} siswa yang berjalan atau akan datang belum punya pembimbing industri.
            </p>
          )}
          {rows.length === 0 ? (
            <EmptyState kind="search" title={query.trim() || partner ? 'Tidak ada siswa yang cocok.' : `Belum ada PKL yang ${VIEW_LABELS[view].toLowerCase()}.`} />
          ) : (
            <Table caption="Siswa PKL" className="min-w-220" sticky dense>
              <TableHead>
                <TableRow>
                  {head('siswa', 'Siswa', true)}
                  {head('dudi', 'Tempat PKL', true)}
                  {head('periode', 'Periode')}
                  <Th>Pembimbing</Th>
                  {manager && (
                    <Th>
                      <span className="sr-only">Aksi</span>
                    </Th>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((p) => {
                  const phase = placementPhase(p, today);
                  const timing = placementTiming(p, today);
                  return (
                    <TableRow key={p.id}>
                      <Td>
                        <span className="flex items-center gap-3">
                          <span className="hidden sm:inline-flex">
                            <Avatar name={p.student.name} seed={p.student.enrollmentId} size={36} />
                          </span>
                          <span className="flex flex-col">
                            <span className="font-semibold">{p.student.name}</span>
                            <span className="text-small text-tinta-muted">{p.student.className}</span>
                          </span>
                        </span>
                      </Td>
                      <Td>{p.partner.name}</Td>
                      <Td>
                        <span className="block whitespace-nowrap tabular-nums">{dateRangeLabel(p.startsOn, p.endsOn)}</span>
                        {(view === 'semua' || timing) && (
                          <span className="mt-1 flex items-center gap-2 whitespace-nowrap text-small text-tinta-muted">
                            {view === 'semua' && <Chip tone={PHASE_TONE[phase]}>{PHASE_LABELS[phase]}</Chip>}
                            {timing}
                          </span>
                        )}
                      </Td>
                      <Td>
                        <span className="flex flex-col">
                          <span>Guru: {p.schoolMentor?.name ?? '–'}</span>
                          <span className="text-small text-tinta-muted">Industri: {p.industryMentor ? `${p.industryMentor.name} (${p.industryMentor.phone ?? '–'})` : 'belum ada'}</span>
                        </span>
                      </Td>
                      {manager && (
                        <Td>
                          {p.status === 'active' && phase !== 'selesai' && (
                            <span className="flex justify-end gap-2 whitespace-nowrap">
                              <Button variant="secondary" size="36" aria-label={`Ubah PKL ${p.student.name}`} onClick={() => setEditing(p)}>
                                <Pencil aria-hidden strokeWidth={1.75} className="size-4" /> Ubah
                              </Button>
                              <Button variant="secondary" size="36" aria-label={`Batalkan PKL ${p.student.name}`} onClick={() => setCancelling(p)}>
                                Batalkan
                              </Button>
                            </span>
                          )}
                        </Td>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </>
      )}

      {editing && schoolId && (
        <EditDialog
          key={editing.id}
          schoolId={schoolId}
          placement={editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setNotice(`PKL ${editing.student.name} diperbarui.`);
            setEditing(null);
            setReloads((n) => n + 1);
          }}
        />
      )}
      <Dialog
        open={cancelling !== null}
        onOpenChange={(o) => !o && setCancelling(null)}
        title={`Batalkan PKL ${cancelling?.student.name ?? ''}?`}
        description={cancelling ? `${cancelling.partner.name}, ${dateRangeLabel(cancelling.startsOn, cancelling.endsOn)}. Presensi PKL berikutnya tidak dibuat lagi.` : undefined}
        alert
        actions={
          <Button loading={busy} onClick={() => cancelling && void cancel(cancelling)}>
            Ya, batalkan
          </Button>
        }
      />
    </PageMain>
  );
}

/** End date and pembimbing industri of one placement (PATCH; an empty number keeps the stored supervisor, the tick removes them). */
function EditDialog({ schoolId, placement, onClose, onDone }: { schoolId: string; placement: PklPlacement; onClose: () => void; onDone: () => void }) {
  const [endsOn, setEndsOn] = useState(placement.endsOn);
  const [name, setName] = useState(placement.industryMentor?.name ?? '');
  const [phone, setPhone] = useState('');
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const key = useRef<string | null>(null);
  const edit = <T,>(set: (v: T) => void) => (v: T) => {
    key.current = null;
    set(v);
  };

  async function submit() {
    const body: Record<string, unknown> = { endsOn };
    if (remove) body.industryMentor = null;
    else if (phone.trim()) body.industryMentor = { name: name.trim(), phoneNumber: normalizePhone(phone.trim()) };
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setErr(null);
    try {
      await api(`/pkl/placements/${placement.id}`, PklPlacement, { method: 'PATCH', schoolId, idempotencyKey: key.current, body });
      onDone();
    } catch (error) {
      setErr(error);
    } finally {
      setBusy(false);
    }
  }

  const phoneError = err instanceof ApiError ? fieldError(err, 'industryMentor.phoneNumber') : undefined;
  const message = err instanceof ApiError ? (phoneError ? null : err.message) : err ? 'Belum tersimpan. Periksa sinyal, lalu coba lagi.' : null;
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Ubah PKL ${placement.student.name}`}
      description={`${placement.partner.name}, mulai ${dateRangeLabel(placement.startsOn, placement.startsOn)}.`}
      actions={
        <Button loading={busy} onClick={() => void submit()}>
          Simpan
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Tanggal selesai">
          <DateInput type="date" value={endsOn} min={placement.startsOn} required onChange={(e) => edit(setEndsOn)(e.target.value)} />
        </Field>
        <Field label="Nama pembimbing industri" optional>
          <Input value={name} maxLength={100} onChange={(e) => edit(setName)(e.target.value)} />
        </Field>
        <Field label="Nomor WhatsApp pembimbing industri" optional hint="Kosongkan untuk tetap memakai nomor yang tersimpan." {...(phoneError ? { error: phoneError } : {})}>
          <Input type="tel" inputMode="tel" placeholder={placement.industryMentor?.phone ?? '0812…'} value={phone} onChange={(e) => edit(setPhone)(e.target.value)} />
        </Field>
        {placement.industryMentor && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" className="size-5 cursor-pointer accent-papan" checked={remove} onChange={(e) => edit(setRemove)(e.target.checked)} /> Hapus pembimbing industri
          </label>
        )}
        {message && <Banner kind="error">{message}</Banner>}
      </div>
    </Dialog>
  );
}

export default function PklPage() {
  return (
    <IfCap
      name="pkl.enabled"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="PKL belum diaktifkan." />
        </PageMain>
      }
    >
      <Suspense>
        <Pkl />
      </Suspense>
    </IfCap>
  );
}
