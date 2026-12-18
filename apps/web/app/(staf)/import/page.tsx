'use client';

import { CreateImportResponse, StudentImportList, StudentImportResponse, XLSX_CONTENT_TYPE } from '@absah/contracts';
import { Banner, Button, Card, DataHeader, PageMain, Spinner, cx, fill, messages } from '@absah/ui';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { useCapability } from '@/lib/capabilities';
import { STUDENT_MANAGERS } from '@/lib/student-access';
import { useWorkspace } from '@/lib/workspace';
import { ImportHistory } from './history';
import { ImportPreview } from './preview';
import { SOURCES, UploadStep } from './upload';

const t = messages.studentImport;
const STEPS = [t.stepFile, t.stepPreview, t.stepDone];

type Import = StudentImportResponse;
const POLL_MS = 1500;
const POLL_LIMIT = 120;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Student import (AKD-03, AKD-09): upload the export, check the preview, then apply it. */
export default function ImportPage() {
  const { schoolId, hasRole, me } = useWorkspace();
  const source = useCapability('data.source');
  const allowed = hasRole(...STUDENT_MANAGERS);
  const from = source ?? 'dapodik';
  const words = SOURCES[from];
  const [current, setCurrent] = useState<Import | null>(null);
  const [recent, setRecent] = useState<Import[]>([]);
  const [step, setStep] = useState<'idle' | 'uploading' | 'parsing' | 'committing'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const commitKey = useRef<string | null>(null);

  useEffect(() => {
    if (!schoolId || !allowed) return;
    api('/imports', StudentImportList, { schoolId })
      .then((list) => setRecent(list.items))
      .catch(() => undefined);
  }, [schoolId, allowed, current?.status]);

  async function pollUntilParsed(id: string): Promise<Import> {
    for (let i = 0; i < POLL_LIMIT; i++) {
      const imp = await api(`/imports/${id}`, StudentImportResponse, { schoolId });
      if (imp.status !== 'parsing') return imp;
      await wait(POLL_MS);
    }
    throw new Error('timeout');
  }

  async function parse(id: string) {
    setStep('parsing');
    await api(`/imports/${id}/parse`, StudentImportResponse, { method: 'POST', schoolId });
    const imp = await pollUntilParsed(id);
    commitKey.current = null;
    setStale(false);
    setCurrent(imp);
  }

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (err) {
      if (err instanceof ApiError && (err.body.details as { reason?: string } | undefined)?.reason === 'stale_preview') {
        setStale(true);
      } else {
        setError(err instanceof ApiError ? err.message : t.noConnection);
      }
    } finally {
      setStep('idle');
    }
  }

  const upload = (file: File) => {
    void run(async () => {
      setStep('uploading');
      setCurrent(null);
      const contentType = file.type === XLSX_CONTENT_TYPE ? XLSX_CONTENT_TYPE : 'application/octet-stream';
      const created = await api(`/imports/${from}`, CreateImportResponse, {
        method: 'POST',
        body: { fileName: file.name, fileSize: file.size, contentType },
        schoolId,
        idempotencyKey: newIdempotencyKey(),
      });
      const put = await fetch(created.upload.url, { method: 'PUT', headers: created.upload.headers, body: file });
      if (!put.ok) throw new Error('upload failed');
      await parse(created.import.id);
    });
  };

  /** Takes up an upload that was checked but not applied. */
  const resume = (id: string) => {
    void run(async () => {
      const imp = await api(`/imports/${id}`, StudentImportResponse, { schoolId });
      commitKey.current = null;
      setStale(false);
      setCurrent(imp);
      window.scrollTo({ top: 0 });
    });
  };

  const startOver = () => {
    setError(null);
    setStale(false);
    setCurrent(null);
  };

  const commit = () => {
    if (!current) return;
    commitKey.current ??= newIdempotencyKey(); // retries of this click reuse the key
    const key = commitKey.current;
    void run(async () => {
      setStep('committing');
      setCurrent(await api(`/imports/${current.id}/commit`, StudentImportResponse, { method: 'POST', schoolId, idempotencyKey: key }));
    });
  };

  if (!allowed) {
    return (
      <PageMain width="full">
        <p role="alert" className="m-0 text-body">
          {t.forbidden}
        </p>
      </PageMain>
    );
  }

  const previewing = current?.status === 'ready' || current?.status === 'committed';
  const at = current?.status === 'committed' ? 2 : previewing ? 1 : 0;
  const busy = step !== 'idle';

  const problems = (
    <>
      {error && <Banner kind="error">{error}</Banner>}
      {stale && current && (
        <Banner
          kind="error"
          action={
            <Button variant="secondary" disabled={busy} onClick={() => void run(() => parse(current.id))}>
              {t.reload}
            </Button>
          }
        >
          {t.stale}
        </Banner>
      )}
    </>
  );

  return (
    <PageMain width="full">
      <DataHeader title={fill(t.title, { source: words.name })} subtitle={t.subtitle} />

      <ol aria-label={t.stepsLabel} className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
        {STEPS.map((label, i) => (
          <li
            key={label}
            aria-current={i === at ? 'step' : undefined}
            className={cx('flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-small font-semibold', i === at ? 'bg-papan-soft text-papan' : 'bg-track text-tinta-muted')}
          >
            <span aria-hidden className={cx('inline-flex size-6 items-center justify-center rounded-full text-mini', i <= at ? 'bg-papan text-on-papan' : 'bg-kapur-raised')}>
              {i + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>

      {step !== 'idle' && step !== 'committing' && (
        <Card role="status" className="flex items-center gap-3">
          <Spinner />
          <span className="text-body-strong">{t[step]}</span>
        </Card>
      )}
      {current?.status === 'failed' && <Banner kind="error">{fill(t.failed, { reason: current.error ?? '' })}</Banner>}

      {!previewing && (
        <>
          {problems}
          <UploadStep words={words} busy={busy} onUpload={upload} />
        </>
      )}

      {current && previewing && <ImportPreview key={current.id} imp={current} committing={step === 'committing'} notice={problems} onCommit={commit} onCancel={startOver} />}

      {!previewing && <ImportHistory items={recent} timezone={me.schools.find((x) => x.id === schoolId)?.timezone ?? 'Asia/Jakarta'} busy={busy} onResume={resume} />}
    </PageMain>
  );
}
