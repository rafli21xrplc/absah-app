'use client';

import { DudiPartner, DudiPartnerList, PKL_DEFAULT_RADIUS_M, type DudiWorkDay } from '@absah/contracts';
import { Badge, Banner, Button, buttonStyles, Card, cx, DataCard, DataHeader, DateInput, EmptyState, ErrorState, Field, Input, PageMain, SkeletonRows, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import { ArrowLeft, MapPin } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { DAY_LABELS, DAYS } from '@/lib/activities';
import { api, ApiError, fieldError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { DEFAULT_WORK_HOURS, parseCoordinates, PKL_MANAGERS, workHoursLabel } from '@/lib/pkl';
import { useWorkspace } from '@/lib/workspace';

type Editing = { partner: DudiPartner | null };

/** DUDI partners (PKL-01): location, radius and working hours used to check PKL check-ins. */
export default function DudiPartnersPage() {
  const { schoolId, hasRole } = useWorkspace();
  const [partners, setPartners] = useState<DudiPartner[] | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!schoolId) return;
    api('/pkl/partners', DudiPartnerList, { schoolId })
      .then((r) => setPartners(r.items))
      .catch(() => setError('Daftar DUDI belum termuat. Muat ulang halaman.'));
  }, [schoolId]);
  useEffect(load, [load]);

  const manager = hasRole(...PKL_MANAGERS);
  const active = partners?.filter((p) => p.active).length ?? 0;
  return (
    <IfCap
      name="pkl.enabled"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="PKL belum diaktifkan." />
        </PageMain>
      }
    >
      <PageMain width="full">
        <DataHeader
          title="Tempat PKL (DUDI)"
          subtitle="Lokasi, jarak absen, dan jam kerja yang dipakai untuk memeriksa absen PKL siswa."
          actions={
            <>
              <Link className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')} href="/pkl">
                <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> PKL
              </Link>
              {manager && !editing && <Button variant="stabilo" onClick={() => setEditing({ partner: null })}>Tambah DUDI</Button>}
            </>
          }
        />
        <div className={cx('grid grid-cols-[minmax(0,1fr)] items-start gap-4', editing && 'xl:grid-cols-[minmax(0,1fr)_30rem]')}>
          <DataCard title="Semua DUDI" {...(partners ? { aside: `${active} aktif dari ${partners.length}` } : {})}>
            {error && <ErrorState headingLevel="h3" title={error} onRetry={load} />}
            {!partners && !error && <SkeletonRows count={3} />}
            {partners && partners.length === 0 && <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada DUDI." />}
            {partners && partners.length > 0 && (
              <Table caption="Tempat PKL" bare dense className="min-w-[44rem]">
                <TableHead>
                  <tr>
                    <Th>DUDI</Th>
                    <Th>Jam kerja</Th>
                    <Th className="text-right">Radius</Th>
                    <Th className="text-right">Siswa PKL</Th>
                    {manager && (
                      <Th>
                        <span className="sr-only">Tindakan</span>
                      </Th>
                    )}
                  </tr>
                </TableHead>
                <TableBody>
                  {partners.map((p) => (
                    <TableRow key={p.id}>
                      <Th scope="row">
                        <span className="flex min-w-0 items-start gap-3">
                          <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-papan-soft text-papan">
                            <MapPin strokeWidth={1.75} className="size-4" />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="flex flex-wrap items-center gap-2">
                              {p.name} {!p.active && <Badge tone="netral">Nonaktif</Badge>}
                            </span>
                            <span className="text-small font-normal text-tinta-muted">{p.address}</span>
                          </span>
                        </span>
                      </Th>
                      <Td className="text-small">{workHoursLabel(p.workHours, DAY_LABELS)}</Td>
                      <Td className="text-right tabular-nums">{p.radiusM} m</Td>
                      <Td className="text-right tabular-nums">{p.activePlacements}</Td>
                      {manager && (
                        <Td className="text-right">
                          <Button variant="ghost" size="36" onClick={() => setEditing({ partner: p })}>
                            Ubah
                          </Button>
                        </Td>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataCard>
          {editing && schoolId && (
            <PartnerForm
              key={editing.partner?.id ?? 'baru'}
              schoolId={schoolId}
              partner={editing.partner}
              onDone={() => {
                setEditing(null);
                load();
              }}
            />
          )}
        </div>
      </PageMain>
    </IfCap>
  );
}

function PartnerForm({ schoolId, partner, onDone }: { schoolId: string; partner: DudiPartner | null; onDone: () => void }) {
  const [hours, setHours] = useState<DudiWorkDay[]>(partner?.workHours ?? DEFAULT_WORK_HOURS);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const key = useRef<string | null>(null);

  const setDay = (day: number, patch: Partial<DudiWorkDay> | null) =>
    setHours((hs) => {
      const rest = hs.filter((h) => h.day !== day);
      const current = hs.find((h) => h.day === day) ?? { day, startsAt: '08:00', endsAt: '16:00' };
      return patch === null ? rest : [...rest, { ...current, ...patch }].sort((a, b) => a.day - b.day);
    });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const point = parseCoordinates(String(d.get('point') ?? ''));
    if (!point) {
      setErr(new Error('Tempel titik lokasi dari Google Maps, misalnya -6.2383, 106.9756.'));
      return;
    }
    const body = {
      name: String(d.get('name') ?? '').trim(),
      address: String(d.get('address') ?? '').trim(),
      ...point,
      radiusM: Number(d.get('radiusM')),
      workHours: hours,
      ...(partner ? { active: d.get('active') === 'on' } : {}),
    };
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setErr(null);
    try {
      await api(partner ? `/pkl/partners/${partner.id}` : '/pkl/partners', DudiPartner, {
        method: partner ? 'PATCH' : 'POST',
        schoolId,
        idempotencyKey: key.current,
        body,
      });
      onDone();
    } catch (error) {
      setErr(error);
    } finally {
      setBusy(false);
    }
  }

  const message = err instanceof Error ? (err instanceof ApiError ? (fieldError(err, 'workHours') ?? err.message) : err.message) : null;
  return (
    <Card as="section" aria-labelledby="dudi-form" className="flex flex-col gap-4 xl:sticky xl:top-4">
      <h2 id="dudi-form" className="m-0 text-body-strong">
        {partner ? `Ubah ${partner.name}` : 'DUDI baru'}
      </h2>
      <form className="flex flex-col gap-4" onSubmit={(e) => void submit(e)} onChange={() => (key.current = null)}>
        <Field label="Nama DUDI">
          <Input name="name" defaultValue={partner?.name} required minLength={2} maxLength={150} />
        </Field>
        <Field label="Alamat">
          <Input name="address" defaultValue={partner?.address} required minLength={5} maxLength={300} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
          <Field label="Titik lokasi" hint="Di Google Maps, tekan lama titik gerbang DUDI, lalu salin angkanya ke sini.">
            <Input name="point" defaultValue={partner ? `${partner.latitude}, ${partner.longitude}` : ''} required placeholder="-6.2383, 106.9756" />
          </Field>
          <Field label="Jarak absen (meter)">
            <Input name="radiusM" type="number" inputMode="numeric" min={25} max={2000} defaultValue={partner?.radiusM ?? PKL_DEFAULT_RADIUS_M} required />
          </Field>
        </div>
        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-small font-semibold text-tinta">Hari dan jam kerja</legend>
          {DAYS.map((day) => {
            const h = hours.find((x) => x.day === day);
            return (
              <div key={day} className={cx('flex min-h-11 flex-wrap items-center gap-2 rounded-md border px-3 py-1', h ? 'border-papan bg-papan-tipis' : 'border-garis')}>
                <label className="flex w-20 cursor-pointer items-center gap-2 text-isi-strong [&>input]:size-4 [&>input]:accent-papan">
                  <input type="checkbox" checked={Boolean(h)} onChange={(e) => setDay(day, e.target.checked ? {} : null)} /> {DAY_LABELS[day]}
                </label>
                {h ? (
                  <>
                    <DateInput type="time" aria-label={`Mulai ${DAY_LABELS[day]}`} value={h.startsAt} onChange={(e) => setDay(day, { startsAt: e.target.value })} />
                    <span className="text-small text-tinta-muted">sampai</span>
                    <DateInput type="time" aria-label={`Selesai ${DAY_LABELS[day]}`} value={h.endsAt} onChange={(e) => setDay(day, { endsAt: e.target.value })} />
                  </>
                ) : (
                  <span className="text-small text-tinta-muted">Libur</span>
                )}
              </div>
            );
          })}
        </fieldset>
        {partner && (
          <label className="flex cursor-pointer items-center gap-2 text-isi [&>input]:size-4 [&>input]:accent-papan">
            <input type="checkbox" name="active" defaultChecked={partner.active} /> DUDI aktif
          </label>
        )}
        {message && <Banner kind="error">{message}</Banner>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>
            {busy ? 'Menyimpan…' : 'Simpan DUDI'}
          </Button>
          <Button type="button" variant="secondary" onClick={onDone}>
            Batal
          </Button>
        </div>
      </form>
    </Card>
  );
}
