'use client';

import { TppkCaseDetail } from '@absah/contracts';
import { Badge, Banner, Button, Card, cx, DataHeader, Dialog, ErrorState, Field, LoadingState, PageMain, Select, Textarea, messages } from '@absah/ui';
import { CircleCheck, Footprints, NotebookPen, RotateCcw, type LucideIcon } from 'lucide-react';
import { use, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { CASE_STATUS_LABELS, CATEGORY_LABELS, EVENT_LABELS } from '@/lib/tppk';
import { useWorkspace } from '@/lib/workspace';
import { BoardLink, when } from '../../parts';

type Action = 'catatan' | 'langkah' | 'tutup' | 'buka';
type EventKind = keyof typeof EVENT_LABELS;

const EVENT_STYLE: Record<EventKind, { icon: LucideIcon; dot: string }> = {
  langkah: { icon: Footprints, dot: 'bg-papan text-on-papan' },
  catatan: { icon: NotebookPen, dot: 'bg-kapur text-tinta-muted' },
  ditutup: { icon: CircleCheck, dot: 'bg-hadir text-on-papan' },
  dibuka_kembali: { icon: RotateCcw, dot: 'bg-telat-soft text-telat' },
};

const ACTION_HINT: Record<Action, string> = {
  langkah: messages.pengaduan.hintStep,
  catatan: messages.pengaduan.hintNote,
  tutup: 'Hasil akhir penanganan. Pelapor akan melihat status "Selesai".',
  buka: 'Mengapa kasus ini perlu ditangani lagi.',
};

/** A case: the report, every step in order, and the next step, closing or reopening. */
export default function KasusPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { schoolId } = useWorkspace();
  const [detail, setDetail] = useState<TppkCaseDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<Action>('langkah');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // One key per write until it went through; editing makes it a new write.
  const key = useRef<string | null>(null);

  const load = useCallback(() => {
    if (!schoolId) return;
    api(`/tppk/cases/${id}`, TppkCaseDetail, { schoolId })
      .then((d) => {
        setLoadError(null);
        setDetail(d);
      })
      .catch((err: unknown) => setLoadError(err instanceof ApiError ? err.message : 'Tidak bisa memuat kasus.'));
  }, [schoolId, id]);
  useEffect(load, [load]);

  const closed = detail?.status === 'closed';
  const effective: Action = closed ? 'buka' : action;

  async function send() {
    setConfirming(false);
    key.current ??= newIdempotencyKey();
    setBusy(true);
    setError(null);
    const path = effective === 'tutup' ? 'close' : effective === 'buka' ? 'reopen' : 'events';
    const body = effective === 'catatan' || effective === 'langkah' ? { kind: effective, note } : { note };
    try {
      setDetail(await api(`/tppk/cases/${id}/${path}`, TppkCaseDetail, { method: 'POST', schoolId, idempotencyKey: key.current, body }));
      key.current = null;
      setNote('');
      setAction('langkah');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (effective === 'tutup') setConfirming(true);
    else void send();
  }

  if (!detail) {
    return (
      <PageMain width="full">
        <DataHeader title="Kasus" actions={<BoardLink />} />
        {loadError ? <ErrorState title={loadError} onRetry={load} /> : <LoadingState variant="detail" label="Memuat kasus" />}
      </PageMain>
    );
  }

  const steps = detail.events.filter((e) => e.kind === 'langkah').length;
  const label = effective === 'tutup' ? 'Hasil penanganan' : effective === 'buka' ? 'Alasan dibuka kembali' : 'Isi';

  return (
    <PageMain width="full">
      <DataHeader
        title={detail.summary}
        subtitle={`${detail.category ? `${CATEGORY_LABELS[detail.category].label} · ` : ''}dibuka ${when(detail.openedAt)}${detail.openedBy ? ` oleh ${detail.openedBy.name}` : ''}`}
        actions={<BoardLink />}
      />
      <ul aria-label="Tentang kasus" className="m-0 flex list-none flex-wrap gap-2 p-0">
        <li>
          <Badge tone={closed ? 'hadir' : 'telat'}>{CASE_STATUS_LABELS[detail.status]}</Badge>
        </li>
        <li>
          <Badge tone="netral">
            {steps} langkah · {detail.events.length} catatan penanganan
          </Badge>
        </li>
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <Card as="section" aria-labelledby="langkah" className="flex flex-col gap-4">
          <h2 id="langkah" className="m-0 text-body-strong">
            Penanganan
          </h2>
          {detail.events.length === 0 && <p className="m-0 text-small text-tinta-muted">{messages.pengaduan.caseEmpty}</p>}
          <ol aria-label="Riwayat penanganan" className="m-0 flex list-none flex-col p-0">
            {detail.events.map((e, i) => {
              const style = EVENT_STYLE[e.kind];
              const Icon = style.icon;
              return (
                <li key={e.id} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < detail.events.length - 1 && <span aria-hidden className="absolute left-4 top-9 bottom-0 w-px bg-garis" />}
                  <span aria-hidden className={cx('relative inline-flex size-8 shrink-0 items-center justify-center rounded-full', style.dot)}>
                    <Icon strokeWidth={1.75} className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-isi-strong">{EVENT_LABELS[e.kind]}</span>
                      <span className="text-small text-tinta-muted">
                        {when(e.createdAt)}
                        {e.createdBy ? ` · ${e.createdBy.name}` : ''}
                      </span>
                    </span>
                    <p className="m-0 whitespace-pre-wrap text-isi">{e.note}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>

        <div className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-4">
          <Card as="section" aria-labelledby="tulis" className="flex flex-col gap-3">
            <h2 id="tulis" className="m-0 text-body-strong">
              {closed ? 'Buka kembali kasus' : 'Catat penanganan'}
            </h2>
            {!closed && (
              <div className="flex flex-col gap-2 text-small text-tinta-muted">
                <p className="m-0">{messages.pengaduan.caseRoute}</p>
                <p className="m-0">{messages.pengaduan.caseNoPokja}</p>
                <p className="m-0">{messages.pengaduan.caseCare}</p>
              </div>
            )}
            <form className="flex flex-col gap-3" onSubmit={submit}>
              {!closed && (
                <Field label="Jenis">
                  <Select value={action} onChange={(e) => setAction(e.target.value as Action)}>
                    <option value="langkah">Langkah yang diambil</option>
                    <option value="catatan">Catatan</option>
                    <option value="tutup">Tutup kasus</option>
                  </Select>
                </Field>
              )}
              <Field label={label} hint={ACTION_HINT[effective]}>
                <Textarea
                  rows={5}
                  value={note}
                  maxLength={4000}
                  onChange={(e) => {
                    key.current = null;
                    setNote(e.target.value);
                  }}
                />
              </Field>
              {error && <Banner kind="error">{error}</Banner>}
              <Button type="submit" variant={effective === 'tutup' ? 'secondary' : 'stabilo'} disabled={busy || note.trim().length < 2}>
                {busy ? 'Menyimpan…' : effective === 'tutup' ? 'Tutup kasus' : effective === 'buka' ? 'Buka kembali' : 'Simpan'}
              </Button>
            </form>
          </Card>

          {detail.report && (
            <Card tone="muted" className="flex flex-col gap-2">
              <details>
                <summary className="cursor-pointer text-body-strong">Kronologi dari laporan</summary>
                <p className="mb-0 mt-2 whitespace-pre-wrap text-small">{detail.report.chronology}</p>
                <p className="mb-0 mt-2 text-small text-tinta-muted">
                  {detail.report.reporter ? `Pelapor: ${detail.report.reporter.name ?? detail.report.reporter.account?.name ?? 'tanpa nama'}` : 'Pelapor anonim.'}
                </p>
              </details>
            </Card>
          )}
        </div>
      </div>

      <Dialog
        alert
        open={confirming}
        onOpenChange={setConfirming}
        title="Tutup kasus ini?"
        description='Pelapor akan melihat status "Selesai". Kasus bisa dibuka kembali bila perlu.'
        actions={
          <Button disabled={busy} onClick={() => void send()}>
            Ya, tutup kasus
          </Button>
        }
      />
    </PageMain>
  );
}
