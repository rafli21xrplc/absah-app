'use client';

import { ExportDownload, ExportJob, type ClassStream, type ExportFormat } from '@absah/contracts';
import { Button, Card, Spinner, cx } from '@absah/ui';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { useCapability } from '@/lib/capabilities';
import { STREAM_LABELS } from '@/lib/report';
import { useWorkspace } from '@/lib/workspace';

const POLL_MS = 2000;
const TARGET_LABELS = { erapor: 'e-Rapor', rdm: 'RDM (uji coba)' } as const;

/**
 * Semester rekap files (RKP-02, RKP-03): the worker builds them, this polls until done and then opens
 * the 5-minute download link. Without classId the file covers every rombel.
 */
export function ExportButtons({ semesterId, classId, stream, note }: { semesterId: string; classId?: string; stream?: ClassStream; note?: string }) {
  const { schoolId } = useWorkspace();
  const target = useCapability('report.target') ?? 'erapor';
  const [busy, setBusy] = useState<ExportFormat | 'character' | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // Stops polling when the page is left. Reset on mount: StrictMode mounts, cleans up and mounts again.
  const cancelled = useRef(false);
  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  /** `character`: the semester character report of the rombel (KEG-04), a PDF with one page per student. */
  async function run(format: ExportFormat | 'character') {
    if (!schoolId) return;
    setBusy(format);
    setMessage({ ok: true, text: 'Menyiapkan berkas…' });
    try {
      let job =
        format === 'character'
          ? await api('/exports/character-reports', ExportJob, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body: { semesterId, classId } })
          : await api('/exports', ExportJob, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body: { format, semesterId, classId, stream } });
      while (job.status === 'queued') {
        await new Promise((r) => setTimeout(r, POLL_MS));
        if (cancelled.current) return;
        job = await api(`/exports/${job.id}`, ExportJob, { schoolId });
      }
      if (job.status !== 'done') {
        setMessage({ ok: false, text: job.error ?? 'Berkas gagal dibuat. Coba lagi.' });
        return;
      }
      const link = await api(`/exports/${job.id}/download`, ExportDownload, { schoolId });
      window.location.assign(link.url);
      setMessage({ ok: true, text: `${link.fileName} diunduh.` });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof ApiError ? err.message : 'Berkas gagal dibuat. Coba lagi.' });
    } finally {
      setBusy(null);
    }
  }

  const button = (format: ExportFormat | 'character', Icon: typeof FileText, label: string) => (
    <Button variant="secondary" disabled={busy !== null} onClick={() => void run(format)}>
      {busy === format ? <Spinner size={16} /> : <Icon aria-hidden strokeWidth={1.75} className="size-4" />}
      {busy === format ? 'Menyiapkan…' : label}
    </Button>
  );

  return (
    <Card as="section" aria-labelledby="ekspor" className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-papan-soft text-papan">
          <Download strokeWidth={1.75} className="size-5" />
        </span>
        <div className="flex flex-col">
          <h2 id="ekspor" className="m-0 text-body-strong">
            Unduh rekap semester{stream ? ` jurusan ${STREAM_LABELS[stream]}` : ''}
          </h2>
          {message ? (
            <p role={message.ok ? 'status' : 'alert'} className={cx('m-0 text-small', message.ok ? 'text-tinta-muted' : 'font-semibold text-alpa')}>
              {message.text}
            </p>
          ) : (
            <p className="m-0 text-small text-tinta-muted">{note ?? (classId ? 'Berkas untuk rombel ini.' : stream ? 'Berkas untuk semua rombel jurusan ini.' : 'Berkas untuk semua rombel.')}</p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {button('xlsx', FileSpreadsheet, `Excel untuk ${TARGET_LABELS[target]}`)}
        {button('pdf', FileText, 'PDF arsip (tanda tangan)')}
        {classId && button('character', FileText, 'Rapor karakter (PDF)')}
      </div>
    </Card>
  );
}

/** In place of the buttons when the period is a day or a range. */
export function ExportHint() {
  return (
    <Card tone="muted" className="flex items-center gap-3 text-small text-tinta-muted">
      <Download aria-hidden strokeWidth={1.75} className="size-5 shrink-0" />
      Pilih semester untuk mengunduh berkas e-Rapor dan arsip PDF.
    </Card>
  );
}
