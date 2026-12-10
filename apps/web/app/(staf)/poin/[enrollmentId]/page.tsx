'use client';

import { PointEntry, PointEvidenceLink, PointThresholdList, StudentPoints, type PointThreshold } from '@absah/contracts';
import { Banner, Button, buttonStyles, Card, Chip, cx, DataHeader, Dialog, EmptyState, Field, Input, LoadingState, PageMain, ProgressBar, SegmentedControl } from '@absah/ui';
import Link from 'next/link';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { POINT_KIND_LABELS, POINT_MANAGERS, POINT_PROFILE_READERS, POINT_RECORDERS, signedPoints, tierProgress } from '@/lib/ksw';
import { dayLabel } from '@/lib/teacher';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { Figures } from '../../rekap/parts';

const VIEWS = ['semua', 'violation', 'achievement'] as const;
type View = (typeof VIEWS)[number];

/** A student's points this academic year (KSW-02): net totals, where they stand on the ambang, every entry, evidence on request, and reversal for admin and wakasek. */
function PoinSiswa({ enrollmentId }: { enrollmentId: string }) {
  const { schoolId, hasRole } = useWorkspace();
  const [params, setParams] = useUrlState();
  const view: View = VIEWS.find((v) => v === params.get('tampil')) ?? 'semua';
  const [data, setData] = useState<StudentPoints | null>(null);
  const [tiers, setTiers] = useState<PointThreshold[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [reversing, setReversing] = useState<PointEntry | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const allowed = hasRole(...POINT_PROFILE_READERS);

  const load = useCallback(() => {
    if (!schoolId || !allowed) return;
    api(`/students/${enrollmentId}/points`, StudentPoints, { schoolId })
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof ApiError && err.status === 404 ? 'Siswa tidak ditemukan atau bukan kelas Anda.' : 'Tidak bisa memuat poin siswa.'));
  }, [schoolId, enrollmentId, allowed]);
  useEffect(load, [load]);

  // The ambang is a nicety here: a role that may not read it simply sees no bar.
  useEffect(() => {
    if (!schoolId || !allowed) return;
    api('/point-thresholds', PointThresholdList, { schoolId })
      .then((r) => setTiers(r.items))
      .catch(() => setTiers([]));
  }, [schoolId, allowed]);

  async function showEvidence(entry: PointEntry) {
    try {
      const link = await api(`/point-entries/${entry.id}/evidence`, PointEvidenceLink, { schoolId });
      setLinks((l) => ({ ...l, [entry.id]: link.url }));
    } catch {
      setError('Bukti tidak bisa dibuka.');
    }
  }

  async function reverse() {
    if (!reversing) return;
    if (reason.trim().length < 3) return setReasonError('Tulis alasan pembatalan.');
    setBusy(true);
    setReasonError(null);
    try {
      await api(`/point-entries/${reversing.id}/reverse`, PointEntry, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body: { reason } });
      setReversing(null);
      setReason('');
      load();
    } catch (err) {
      setReasonError(err instanceof ApiError ? err.message : 'Pembatalan belum tersimpan.');
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) {
    return (
      <>
        <DataHeader title="Poin siswa" />
        <EmptyState kind="noAccess" title="Peran Anda tidak membuka poin siswa." />
      </>
    );
  }

  const entries = data?.items ?? [];
  const count = (kind: PointEntry['kind']) => entries.filter((e) => e.kind === kind).length;
  const shown = entries.filter((e) => view === 'semua' || e.kind === view);
  const progress = data ? tierProgress(tiers, data.violationPoints) : null;
  const viewLabel: Record<View, string> = { semua: 'Semua', violation: POINT_KIND_LABELS.violation, achievement: POINT_KIND_LABELS.achievement };

  return (
    <>
      <div className="flex flex-col gap-2">
        <Link className="self-start text-small font-semibold text-tinta-muted no-underline hover:text-papan" href="/poin">
          ← Poin kesiswaan
        </Link>
        <DataHeader
          title={data ? data.student.name : 'Poin siswa'}
          subtitle={data ? `${data.student.className} · tahun ajaran ini` : undefined}
          actions={
            hasRole(...POINT_RECORDERS) && (
              <Link href="/poin" className={cx(buttonStyles({ variant: 'outline' }), 'no-underline')}>
                Catat poin
              </Link>
            )
          }
        />
      </div>

      {error && <Banner kind="error">{error}</Banner>}
      {!data && !error && <LoadingState variant="table" />}

      {data && (
        <>
          <Figures
            label={`Ringkasan poin ${data.student.name}`}
            figures={[
              { label: 'Total poin', value: signedPoints(data.total), note: 'setelah pembatalan', tone: data.total < 0 ? 'alpa' : 'papan' },
              { label: 'Pelanggaran', value: signedPoints(data.violationPoints), note: `${count('violation')} catatan`, tone: data.violationPoints < 0 ? 'alpa' : undefined },
              { label: 'Prestasi', value: signedPoints(data.achievementPoints), note: `${count('achievement')} catatan`, tone: 'papan' },
            ]}
          />

          {progress && (progress.reached || progress.next) && (
            <Card className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="m-0 text-isi-strong">Ambang pelanggaran</h2>
                {progress.reached && <Chip tone="alpa">Sudah mencapai: {progress.reached.label}</Chip>}
              </div>
              {progress.next ? (
                <ProgressBar
                  label="Menuju ambang berikutnya"
                  value={progress.used}
                  max={progress.next.minPoints}
                  text={`${progress.used} dari ${progress.next.minPoints} poin pelanggaran menuju ${progress.next.label} (${progress.left} lagi)`}
                />
              ) : (
                <p className="m-0 text-small text-tinta-muted">Sudah melewati semua ambang yang aktif.</p>
              )}
            </Card>
          )}

          {entries.length === 0 ? (
            <EmptyState kind="empty" title="Belum ada catatan poin." />
          ) : (
            <section className="flex flex-col gap-3" aria-labelledby="riwayat">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="riwayat" className="m-0 text-h2">
                  Riwayat
                </h2>
                <SegmentedControl
                  label="Tampilkan"
                  value={view}
                  onChange={(v) => setParams({ tampil: v === 'semua' ? null : v })}
                  options={VIEWS.map((v) => ({ value: v, label: viewLabel[v], count: v === 'semua' ? entries.length : count(v) }))}
                />
              </div>
              {shown.length === 0 ? (
                <EmptyState kind="empty" title={`Belum ada catatan ${viewLabel[view].toLocaleLowerCase('id')}.`} />
              ) : (
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {shown.map((e) => (
                    <Card as="li" key={e.id} aria-label={`${e.rule} ${signedPoints(e.points)}`} className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className={cx('text-isi-strong font-bold tabular-nums', e.reversed ? 'text-tinta-muted line-through' : e.points < 0 ? 'text-alpa' : 'text-hadir')}>{signedPoints(e.points)} poin</span>
                          <span className="font-semibold">{e.rule}</span>
                          <Chip tone={e.kind === 'violation' ? 'alpa' : 'hadir'}>{POINT_KIND_LABELS[e.kind]}</Chip>
                          {e.reversesEntryId && <Chip>Pembatalan</Chip>}
                          {e.reversed && <Chip tone="telat">Dibatalkan</Chip>}
                        </div>
                        <p className="m-0 text-small text-tinta-muted">
                          {dayLabel(e.date)} · {e.category}
                          {e.recordedBy ? ` · dicatat ${e.recordedBy.name}` : ''}
                        </p>
                        {e.note && <p className="m-0 text-isi">{e.note}</p>}
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {e.hasEvidence &&
                          (links[e.id] ? (
                            <a href={links[e.id]} target="_blank" rel="noopener noreferrer" className={cx(buttonStyles({ variant: 'outline' }), 'no-underline')}>
                              Buka bukti
                            </a>
                          ) : (
                            <Button variant="secondary" onClick={() => void showEvidence(e)}>
                              Lihat bukti
                            </Button>
                          ))}
                        {hasRole(...POINT_MANAGERS) && !e.reversed && !e.reversesEntryId && (
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setReason('');
                              setReasonError(null);
                              setReversing(e);
                            }}
                          >
                            Batalkan
                          </Button>
                        )}
                      </div>
                    </Card>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}

      <Dialog
        open={reversing !== null}
        onOpenChange={(open) => !open && setReversing(null)}
        alert
        title="Batalkan catatan poin?"
        description={reversing ? `${reversing.rule} (${signedPoints(reversing.points)}), ${dayLabel(reversing.date)}. Catatan tidak dihapus: poinnya dibalik dan riwayatnya tetap ada.` : undefined}
        actions={
          <Button variant="danger" loading={busy} onClick={() => void reverse()}>
            Batalkan catatan
          </Button>
        }
      >
        <Field label="Alasan pembatalan" error={reasonError ?? undefined}>
          <Input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Dialog>
    </>
  );
}

export default function PoinSiswaPage({ params }: { params: Promise<{ enrollmentId: string }> }) {
  const { enrollmentId } = use(params);
  return (
    <IfCap
      name="student.points"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Poin kesiswaan belum diaktifkan." />
        </PageMain>
      }
    >
      <PageMain width="lg">
        <Suspense>
          <PoinSiswa enrollmentId={enrollmentId} />
        </Suspense>
      </PageMain>
    </IfCap>
  );
}
