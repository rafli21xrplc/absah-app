'use client';

import { PointThreshold, PointThresholdList } from '@absah/contracts';
import { Banner, Button, Chip, Dialog, EmptyState, Field, Input, LoadingState, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, newIdempotencyKey } from '@/lib/api';
import { messageOf } from './rules';

/** The tiers: when a student's pelanggaran points reach one, a follow-up task opens (and the parents may be told). */
export function Thresholds({ schoolId, manage, onCount }: { schoolId: string | null; manage: boolean; onCount: (n: number) => void }) {
  const [tiers, setTiers] = useState<PointThreshold[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    if (!schoolId) return;
    api(`/point-thresholds?all=${manage}`, PointThresholdList, { schoolId })
      .then((r) => {
        setTiers(r.items);
        onCount(r.items.length);
      })
      .catch(() => {
        setTiers([]);
        setError('Tidak bisa memuat ambang.');
      });
  }, [schoolId, manage, onCount]);
  useEffect(load, [load]);

  async function toggle(tier: PointThreshold) {
    setError(null);
    try {
      await api(`/point-thresholds/${tier.id}`, PointThreshold, { method: 'PUT', schoolId, idempotencyKey: newIdempotencyKey(), body: { active: !tier.active } });
      load();
    } catch (err) {
      setError(messageOf(err));
    }
  }

  return (
    <section className="flex flex-col gap-3" aria-label="Ambang poin pelanggaran">
      <p className="m-0 text-isi text-tinta-muted">Saat total poin pelanggaran seorang siswa di tahun ajaran ini mencapai ambang, siswa itu mendapat satu tugas tindak lanjut.</p>
      {error && <Banner kind="error">{error}</Banner>}
      {tiers === null ? (
        <LoadingState variant="table" />
      ) : tiers.length === 0 ? (
        <EmptyState kind="empty" title="Belum ada ambang." action={manage ? <Button variant="stabilo" onClick={() => setAdding(true)}>Ambang baru</Button> : undefined}>
          {manage ? 'Tanpa ambang, poin pelanggaran tidak memicu tugas tindak lanjut.' : 'Wakasek atau admin menambahkannya.'}
        </EmptyState>
      ) : (
        <>
          {manage && (
            <Button variant="stabilo" className="self-start" onClick={() => setAdding(true)}>
              Ambang baru
            </Button>
          )}
          <Table caption="Ambang poin" className="min-w-180" dense>
            <TableHead>
              <TableRow>
                <Th>Mulai dari</Th>
                <Th>Tingkat</Th>
                <Th>Tindak lanjut</Th>
                <Th>Orang tua</Th>
                {manage && <Th>Aksi</Th>}
              </TableRow>
            </TableHead>
            <TableBody>
              {tiers.map((t) => (
                <TableRow key={t.id}>
                  <Th scope="row" className="whitespace-nowrap tabular-nums">
                    {t.minPoints} poin
                  </Th>
                  <Td>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{t.label}</span>
                      {!t.active && <Chip tone="telat">Nonaktif</Chip>}
                    </span>
                  </Td>
                  <Td>{t.action}</Td>
                  <Td>{t.notifyParents ? <Chip tone="papan">Diberi tahu</Chip> : <span className="text-tinta-muted">Tidak</span>}</Td>
                  {manage && (
                    <Td>
                      <Button variant="secondary" size="36" onClick={() => void toggle(t)}>
                        {t.active ? 'Nonaktifkan' : 'Aktifkan'}
                      </Button>
                    </Td>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
      {manage && <NewThreshold open={adding} onOpenChange={setAdding} schoolId={schoolId} onSaved={load} />}
    </section>
  );
}

function NewThreshold({ open, onOpenChange, schoolId, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; schoolId: string | null; onSaved: () => void }) {
  const [minPoints, setMinPoints] = useState('25');
  const [label, setLabel] = useState('');
  const [action, setAction] = useState('');
  const [notifyParents, setNotifyParents] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef<string | null>(null);
  const again = () => {
    key.current = null;
  };

  async function create(e: FormEvent) {
    e.preventDefault();
    const n = Number(minPoints);
    if (!Number.isInteger(n) || n < 1 || n > 1000) return setError('Ambang harus bilangan bulat 1 sampai 1000.');
    if (label.trim().length < 2 || action.trim().length < 2) return setError('Tulis nama tingkat dan tindak lanjutnya.');
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    try {
      await api('/point-thresholds', PointThreshold, { method: 'POST', schoolId, idempotencyKey: key.current, body: { minPoints: n, label, action, notifyParents } });
      key.current = null;
      setLabel('');
      setAction('');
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
      title="Ambang baru"
      description="Berlaku untuk pelanggaran berikutnya. Ambang yang sudah dilewati siswa tidak membuat tugas baru."
      actions={
        <Button type="submit" form="ambang-baru" loading={busy}>
          Tambah ambang
        </Button>
      }
    >
      <form id="ambang-baru" className="flex flex-col gap-4" onSubmit={(e) => void create(e)} noValidate>
        {error && <Banner kind="error">{error}</Banner>}
        <Field label="Mulai dari (poin)" hint="Total poin pelanggaran yang memicu tugas (1 sampai 1000).">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            value={minPoints}
            onChange={(e) => {
              again();
              setMinPoints(e.target.value);
            }}
          />
        </Field>
        <Field label="Nama tingkat">
          <Input
            value={label}
            maxLength={60}
            onChange={(e) => {
              again();
              setLabel(e.target.value);
            }}
          />
        </Field>
        <Field label="Tindak lanjut">
          <Input
            value={action}
            maxLength={200}
            onChange={(e) => {
              again();
              setAction(e.target.value);
            }}
          />
        </Field>
        <label className="flex min-h-11 items-center gap-3 text-isi">
          <input
            type="checkbox"
            className="size-5 accent-papan"
            checked={notifyParents}
            onChange={(e) => {
              again();
              setNotifyParents(e.target.checked);
            }}
          />
          Beri tahu orang tua lewat WhatsApp
        </label>
      </form>
    </Dialog>
  );
}
