'use client';

import { NOTIFICATION_STATUSES, NotificationOverview, type NotificationStatus, type TemplateCode } from '@absah/contracts';
import {
  Banner,
  Chip,
  DataHeader,
  EmptyState,
  Input,
  LoadingState,
  PageMain,
  Select,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
  type Tone,
} from '@absah/ui';
import { AlertTriangle, Check, CheckCheck, Clock, Send, type LucideIcon } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { timeIn } from '@/lib/gate';
import { deliveredShare, errorAdvice, errorLabel, STATUS_LABELS, TEMPLATE_LABELS } from '@/lib/notify';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { ToolbarSearch } from '../rekap/parts';

const dayIn = (timezone: string, iso: string) => new Intl.DateTimeFormat('id-ID', { timeZone: timezone, day: 'numeric', month: 'short' }).format(new Date(iso));
const LOOK: Record<NotificationStatus, { tone: Tone; icon: LucideIcon }> = {
  queued: { tone: 'netral', icon: Clock },
  sent: { tone: 'papan', icon: Send },
  delivered: { tone: 'hadir', icon: Check },
  read: { tone: 'hadir', icon: CheckCheck },
  failed: { tone: 'alpa', icon: AlertTriangle },
};

/** WhatsApp delivery for admins (NTF): today's counts and messages that did not arrive. */
function Notifikasi() {
  const { schoolId, me } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [params, setParams] = useUrlState();
  const kind = params.get('jenis') ?? '';
  // Names stay out of the address.
  const [query, setQuery] = useState('');
  const [overview, setOverview] = useState<NotificationOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    api('/notifications/overview', NotificationOverview, { schoolId })
      .then(setOverview)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat status notifikasi.'));
  }, [schoolId]);

  const failed = overview?.failed ?? [];
  const kinds = [...new Set(failed.map((f) => f.templateCode))] as TemplateCode[];
  const q = query.trim().toLowerCase();
  const rows = failed.filter((f) => (!kind || f.templateCode === kind) && (!q || `${f.studentName ?? ''} ${f.recipient}`.toLowerCase().includes(q)));
  const share = overview ? deliveredShare(overview.counts) : null;
  const total = overview ? Object.values(overview.counts).reduce((s, n) => s + (n ?? 0), 0) : 0;

  return (
    <PageMain width="full">
      <DataHeader title="Notifikasi WhatsApp" subtitle="Pesan ke orang tua, misalnya alpa dan keputusan izin. Pesan setelah pukul 21.00 dikirim pukul 06.00." />
      {error && <Banner kind="error">{error}</Banner>}
      {!overview && !error && <LoadingState variant="cards" label="Memuat status notifikasi" />}
      {overview && (
        <>
          <p className="m-0 text-isi text-tinta-muted" role="status">
            {total === 0 ? 'Belum ada pesan hari ini.' : `${total} pesan hari ini. ${Math.round((share ?? 0) * 100)}% sudah sampai di HP orang tua (diterima atau dibaca).`}
          </p>
          <div role="group" aria-label="Hari ini" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {NOTIFICATION_STATUSES.map((s) => (
              <StatCard
                key={s}
                title={STATUS_LABELS[s]}
                tone={LOOK[s].tone}
                icon={LOOK[s].icon}
                value={overview.counts[s] ?? 0}
                unit="pesan"
                meter={total === 0 ? null : (overview.counts[s] ?? 0) / total}
              />
            ))}
          </div>

          <section aria-labelledby="gagal" className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="gagal" className="m-0 text-body-strong">
                Gagal terkirim (7 hari terakhir)
              </h2>
              {failed.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <ToolbarSearch>
                    <Input type="search" className="w-full" aria-label="Cari siswa" placeholder="Cari siswa atau nomor" value={query} onChange={(e) => setQuery(e.target.value)} />
                  </ToolbarSearch>
                  {kinds.length > 1 && (
                    <div className="w-56">
                      <Select aria-label="Jenis pesan" value={kind} onChange={(e) => setParams({ jenis: e.target.value || null })}>
                        <option value="">Semua jenis pesan</option>
                        {kinds.map((k) => (
                          <option key={k} value={k}>
                            {TEMPLATE_LABELS[k]}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}
                </div>
              )}
            </div>
            {failed.length === 0 ? (
              <EmptyState kind="done" title="Tidak ada pesan gagal.">
                Semua pesan 7 hari terakhir terkirim ke WhatsApp.
              </EmptyState>
            ) : rows.length === 0 ? (
              <EmptyState kind="search" title="Tidak ada pesan gagal yang cocok." />
            ) : (
              <Table caption="Pesan yang gagal terkirim" sticky dense className="min-w-200">
                <TableHead>
                  <TableRow>
                    <Th>Pesan</Th>
                    <Th>Siswa dan penerima</Th>
                    <Th>Waktu</Th>
                    <Th>Alasan</Th>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((f) => (
                    <TableRow key={f.id}>
                      <Td>
                        <Chip>{TEMPLATE_LABELS[f.templateCode]}</Chip>
                      </Td>
                      <Td>
                        <span className="flex flex-col">
                          <span className="font-semibold">{f.studentName ?? 'Tanpa nama siswa'}</span>
                          <span className="text-small text-tinta-muted tabular-nums">{f.recipient}</span>
                        </span>
                      </Td>
                      <Td className="whitespace-nowrap tabular-nums">
                        {dayIn(timezone, f.createdAt)}, {timeIn(timezone, f.createdAt)}
                        <span className="block text-small text-tinta-muted">{f.attempts}× dicoba</span>
                      </Td>
                      <Td>
                        <span className="flex flex-col gap-1">
                          <span className="font-semibold text-alpa">{errorLabel(f.lastError)}</span>
                          <span className="text-small text-tinta-muted">{errorAdvice(f.lastError)}</span>
                          <span className="text-small text-tinta-muted">Kode: {f.lastError ?? '-'}</span>
                        </span>
                      </Td>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
        </>
      )}
    </PageMain>
  );
}

export default function NotifikasiPage() {
  return (
    <Suspense>
      <Notifikasi />
    </Suspense>
  );
}
