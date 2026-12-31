'use client';

import { WorkspaceExport, WorkspaceExportDownload, WorkspaceExportList, WORKSPACE_EXPORT_RETENTION_DAYS } from '@absah/contracts';
import { Banner, Button, Card, Chip, cx, DataHeader, EmptyState, LoadingState, PageMain, type ChipTone, messages } from '@absah/ui';
import { CircleAlert, Download, FileArchive, FileCheck, FileX, Images, Loader, ShieldCheck, Table2, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { availableUntil, downloadFailure, type DownloadFailure, EXPORT_POLL_MS, EXPORT_STATUS_LABELS, exportSummary, hasQueued } from '@/lib/workspace-export';
import { useWorkspace } from '@/lib/workspace';

const CONTENTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Table2, title: 'Tabel data', text: 'Siswa, rombel, presensi, izin, dan lainnya, satu berkas CSV per tabel.' },
  { icon: Images, title: 'Berkas unggahan', text: 'Bila dipilih di bawah: foto, surat izin, dan lampiran.' },
  { icon: FileArchive, title: 'Satu berkas ZIP', text: 'Disiapkan di server, biasanya beberapa menit.' },
];
const LOOK: Record<WorkspaceExport['status'], { icon: LucideIcon; tone: ChipTone; tile: string }> = {
  queued: { icon: Loader, tone: 'stabilo', tile: 'bg-stabilo-soft text-tinta' },
  done: { icon: FileCheck, tone: 'hadir', tile: 'bg-hadir-soft text-hadir' },
  failed: { icon: CircleAlert, tone: 'alpa', tile: 'bg-alpa-soft text-alpa' },
  expired: { icon: FileX, tone: 'neutral', tile: 'bg-ubin text-tinta-muted' },
};

const dateTime = (timezone: string, iso: string) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: timezone, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));

/** A message that appears away from the tapped button is brought on screen; "nearest" does nothing when it already is. */
const reveal = (el: HTMLElement | null) => {
  el?.scrollIntoView({ block: 'nearest' });
};

/** Unduh data sekolah (PLT-11): the admin takes the school's data along as a ZIP of CSV files and uploaded files. */
export default function EksporDataPage() {
  const { schoolId, me, isAdmin } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [items, setItems] = useState<WorkspaceExport[] | null>(null);
  const [includeFiles, setIncludeFiles] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // A download that did not happen is said beside its own button, per export.
  const [failures, setFailures] = useState<Partial<Record<string, DownloadFailure>>>({});
  const requestKey = useRef<string | null>(null);

  const load = useCallback(() => api('/workspace/exports', WorkspaceExportList, { schoolId }).then((r) => r.items), [schoolId]);

  useEffect(() => {
    if (!schoolId || !isAdmin) return;
    let timer: number | undefined;
    let stopped = false;
    const tick = () =>
      load()
        .then((list) => {
          if (stopped) return;
          setItems(list);
          if (hasQueued(list)) timer = window.setTimeout(tick, EXPORT_POLL_MS);
        })
        .catch((err: unknown) => {
          if (!stopped) setMessage({ ok: false, text: err instanceof ApiError ? err.message : 'Tidak bisa memuat daftar unduhan.' });
        });
    void tick();
    // After a request the page restarts the poll through this event instead of reaching into the effect.
    window.addEventListener('absah:export-requested', tick);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener('absah:export-requested', tick);
    };
  }, [schoolId, isAdmin, load]);

  async function request() {
    requestKey.current ??= newIdempotencyKey();
    setBusy(true);
    setMessage(null);
    try {
      await api('/workspace/exports', WorkspaceExport, { method: 'POST', body: { includeFiles }, schoolId, idempotencyKey: requestKey.current });
      requestKey.current = null;
      setMessage({ ok: true, text: 'Permintaan diterima. Berkas sedang disiapkan; halaman ini diperbarui sendiri.' });
      window.dispatchEvent(new Event('absah:export-requested'));
    } catch (err) {
      if (err instanceof ApiError) requestKey.current = null; // an answer ends the action; a lost reply keeps the key
      setMessage({ ok: false, text: err instanceof ApiError ? err.message : 'Tidak terkirim. Periksa sinyal, lalu coba lagi.' });
    } finally {
      setBusy(false);
    }
  }

  async function download(id: string) {
    // The tab is opened inside the click so a popup blocker lets it through; the link is only known after the call.
    const tab = window.open('', '_blank');
    setFailures((f) => ({ ...f, [id]: undefined }));
    try {
      const link = await api(`/workspace/exports/${id}/download`, WorkspaceExportDownload, { schoolId });
      if (tab) tab.location.href = link.url;
      else window.location.assign(link.url);
    } catch (err) {
      tab?.close();
      setFailures((f) => ({ ...f, [id]: downloadFailure(err) }));
      // The refusal may mean the list is out of date (the file has expired meanwhile).
      void load()
        .then(setItems)
        .catch(() => undefined);
    }
  }

  if (!isAdmin) {
    return (
      <PageMain>
        <EmptyState kind="noAccess" title="Unduh data sekolah hanya untuk admin sekolah." />
      </PageMain>
    );
  }

  const queued = items ? hasQueued(items) : false;
  return (
    <PageMain width="full">
      <DataHeader title="Unduh data sekolah" subtitle="Bawa semua data sekolah dalam satu berkas ZIP: tabel yang bisa dibuka di Excel dan berkas unggahan." />
      {message && (
        <div ref={reveal} className="scroll-mt-20">
          {message.ok ? (
            <Banner kind="info" title="Tersimpan">
              {message.text}
            </Banner>
          ) : (
            <Banner kind="error">{message.text}</Banner>
          )}
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <Card as="section" padding="lg" aria-labelledby="buat" className="flex flex-col gap-4">
            <h2 id="buat" className="m-0 text-h2">
              Siapkan berkas baru
            </h2>
            <ul className="m-0 flex list-none flex-col gap-3 p-0 text-isi">
              {CONTENTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-ubin bg-papan-soft text-papan">
                    <Icon strokeWidth={1.75} className="size-4" />
                  </span>
                  <span className="flex flex-col">
                    <span className="font-semibold">{title}</span>
                    <span className="text-small text-tinta-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <label className="flex items-start gap-3 rounded-kontrol border border-hairline p-3 text-isi">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={includeFiles}
                disabled={busy || queued}
                onChange={(e) => {
                  requestKey.current = null; // a different answer is a new action
                  setIncludeFiles(e.target.checked);
                }}
              />
              <span className="flex flex-col">
                <span className="font-semibold">Sertakan berkas unggahan</span>
                <span className="text-small text-tinta-muted">Foto, surat izin, dan lampiran. Berkasnya jadi lebih besar.</span>
              </span>
            </label>
            <Button variant="stabilo" loading={busy} disabled={busy || queued} className="w-full sm:w-auto sm:self-start" onClick={() => void request()}>
              {queued ? 'Sedang dibuat…' : 'Siapkan berkas'}
            </Button>
          </Card>
          <Card as="section" aria-labelledby="aman" tone="muted" className="flex flex-col gap-2">
            <h2 id="aman" className="m-0 flex items-center gap-2 text-body-strong">
              <ShieldCheck aria-hidden strokeWidth={1.75} className="size-4 text-papan" /> Jaga berkas ini
            </h2>
            <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
              <li>Isinya data semua siswa. Simpan di tempat aman dan jangan dibagikan.</li>
              <li>Berkas dihapus otomatis {WORKSPACE_EXPORT_RETENTION_DAYS} hari setelah dibuat.</li>
              <li>Setiap unduhan tercatat atas nama Anda.</li>
              <li>{messages.pengaduan.exportNote}</li>
            </ul>
          </Card>
        </div>

        <section className="flex min-w-0 flex-col gap-3" aria-labelledby="riwayat">
          <h2 id="riwayat" className="m-0 text-body-strong">
            Riwayat unduhan
          </h2>
          {!items && !message && <LoadingState variant="rows" label="Memuat riwayat unduhan" />}
          {items?.length === 0 && (
            <EmptyState kind="empty" title="Belum ada unduhan.">
              Berkas yang Anda siapkan muncul di sini.
            </EmptyState>
          )}
          {items && items.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {items.map((e) => (
                <ExportRow
                  key={e.id}
                  item={e}
                  timezone={timezone}
                  failure={failures[e.id]}
                  preparing={busy}
                  canPrepare={!busy && !queued}
                  onDownload={() => void download(e.id)}
                  onPrepare={() => void request()}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </PageMain>
  );
}

/** One export in the history. A file the API will never hand out again offers a new one in place of "Unduh". */
function ExportRow({
  item: e,
  timezone,
  failure,
  preparing,
  canPrepare,
  onDownload,
  onPrepare,
}: {
  item: WorkspaceExport;
  timezone: string;
  failure: DownloadFailure | undefined;
  preparing: boolean;
  canPrepare: boolean;
  onDownload: () => void;
  onPrepare: () => void;
}) {
  const outdated = failure?.outdated === true;
  const look = LOOK[outdated ? 'failed' : e.status];
  const Icon = look.icon;
  const finishedAt = e.status === 'done' ? e.finishedAt : null;
  return (
    <Card as="li" aria-label={`Unduhan ${dateTime(timezone, e.createdAt)}`} className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <span aria-hidden className={cx('inline-flex size-10 shrink-0 items-center justify-center rounded-ubin', look.tile)}>
        <Icon strokeWidth={1.75} className={cx('size-5', e.status === 'queued' && 'motion-spin')} />
      </span>
      <span className="flex min-w-48 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <Chip tone={look.tone}>{outdated ? messages.dataExport.outdatedLabel : EXPORT_STATUS_LABELS[e.status]}</Chip>
          <span className="text-small text-tinta-muted">diminta {dateTime(timezone, e.createdAt)}</span>
        </span>
        <span className="text-isi">{exportSummary(e)}</span>
        {finishedAt && !outdated && <span className="text-small text-tinta-muted">Tersedia sampai {dateTime(timezone, availableUntil(finishedAt))}.</span>}
      </span>
      {finishedAt && (
        // One button in one place, so keyboard focus stays when "Unduh" turns into "Siapkan berkas baru".
        <Button variant="secondary" disabled={outdated && !canPrepare} loading={outdated && preparing} onClick={outdated ? onPrepare : onDownload}>
          {outdated ? (
            messages.dataExport.prepareNew
          ) : (
            <>
              <Download aria-hidden strokeWidth={1.75} className="size-4" /> Unduh {e.fileName ?? 'berkas'}
            </>
          )}
        </Button>
      )}
      {failure && (
        <p ref={reveal} role="alert" className="m-0 w-full text-small text-alpa">
          {failure.text}
        </p>
      )}
    </Card>
  );
}
