'use client';

import { FEE_KINDS, FeeType, FeeTypeList, type FeeKind } from '@absah/contracts';
import { Badge, Banner, Button, Card, cx, DataCard, DataHeader, Dialog, EmptyState, ErrorState, Field, Input, PageMain, SegmentedControl, Select, SkeletonRows } from '@absah/ui';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { rupiah } from '@/lib/billing';
import { FEE_KIND_LABELS, parseRupiah, STUDENT_BILLING_MANAGING } from '@/lib/student-billing';
import { useWorkspace } from '@/lib/workspace';
import { BillingGate, BillingNav } from '../billing-nav';

/** Jenis tagihan (TGH-01): SPP, kegiatan and the like, named by the school. Switched off, never deleted: bills cite them. */
export default function JenisTagihanPage() {
  return (
    <BillingGate roles={STUDENT_BILLING_MANAGING} who="bendahara dan admin">
      <Types />
    </BillingGate>
  );
}

const messageOf = (err: unknown) => (err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu kirim lagi.');
const KIND_TONE: Record<FeeKind, 'papan' | 'izin' | 'netral'> = { spp: 'papan', kegiatan: 'izin', lainnya: 'netral' };

function Types() {
  const { schoolId } = useWorkspace();
  const [items, setItems] = useState<FeeType[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState<'active' | 'all'>('active');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<FeeKind>('spp');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const [editing, setEditing] = useState<FeeType | null>(null);
  const key = useRef<string | null>(null);

  const load = useCallback(() => {
    if (!schoolId) return;
    api('/student-billing/fee-types?includeInactive=true', FeeTypeList, { schoolId })
      .then((r) => {
        setLoadError(null);
        setItems(r.items);
      })
      .catch(() => setLoadError('Tidak bisa memuat jenis tagihan.'));
  }, [schoolId]);
  useEffect(load, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    const value = amount.trim() === '' ? 0 : parseRupiah(amount);
    if (name.trim().length < 2) return setError('Nama jenis tagihan minimal 2 huruf.');
    if (value === null) return setError('Nominal harus angka rupiah, tanpa koma.');
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    setAdded(null);
    try {
      const created = await api('/student-billing/fee-types', FeeType, { method: 'POST', schoolId, idempotencyKey: key.current, body: { name, kind, defaultAmount: value } });
      key.current = null;
      setName('');
      setAmount('');
      setAdded(`${created.name} ditambahkan.`);
      load();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function update(fee: FeeType, fields: { active?: boolean; defaultAmount?: number }) {
    setError(null);
    await api(`/student-billing/fee-types/${fee.id}`, FeeType, { method: 'PATCH', schoolId, idempotencyKey: newIdempotencyKey(), body: fields });
    load();
  }

  const all = items ?? [];
  const active = all.filter((f) => f.active);
  const shown = show === 'active' ? active : all;
  const typedAmount = amount.trim() === '' ? 0 : parseRupiah(amount);

  return (
    <PageMain width="full">
      <DataHeader title="Jenis tagihan" subtitle="SPP, kegiatan, dan tagihan lain sekolah. Jenis yang dipakai tagihan tidak dihapus, hanya dinonaktifkan." />
      <BillingNav />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <DataCard
          title="Semua jenis"
          {...(items ? { aside: `${active.length} aktif dari ${all.length}` } : {})}
          toolbar={
            <SegmentedControl
              label="Tampilkan"
              value={show}
              onChange={setShow}
              options={[
                { value: 'active', label: 'Aktif', count: active.length },
                { value: 'all', label: 'Semua', count: all.length },
              ]}
            />
          }
        >
          {error && !editing && <Banner kind="error">{error}</Banner>}
          {loadError && <ErrorState headingLevel="h3" title={loadError} onRetry={load} />}
          {!items && !loadError && <SkeletonRows count={3} />}
          {items && shown.length === 0 && (
            <EmptyState bare headingLevel="h3" kind="empty" title={all.length === 0 ? 'Belum ada jenis tagihan.' : 'Semua jenis sedang nonaktif.'}>
              {all.length === 0 ? 'Tambahkan SPP lebih dulu: nominal bawaannya terisi otomatis saat tagihan diterbitkan.' : undefined}
            </EmptyState>
          )}
          {shown.length > 0 && (
            <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2 2xl:grid-cols-3">
              {shown.map((f) => (
                <li
                  key={f.id}
                  aria-label={f.name}
                  className={cx('box-border flex min-w-0 flex-col gap-3 rounded-md border p-4', f.active ? 'border-garis bg-kapur-raised' : 'border-dashed border-garis bg-kapur')}
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone={KIND_TONE[f.kind]}>{FEE_KIND_LABELS[f.kind]}</Badge>
                    <span className="flex-1" />
                    {!f.active && <Badge tone="netral">Nonaktif</Badge>}
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-body-strong">{f.name}</span>
                    <span className={cx('text-h2 tabular-nums', !f.active && 'text-tinta-muted')}>{rupiah(f.defaultAmount)}</span>
                    <span className="text-small text-tinta-muted">nominal bawaan per siswa</span>
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="36" type="button" onClick={() => setEditing(f)}>
                      Ubah nominal
                    </Button>
                    <Button
                      variant="ghost"
                      size="36"
                      type="button"
                      onClick={() => void update(f, { active: !f.active }).catch((err: unknown) => setError(messageOf(err)))}
                    >
                      {f.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DataCard>

        <div className="flex min-w-0 flex-col gap-4">
          <Card as="section" aria-labelledby="jenis-baru" className="flex flex-col gap-4">
            <h2 id="jenis-baru" className="m-0 text-body-strong">
              Jenis baru
            </h2>
            <form onSubmit={(e) => void create(e)} aria-label="Jenis tagihan baru" className="flex flex-col gap-4">
              <Field label="Nama jenis tagihan">
                <Input
                  value={name}
                  maxLength={80}
                  placeholder="SPP, Study tour, Seragam"
                  onChange={(e) => {
                    key.current = null;
                    setName(e.target.value);
                  }}
                />
              </Field>
              <Field label="Golongan">
                <Select value={kind} onChange={(e) => setKind(e.target.value as FeeKind)}>
                  {FEE_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {FEE_KIND_LABELS[k]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Nominal bawaan (rupiah)" hint={typedAmount ? `Terbaca ${rupiah(typedAmount)}` : 'Boleh 0 bila nominalnya berbeda tiap kali.'}>
                <Input
                  inputMode="numeric"
                  value={amount}
                  placeholder="250.000"
                  onChange={(e) => {
                    key.current = null;
                    setAmount(e.target.value);
                  }}
                />
              </Field>
              {added && (
                <p role="status" className="m-0 text-small font-semibold text-hadir">
                  {added}
                </p>
              )}
              <Button variant="stabilo" type="submit" disabled={busy}>
                {busy ? 'Menyimpan…' : 'Tambah jenis'}
              </Button>
            </form>
          </Card>
          <Card tone="muted" className="flex flex-col gap-2">
            <h2 className="m-0 text-body-strong">Perlu diketahui</h2>
            <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
              <li>Mengubah nominal tidak mengubah tagihan yang sudah terbit.</li>
              <li>Jenis nonaktif tidak muncul saat menerbitkan, tetapi tagihan lamanya tetap ada.</li>
              <li>Nominal bisa diganti saat menerbitkan, misalnya untuk satu angkatan.</li>
            </ul>
          </Card>
        </div>
      </div>

      {editing && <AmountDialog fee={editing} onClose={() => setEditing(null)} onSave={(value) => update(editing, { defaultAmount: value }).then(() => setEditing(null))} />}
    </PageMain>
  );
}

function AmountDialog({ fee, onClose, onSave }: { fee: FeeType; onClose: () => void; onSave: (value: number) => Promise<void> }) {
  const [text, setText] = useState(String(fee.defaultAmount));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const value = parseRupiah(text);

  async function save() {
    if (value === null) return setError('Nominal harus angka rupiah, tanpa koma.');
    setBusy(true);
    try {
      await onSave(value);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Nominal ${fee.name}`}
      description="Berlaku untuk tagihan yang terbit setelah ini. Tagihan yang sudah terbit tidak berubah."
      actions={
        <Button disabled={busy} onClick={() => void save()}>
          Simpan nominal
        </Button>
      }
    >
      <Field label="Nominal baru (rupiah)" hint={value !== null ? `Terbaca ${rupiah(value)}` : undefined} {...(error ? { error } : {})}>
        <Input inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
    </Dialog>
  );
}
