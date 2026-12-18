'use client';

import { TppkCaseList, TppkReportList } from '@absah/contracts';
import { Badge, Banner, DataCard, DataHeader, EmptyState, ErrorState, PageMain, SegmentedControl, SkeletonRows, StatCard } from '@absah/ui';
import { ChevronRight, FolderCheck, FolderOpen, Inbox, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { CATEGORY_LABELS } from '@/lib/tppk';
import { useWorkspace } from '@/lib/workspace';
import { TppkOff, when } from './parts';

/** Papan TPPK (KSW-07): new reports first, then the cases. Members only; every load is audited. */
export default function TppkPage() {
  return (
    <IfCap name="student.tppk" fallback={<TppkOff />}>
      <Board />
    </IfCap>
  );
}

function Board() {
  const { schoolId } = useWorkspace();
  const [reports, setReports] = useState<TppkReportList | null>(null);
  const [cases, setCases] = useState<TppkCaseList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState<'open' | 'closed'>('open');

  const load = useCallback(() => {
    if (!schoolId) return;
    Promise.all([api('/tppk/reports?status=diterima', TppkReportList, { schoolId }), api('/tppk/cases', TppkCaseList, { schoolId })])
      .then(([r, c]) => {
        setError(null);
        setReports(r);
        setCases(c);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat papan TPPK.'));
  }, [schoolId]);
  useEffect(load, [load]);

  const open = cases?.items.filter((c) => c.status === 'open') ?? [];
  const closed = cases?.items.filter((c) => c.status === 'closed') ?? [];
  const shown = show === 'open' ? open : closed;

  return (
    <PageMain width="full">
      <DataHeader title="TPPK" subtitle="Laporan kekerasan dan penanganannya. Hanya anggota TPPK yang melihat halaman ini." />
      <Banner kind="info" title="Setiap pembukaan tercatat">
        Laporan dan kasus yang Anda buka masuk catatan akses. Jangan menyalin isinya ke grup atau tempat lain.
      </Banner>
      {error && <ErrorState title={error} onRetry={load} />}

      {reports && cases && (
        <ul aria-label="Ringkasan TPPK" className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-3">
          <li className="flex">
            <StatCard className="flex-1" title="Laporan baru" tone={reports.items.length > 0 ? 'alpa' : 'netral'} icon={Inbox} value={reports.items.length} unit="laporan" note={reports.items.length > 0 ? 'Belum dibuatkan kasus' : 'Tidak ada yang menunggu'} />
          </li>
          <li className="flex">
            <StatCard className="flex-1" title="Kasus ditangani" tone="telat" icon={FolderOpen} value={open.length} unit="kasus" note="Masih terbuka" />
          </li>
          <li className="flex">
            <StatCard className="flex-1" title="Kasus selesai" tone="hadir" icon={FolderCheck} value={closed.length} unit="kasus" note="Pelapor melihat status Selesai" />
          </li>
        </ul>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[26rem_minmax(0,1fr)]">
        <DataCard title="Laporan baru" {...(reports ? { aside: `${reports.items.length} laporan` } : {})}>
          {!reports && !error && <SkeletonRows count={2} />}
          {reports && reports.items.length === 0 && <EmptyState bare headingLevel="h3" kind="done" title="Tidak ada laporan baru." />}
          {reports && reports.items.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {reports.items.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/tppk/laporan/${r.id}`}
                    className="box-border flex min-w-0 items-center gap-3 rounded-md border border-alpa-soft bg-kapur-raised p-3 text-tinta no-underline hover:border-alpa hover:bg-alpa-soft"
                  >
                    <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-alpa-soft text-alpa">
                      <ShieldAlert strokeWidth={1.75} className="size-5" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-isi-strong">{CATEGORY_LABELS[r.category].label}</span>
                      <span className="text-small text-tinta-muted">Masuk {when(r.receivedAt)}</span>
                    </span>
                    <Badge tone={r.isAnonymous ? 'netral' : 'izin'}>{r.isAnonymous ? 'Anonim' : 'Dengan nama'}</Badge>
                    <ChevronRight aria-hidden strokeWidth={1.75} className="size-4 text-tinta-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DataCard>

        <DataCard
          title="Kasus"
          {...(cases ? { aside: `${shown.length} kasus` } : {})}
          toolbar={
            <SegmentedControl
              label="Tampilkan kasus"
              value={show}
              onChange={setShow}
              options={[
                { value: 'open', label: 'Ditangani', count: open.length },
                { value: 'closed', label: 'Selesai', count: closed.length },
              ]}
            />
          }
        >
          {!cases && !error && <SkeletonRows count={3} />}
          {cases && shown.length === 0 && <EmptyState bare headingLevel="h3" kind={show === 'open' ? 'done' : 'empty'} title={show === 'open' ? 'Tidak ada kasus terbuka.' : 'Belum ada kasus selesai.'} />}
          {shown.length > 0 && (
            <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 2xl:grid-cols-2">
              {shown.map((c) => (
                <li key={c.id}>
                  <Link href={`/tppk/kasus/${c.id}`} className="box-border flex min-w-0 items-center gap-3 rounded-md border border-garis bg-kapur-raised p-3 text-tinta no-underline hover:border-papan hover:bg-papan-tipis">
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="line-clamp-2 text-isi-strong">{c.summary}</span>
                      <span className="text-small text-tinta-muted">
                        {c.category ? `${CATEGORY_LABELS[c.category].label} · ` : ''}dibuka {when(c.openedAt)}
                        {c.openedBy ? ` oleh ${c.openedBy.name}` : ''}
                      </span>
                    </span>
                    <Badge tone={c.status === 'open' ? 'telat' : 'hadir'}>{c.status === 'open' ? 'Ditangani' : 'Selesai'}</Badge>
                    <ChevronRight aria-hidden strokeWidth={1.75} className="size-4 text-tinta-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DataCard>
      </div>
    </PageMain>
  );
}
