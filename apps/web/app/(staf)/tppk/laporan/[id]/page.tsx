'use client';

import { TppkCaseDetail, TppkReportDetail } from '@absah/contracts';
import { Badge, Banner, Button, buttonStyles, Card, cx, DataHeader, ErrorState, Field, Input, LoadingState, PageMain } from '@absah/ui';
import { UserRound, UserX } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { CATEGORY_LABELS, RELATION_LABELS, STATUS_LABELS } from '@/lib/tppk';
import { useWorkspace } from '@/lib/workspace';
import { BoardLink } from '../../parts';

/** One report for a penerima pengaduan: the story, the reporter if named, and "Buat kasus". */
export default function LaporanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { schoolId } = useWorkspace();
  const router = useRouter();
  const [report, setReport] = useState<TppkReportDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState('');
  const [busy, setBusy] = useState(false);
  const [key] = useState(newIdempotencyKey);

  const load = useCallback(() => {
    if (!schoolId) return;
    api(`/tppk/reports/${id}`, TppkReportDetail, { schoolId })
      .then((r) => {
        setLoadError(null);
        setReport(r);
      })
      .catch((err: unknown) => setLoadError(err instanceof ApiError ? err.message : 'Tidak bisa memuat laporan.'));
  }, [schoolId, id]);
  useEffect(load, [load]);

  async function openCase(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const c = await api('/tppk/cases', TppkCaseDetail, { method: 'POST', schoolId, idempotencyKey: key, body: { reportId: id, summary } });
      router.push(`/tppk/kasus/${c.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Coba lagi.');
      setBusy(false);
    }
  }

  if (!report) {
    return (
      <PageMain width="full">
        <DataHeader title="Laporan" actions={<BoardLink />} />
        {loadError ? <ErrorState title={loadError} onRetry={load} /> : <LoadingState variant="detail" label="Memuat laporan" />}
      </PageMain>
    );
  }

  const reporterName = report.reporter ? (report.reporter.name ?? report.reporter.account?.name ?? 'Tanpa nama') : null;

  return (
    <PageMain width="full">
      <DataHeader
        title={CATEGORY_LABELS[report.category].label}
        subtitle={`Pelapor: ${RELATION_LABELS[report.reporterRelation].toLowerCase()}${report.occurredOn ? ` · kejadian ${report.occurredOn}` : ''}`}
        actions={<BoardLink />}
      />
      <ul aria-label="Tentang laporan" className="m-0 flex list-none flex-wrap gap-2 p-0">
        <li>
          <Badge tone={report.status === 'diterima' ? 'alpa' : report.status === 'ditangani' ? 'telat' : 'hadir'}>{STATUS_LABELS[report.status].label}</Badge>
        </li>
        <li>
          <Badge tone={report.reporter ? 'izin' : 'netral'}>{report.reporter ? 'Dengan nama' : 'Anonim'}</Badge>
        </li>
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Card as="section" aria-labelledby="kronologi" className="flex flex-col gap-3">
          <h2 id="kronologi" className="m-0 text-body-strong">
            Kronologi
          </h2>
          <p className="m-0 whitespace-pre-wrap text-isi leading-relaxed">{report.chronology}</p>
          <p className="m-0 text-small text-tinta-muted">{CATEGORY_LABELS[report.category].hint}</p>
        </Card>

        <div className="flex min-w-0 flex-col gap-4">
          <Card as="section" aria-labelledby="pelapor" className="flex flex-col gap-2">
            <h2 id="pelapor" className="m-0 text-body-strong">
              Pelapor
            </h2>
            {report.reporter ? (
              <p className="m-0 flex items-center gap-2 text-isi">
                <UserRound aria-hidden strokeWidth={1.75} className="size-4 text-tinta-muted" />
                {reporterName}
                {report.reporter.contact ? ` · ${report.reporter.contact}` : ''}
              </p>
            ) : (
              <p className="m-0 flex items-center gap-2 text-isi text-tinta-muted">
                <UserX aria-hidden strokeWidth={1.75} className="size-4" />
                Anonim. Identitas pelapor tidak disimpan.
              </p>
            )}
          </Card>

          {report.caseId ? (
            <Card tone="muted" className="flex flex-col gap-3">
              <p className="m-0 text-isi">Laporan ini sudah dibuatkan kasus.</p>
              <Link className={cx(buttonStyles({ variant: 'stabilo' }), 'no-underline')} href={`/tppk/kasus/${report.caseId}`}>
                Buka kasus laporan ini
              </Link>
            </Card>
          ) : (
            <Card as="section" aria-labelledby="buat-kasus" className="flex flex-col gap-3">
              <h2 id="buat-kasus" className="m-0 text-body-strong">
                Tangani laporan ini
              </h2>
              <p className="m-0 text-small text-tinta-muted">Kasus menyimpan setiap langkah penanganan. Pelapor melihat statusnya berubah menjadi &quot;Sedang ditangani&quot;.</p>
              <form className="flex flex-col gap-3" onSubmit={(e) => void openCase(e)}>
                <Field label="Ringkasan kasus" hint={`${summary.trim().length}/300 · minimal 5 huruf, tanpa nama lengkap bila tidak perlu`}>
                  <Input value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={300} />
                </Field>
                {error && <Banner kind="error">{error}</Banner>}
                <Button variant="stabilo" type="submit" disabled={busy || summary.trim().length < 5}>
                  {busy ? 'Menyimpan…' : 'Buat kasus'}
                </Button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </PageMain>
  );
}
