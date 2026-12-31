'use client';

import { KIOSK_PAIRING_TTL_MINUTES, KioskDevice, KioskDeviceList, KioskPairing } from '@absah/contracts';
import { Banner, Button, buttonStyles, Card, Chip, cx, DataHeader, Dialog, EmptyState, fill, LoadingState, messages, PageMain } from '@absah/ui';
import { ArrowLeft, Tablet, Wifi, WifiOff } from 'lucide-react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { agoLabel, timeIn } from '@/lib/gate';
import { ShownOnceNotice, useShownOnce } from '@/lib/shown-once';
import { useWorkspace } from '@/lib/workspace';
import gate from '../gerbang.module.css';

const REFRESH_MS = 30_000;
const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');
const STEPS = [
  'Buka aplikasi Alat Scan Absah di tablet gerbang.',
  'Ketuk "Buat kode sambung" di sini.',
  'Arahkan kamera tablet ke QR, atau ketik kodenya. Beri nama alat, misalnya "Gerbang depan".',
];

/** Kiosk devices (GRB-02): one-time pairing code as QR + text, status from heartbeats, revoke. */
function Kios() {
  const { schoolId, me } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [kiosks, setKiosks] = useState<KioskDevice[] | null>(null);
  const [pairing, setPairing] = useState<(KioskPairing & { qr: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<KioskDevice | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const once = useShownOnce();

  useEffect(() => {
    if (!schoolId) return;
    const refresh = () =>
      api('/gate/kiosks', KioskDeviceList, { schoolId })
        .then((r) => setKiosks(r.items))
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat daftar alat scan.'));
    void refresh();
    const timer = setInterval(() => document.visibilityState === 'visible' && void refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [schoolId, reloads]);

  async function createPairing() {
    setBusy(true);
    setError(null);
    once.clear();
    try {
      const p = await api('/gate/kiosks/pairings', KioskPairing, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey() });
      setPairing({ ...p, qr: await QRCode.toDataURL(p.pairingCode, { margin: 1, width: 480 }) });
    } catch (err) {
      if (once.take(err, () => setReloads((n) => n + 1))) return;
      setError(err instanceof ApiError ? err.message : 'Kode belum dibuat. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function revoke(k: KioskDevice) {
    setBusy(true);
    setError(null);
    try {
      await api(`/gate/kiosks/${k.id}/revoke`, KioskDevice, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey() });
      setNotice(`Alat scan "${k.name}" diputus. Tablet itu perlu disambungkan lagi dengan kode baru.`);
      setReloads((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Coba lagi.');
    } finally {
      setBusy(false);
      setRevoking(null);
    }
  }

  const active = kiosks?.filter((k) => !k.revokedAt) ?? [];
  const online = active.filter((k) => k.online).length;
  const waiting = active.reduce((sum, k) => sum + (k.lastQueueSize ?? 0), 0);

  return (
    <PageMain width="full">
      <DataHeader
        title="Alat scan gerbang"
        subtitle="Tablet di gerbang membaca kartu QR siswa. Sambungkan alat baru dan pantau yang sudah tersambung."
        actions={
          <Link className={linkButton} href="/gerbang">
            <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Kedatangan siswa
          </Link>
        }
      />
      {error && <Banner kind="error">{error}</Banner>}
      {once.shownOnce && <ShownOnceNotice remedy={fill(messages.shownOnce.pairing, { n: KIOSK_PAIRING_TTL_MINUTES })} busy={busy} onNew={() => void createPairing()} />}
      {notice && (
        <Banner kind="info" title="Tersimpan">
          {notice}
        </Banner>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start">
        <Card as="section" padding="lg" aria-labelledby="sambung" className="flex flex-col gap-4">
          <h2 id="sambung" className="m-0 text-h2">
            Sambungkan alat baru
          </h2>
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {STEPS.map((step, i) => (
              <li key={step} className="flex items-start gap-3 text-isi">
                <span aria-hidden className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-papan-soft text-small font-bold text-papan">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
          <Button variant="stabilo" loading={busy && !revoking} disabled={busy} className="w-full sm:w-auto sm:self-start" onClick={() => void createPairing()}>
            {pairing ? 'Buat kode baru' : 'Buat kode sambung'}
          </Button>
          {pairing && (
            <section aria-label="Kode sambung" className="flex flex-col items-center gap-3 rounded-ubin border border-hairline bg-ubin p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing to optimize */}
              <img className={gate.qr} src={pairing.qr} alt="QR kode sambung alat scan" />
              <span className="w-full break-all text-center font-mono text-small select-all" data-testid="pairing-code">
                {pairing.pairingCode}
              </span>
              <span className="text-center text-small text-tinta-muted">
                Sekali pakai, berlaku {KIOSK_PAIRING_TTL_MINUTES} menit (sampai pukul {timeIn(timezone, pairing.expiresAt)}).
              </span>
            </section>
          )}
        </Card>

        <section aria-labelledby="daftar-kios" className="flex min-w-0 flex-col gap-3">
          <h2 id="daftar-kios" className="m-0 text-body-strong">
            Alat scan yang tersambung
          </h2>
          {kiosks && active.length > 0 && (
            <p className="m-0 text-isi text-tinta-muted" role="status">
              {online} dari {active.length} alat sedang tersambung.
              {waiting > 0 ? ` ${waiting} scan menunggu dikirim dari tablet.` : ' Semua scan sudah terkirim.'} Status diperbarui tiap 30 detik.
            </p>
          )}
          {!kiosks && !error && <LoadingState variant="cards" label="Memuat alat scan" />}
          {kiosks &&
            (active.length === 0 ? (
              <EmptyState kind="empty" title="Belum ada alat scan." icon={Tablet}>
                Sambungkan tablet gerbang lewat langkah di samping.
              </EmptyState>
            ) : (
              <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0 xl:grid-cols-2">
                {active.map((k) => (
                  <Card as="li" key={k.id} aria-label={`Alat scan ${k.name}`} className="flex flex-col gap-3">
                    <div className="flex items-start gap-3">
                      <span aria-hidden className={cx('inline-flex size-10 shrink-0 items-center justify-center rounded-ubin', k.online ? 'bg-hadir-soft text-hadir' : 'bg-alpa-soft text-alpa')}>
                        {k.online ? <Wifi strokeWidth={1.75} className="size-5" /> : <WifiOff strokeWidth={1.75} className="size-5" />}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-semibold">{k.name}</span>
                        <span className="text-small text-tinta-muted">Terakhir terhubung {agoLabel(k.lastSeenAt)}</span>
                      </span>
                      {k.online ? <Chip tone="hadir">Tersambung</Chip> : <Chip tone="alpa">Terputus</Chip>}
                    </div>
                    <dl className="m-0 grid grid-cols-2 gap-2 text-small">
                      <div>
                        <dt className="text-tinta-muted">Antrean scan</dt>
                        <dd className="m-0 font-semibold tabular-nums">{k.lastQueueSize ? `${k.lastQueueSize} scan belum terkirim` : 'Kosong'}</dd>
                      </div>
                      <div>
                        <dt className="text-tinta-muted">Versi aplikasi</dt>
                        <dd className="m-0 font-semibold">{k.appVersion ?? '–'}</dd>
                      </div>
                    </dl>
                    <Button variant="secondary" size="40" className="self-start" disabled={busy} onClick={() => setRevoking(k)}>
                      Putuskan
                    </Button>
                  </Card>
                ))}
              </ul>
            ))}
        </section>
      </div>
      <Dialog
        open={revoking !== null}
        onOpenChange={(open) => !open && !busy && setRevoking(null)}
        alert
        title={`Putuskan "${revoking?.name ?? ''}"?`}
        description="Alat itu langsung tidak bisa dipakai scan. Scan yang belum terkirim dari tablet itu tidak masuk."
        actions={
          <Button loading={busy} onClick={() => revoking && void revoke(revoking)}>
            Ya, putuskan
          </Button>
        }
      />
    </PageMain>
  );
}

export default function KiosPage() {
  return (
    <IfCap
      name="gate.enabled"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Scan kedatangan belum diaktifkan." />
        </PageMain>
      }
    >
      <Kios />
    </IfCap>
  );
}
