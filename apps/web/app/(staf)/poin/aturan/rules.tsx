'use client';

import { PointRule, PointRuleList } from '@absah/contracts';
import { Banner, Button, Chip, Dialog, EmptyState, Field, Input, LoadingState, SegmentedControl, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { amountOf, isValidAmount, POINT_KIND_LABELS, signedForKind, signedPoints } from '@/lib/ksw';
import { ToolbarSearch } from '../../rekap/parts';

export const messageOf = (err: unknown) => (err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu kirim lagi.');

const KINDS = ['violation', 'achievement'] as const;

/** The rules, pelanggaran first, by category and name; admin and wakasek add, change the points of, and switch them off. */
export function Rules({ schoolId, manage, onCount }: { schoolId: string | null; manage: boolean; onCount: (n: number) => void }) {
  const [rules, setRules] = useState<PointRule[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<PointRule | null>(null);

  const load = useCallback(() => {
    if (!schoolId) return;
    api(`/point-rules?all=${manage}`, PointRuleList, { schoolId })
      .then((r) => {
        setRules(r.items);
        onCount(r.items.length);
      })
      .catch(() => {
        setRules([]);
        setError('Tidak bisa memuat aturan.');
      });
  }, [schoolId, manage, onCount]);
  useEffect(load, [load]);

  async function update(rule: PointRule, fields: { active?: boolean; points?: number }) {
    setError(null);
    try {
      await api(`/point-rules/${rule.id}`, PointRule, { method: 'PUT', schoolId, idempotencyKey: newIdempotencyKey(), body: fields });
      load();
    } catch (err) {
      setError(messageOf(err));
    }
  }

  const needle = query.trim().toLocaleLowerCase('id');
  const rows = useMemo(
    () =>
      (rules ?? [])
        .filter((r) => !needle || `${r.name} ${r.category}`.toLocaleLowerCase('id').includes(needle))
        .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.category.localeCompare(b.category, 'id') || a.name.localeCompare(b.name, 'id')),
    [rules, needle],
  );
  const categories = useMemo(() => [...new Set((rules ?? []).map((r) => r.category))].sort((a, b) => a.localeCompare(b, 'id')), [rules]);

  return (
    <section className="flex flex-col gap-3" aria-label="Aturan poin">
      {error && <Banner kind="error">{error}</Banner>}
      {rules === null ? (
        <LoadingState variant="table" />
      ) : rules.length === 0 ? (
        <EmptyState
          kind="empty"
          title="Belum ada aturan poin."
          action={manage ? <Button variant="stabilo" onClick={() => setAdding(true)}>Aturan baru</Button> : undefined}
        >
          {manage ? 'Tambahkan pelanggaran dan prestasi yang bisa dicatat guru.' : 'Wakasek atau admin menambahkannya.'}
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <ToolbarSearch>
              <Input type="search" className="w-full" aria-label="Cari aturan" placeholder="Cari aturan atau kategori" value={query} onChange={(e) => setQuery(e.target.value)} />
            </ToolbarSearch>
            {manage && (
              <Button variant="stabilo" className="sm:ml-auto" onClick={() => setAdding(true)}>
                Aturan baru
              </Button>
            )}
          </div>
          {rows.length === 0 ? (
            <EmptyState kind="search" title="Tidak ada aturan yang cocok." />
          ) : (
            <Table caption="Aturan poin" className="min-w-180" dense>
              <TableHead>
                <TableRow>
                  <Th>Aturan</Th>
                  <Th>Kategori</Th>
                  <Th>Jenis</Th>
                  <Th>Poin</Th>
                  {manage && <Th>Aksi</Th>}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <Th scope="row">
                      <span className="flex flex-wrap items-center gap-2">
                        {r.name}
                        {!r.active && <Chip tone="telat">Nonaktif</Chip>}
                      </span>
                    </Th>
                    <Td>{r.category}</Td>
                    <Td>
                      <Chip tone={r.kind === 'violation' ? 'alpa' : 'hadir'}>{POINT_KIND_LABELS[r.kind]}</Chip>
                    </Td>
                    <Td className="font-bold tabular-nums">{signedPoints(r.points)}</Td>
                    {manage && (
                      <Td>
                        <span className="flex flex-wrap gap-2">
                          <Button variant="secondary" size="36" onClick={() => setEditing(r)}>
                            Ubah poin
                          </Button>
                          <Button variant="secondary" size="36" onClick={() => void update(r, { active: !r.active })}>
                            {r.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </Button>
                        </span>
                      </Td>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </>
      )}
      {manage && <NewRule open={adding} onOpenChange={setAdding} schoolId={schoolId} categories={categories} onSaved={load} />}
      {manage && <EditPoints rule={editing} onClose={() => setEditing(null)} onSave={(rule, points) => update(rule, { points })} />}
    </section>
  );
}

function NewRule({ open, onOpenChange, schoolId, categories, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; schoolId: string | null; categories: string[]; onSaved: () => void }) {
  const [kind, setKind] = useState<PointRule['kind']>('violation');
  const [category, setCategory] = useState('');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('5');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef<string | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    if (category.trim().length < 2 || name.trim().length < 2) return setError('Tulis kategori dan nama aturan.');
    if (!isValidAmount(n)) return setError('Poin harus bilangan bulat 1 sampai 100.');
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    try {
      await api('/point-rules', PointRule, { method: 'POST', schoolId, idempotencyKey: key.current, body: { kind, category, name, points: signedForKind(kind, n) } });
      key.current = null;
      setName('');
      onOpenChange(false);
      onSaved();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Aturan baru"
      description="Guru bisa langsung memakainya saat mencatat poin. Aturan tidak bisa dihapus, hanya dinonaktifkan."
      actions={
        <Button type="submit" form="aturan-baru" loading={busy}>
          Tambah aturan
        </Button>
      }
    >
      <form id="aturan-baru" className="flex flex-col gap-4" onSubmit={(e) => void create(e)} noValidate>
        {error && <Banner kind="error">{error}</Banner>}
        <SegmentedControl
          label="Jenis"
          value={kind}
          onChange={(v) => {
            key.current = null;
            setKind(v);
          }}
          options={KINDS.map((k) => ({ value: k, label: POINT_KIND_LABELS[k] }))}
        />
        <Field label="Kategori">
          <Input
            list="kategori-aturan"
            value={category}
            maxLength={40}
            onChange={(e) => {
              key.current = null;
              setCategory(e.target.value);
            }}
          />
          <datalist id="kategori-aturan">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Nama aturan">
          <Input
            value={name}
            maxLength={100}
            onChange={(e) => {
              key.current = null;
              setName(e.target.value);
            }}
          />
        </Field>
        <Field label="Jumlah poin" hint={kind === 'violation' ? 'Dikurangkan dari total siswa (1 sampai 100).' : 'Ditambahkan ke total siswa (1 sampai 100).'}>
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            value={amount}
            onChange={(e) => {
              key.current = null;
              setAmount(e.target.value);
            }}
          />
        </Field>
      </form>
    </Dialog>
  );
}

function EditPoints({ rule, onClose, onSave }: { rule: PointRule | null; onClose: () => void; onSave: (rule: PointRule, points: number) => Promise<void> }) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<PointRule | null>(null);
  // The box starts at the rule's own points each time a rule is opened.
  if (rule && rule !== shown) {
    setShown(rule);
    setAmount(String(amountOf(rule.points)));
    setError(null);
  }
  return (
    <Dialog
      open={rule !== null}
      onOpenChange={(open) => !open && onClose()}
      title={rule ? `Ubah poin: ${rule.name}` : 'Ubah poin'}
      description="Catatan yang sudah ada tidak berubah; poin baru dipakai untuk catatan berikutnya."
      actions={
        <Button
          onClick={() => {
            const n = Number(amount);
            if (!rule) return;
            if (!isValidAmount(n)) return setError('Poin harus bilangan bulat 1 sampai 100.');
            void onSave(rule, signedForKind(rule.kind, n)).then(onClose);
          }}
        >
          Simpan poin
        </Button>
      }
    >
      <Field label="Poin baru" hint={rule?.kind === 'violation' ? 'Dikurangkan dari total siswa (1 sampai 100).' : 'Ditambahkan ke total siswa (1 sampai 100).'} error={error ?? undefined}>
        <Input type="number" inputMode="numeric" min={1} max={100} value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
    </Dialog>
  );
}
