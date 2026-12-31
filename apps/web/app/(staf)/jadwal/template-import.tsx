'use client';

import {
  CreateScheduleImportResponse,
  SCHEDULE_IMPORT_MAX_BYTES,
  ScheduleImportPreview,
  ScheduleImportResult,
  XLSX_CONTENT_TYPE,
} from '@absah/contracts';
import { Banner, Button, Card, Table, TableBody, TableHead, TableRow, Td, Th, messages } from '@absah/ui';
import { Download } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { useWorkspace } from '@/lib/workspace';

type Step = 'idle' | 'downloading' | 'checking' | 'applying';

const t = messages.schedule;
const STEPS = [
  [t.importStepDownload, t.importStepDownloadBody],
  [t.importStepEdit, t.importStepEditBody],
  [t.importStepUpload, t.importStepUploadBody],
] as const;

/** Download the template (current lessons), fill it in Excel, upload, check the preview, apply. */
export function TemplateImport({ onApplied }: { onApplied: () => Promise<void> }) {
  const { schoolId } = useWorkspace();
  const [step, setStep] = useState<Step>('idle');
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [preview, setPreview] = useState<ScheduleImportPreview | null>(null);
  const [done, setDone] = useState<ScheduleImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const commitKey = useRef<string | null>(null);

  async function run(next: Step, action: () => Promise<void>) {
    setStep(next);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tidak bisa terhubung. Coba lagi.');
    } finally {
      setStep('idle');
    }
  }

  const download = () =>
    run('downloading', async () => {
      const res = await fetch('/api/v1/schedule/template.xlsx', { headers: { 'x-school-id': schoolId ?? '' }, credentials: 'same-origin' });
      if (!res.ok) throw new Error('download failed');
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = 'template-jadwal-absah.xlsx';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    });

  const check = (id: string) => async () => {
    commitKey.current = null;
    setPreview(await api(`/schedule/imports/${id}/preview`, ScheduleImportPreview, { method: 'POST', schoolId }));
  };

  const upload = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get('file');
    if (!(file instanceof File) || file.size === 0) return setError('Pilih berkas template jadwal (.xlsx).');
    if (file.size > SCHEDULE_IMPORT_MAX_BYTES) return setError('Berkas maksimal 2 MB.');
    setDone(null);
    void run('checking', async () => {
      const contentType = file.type === XLSX_CONTENT_TYPE ? XLSX_CONTENT_TYPE : 'application/octet-stream';
      const created = await api('/schedule/imports', CreateScheduleImportResponse, {
        method: 'POST',
        body: { fileName: file.name, fileSize: file.size, contentType },
        schoolId,
        idempotencyKey: newIdempotencyKey(),
      });
      const put = await fetch(created.upload.url, { method: 'PUT', headers: created.upload.headers, body: file });
      if (!put.ok) throw new Error('upload failed');
      setUploadId(created.uploadId);
      await check(created.uploadId)();
    });
  };

  const apply = () => {
    if (!uploadId || !preview) return;
    commitKey.current ??= newIdempotencyKey();
    const key = commitKey.current;
    void run('applying', async () => {
      try {
        const body = { fingerprint: preview.fingerprint };
        setDone(await api(`/schedule/imports/${uploadId}/commit`, ScheduleImportResult, { method: 'POST', body, schoolId, idempotencyKey: key }));
        setPreview(null);
        setUploadId(null);
        await onApplied();
      } catch (err) {
        // The school data changed since the preview: show the fresh preview instead.
        if (err instanceof ApiError && (err.body.details as { reason?: string } | undefined)?.reason === 'stale_preview') {
          await check(uploadId)();
          throw new ApiError(409, { ...err.body, message: 'Data berubah sejak pratinjau. Periksa pratinjau terbaru, lalu terapkan lagi.' });
        }
        throw err;
      }
    });
  };

  const busyText: Record<Step, string> = { idle: '', downloading: 'Menyiapkan template…', checking: 'Memeriksa berkas…', applying: 'Menerapkan jadwal…' };

  return (
    <section className="flex flex-col gap-4">
      <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-3">
        {STEPS.map(([title, text], i) => (
          <Card as="li" key={title} className="flex gap-3">
            <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-papan-soft text-small font-bold text-papan">
              {i + 1}
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="m-0 text-body-strong">{title}</h2>
              <p className="m-0 text-small text-tinta-muted">{text}</p>
            </div>
          </Card>
        ))}
      </ol>

      <Card className="flex flex-col gap-4">
        <Button type="button" variant="secondary" className="self-start" disabled={step !== 'idle'} onClick={() => void download()}>
          <Download aria-hidden strokeWidth={1.75} className="size-4" /> Unduh template
        </Button>

        <form className="flex flex-wrap items-end gap-3 rounded-ubin border border-dashed border-batas-lembut bg-ubin p-4" onSubmit={upload}>
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-small font-semibold text-tinta">
            Template jadwal yang sudah diisi (.xlsx)
            <input
              className="box-border w-full rounded-kontrol border border-batas-lembut bg-kapur-raised p-2 font-[inherit] text-small font-medium text-tinta file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-papan-soft file:px-3 file:py-1 file:font-semibold file:text-papan"
              name="file"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            />
          </label>
          <Button type="submit" variant={preview && preview.errors.length === 0 && preview.lessons > 0 ? 'primary' : 'stabilo'} disabled={step !== 'idle'}>
            Unggah dan periksa
          </Button>
        </form>

        {step !== 'idle' && (
          <p role="status" className="m-0 text-small text-tinta-muted">
            {busyText[step]}
          </p>
        )}
        {error && <Banner kind="error">{error}</Banner>}
        {done && (
          <p className="m-0 text-small font-semibold text-papan" role="status">
            Jadwal diterapkan: {done.lessons} pelajaran untuk {done.classes.join(', ')}.
          </p>
        )}
      </Card>

      {preview && (
        <Card as="section" aria-label="Pratinjau jadwal" className="flex flex-col gap-3">
          <h2 className="m-0 text-h2">Pratinjau</h2>
          <p className="m-0 text-body">
            {preview.lessons} pelajaran untuk {preview.classes.length} rombel ({preview.classes.join(', ') || '-'}).
            {preview.newSubjects.length > 0 && ` Mapel baru: ${preview.newSubjects.join(', ')}.`}
          </p>
          {preview.errors.length > 0 && (
            <>
              <p className="m-0 text-body text-alpa">Perbaiki {preview.errors.length} masalah ini di Excel, lalu unggah lagi.</p>
              <Table caption="Masalah di berkas" bare dense>
                <TableHead>
                  <TableRow>
                    <Th>Baris</Th>
                    <Th>Masalah</Th>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {preview.errors.map((e, i) => (
                    <TableRow key={i}>
                      <Td className="tabular-nums">{e.row}</Td>
                      <Td>{e.message}</Td>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </>
          )}
          {preview.errors.length === 0 && preview.lessons > 0 && (
            <Button variant="stabilo" type="button" className="self-start" disabled={step !== 'idle'} onClick={apply}>
              Terapkan jadwal
            </Button>
          )}
        </Card>
      )}
    </section>
  );
}
