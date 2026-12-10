'use client';

import { PushConfig, PushStatus } from '@absah/contracts';
import { Banner, Button, Card, Chip, cx, DataHeader, LoadingState, PageMain } from '@absah/ui';
import { Bell, BellOff, ClipboardCheck, DoorOpen, FileClock, Lock, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { otherPushSchools, pushAvailability, pushFlagKey, subscribeBody, urlBase64ToBytes, type PushAvailability } from '@/lib/push';
import { useWorkspace } from '@/lib/workspace';

interface Browser {
  availability: PushAvailability;
  publicKey: string | null;
  /** This browser holds a push subscription (for any school). */
  subscribed: boolean;
}

const MESSAGES: Record<Exclude<PushAvailability, 'ready'>, string> = {
  unsupported: 'Browser ini belum mendukung notifikasi. Di iPhone, pasang Absah ke layar utama dulu, lalu buka dari sana.',
  off: 'Notifikasi push belum diaktifkan di server Absah. Hubungi admin.',
  denied: 'Notifikasi diblokir di pengaturan browser. Izinkan untuk situs ini, lalu muat ulang halaman.',
};

const KINDS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: DoorOpen, title: 'Tamu menunggu', text: 'Saat ada tamu yang mendaftar di gerbang untuk Anda.' },
  { icon: ClipboardCheck, title: 'Sesi belum diisi', text: 'Saat presensi sesi Anda belum terisi setelah jamnya lewat.' },
  { icon: FileClock, title: 'Izin perlu disetujui', text: 'Saat orang tua mengajukan izin yang menunggu keputusan Anda.' },
];

const readFlag = (schoolId: string) => {
  try {
    return localStorage.getItem(pushFlagKey(schoolId)) === '1';
  } catch {
    return false;
  }
};

/**
 * Notifikasi di HP ini (NTF-06): staff turn Web Push on for the active school. It tells them a guest
 * waits, a session is unfilled or an izin waits; never who or about whom (it shows on a lock screen).
 * The browser holds one subscription; the API keeps it per school, so it is turned on once per school.
 */
export default function Pengaturan() {
  const { schoolId, me } = useWorkspace();
  const schoolName = me.schools.find((s) => s.id === schoolId)?.name;
  const [browser, setBrowser] = useState<Browser | null>(null);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    const controller = new AbortController();
    void (async () => {
      const hasServiceWorker = 'serviceWorker' in navigator;
      const hasPushManager = 'PushManager' in window;
      const hasNotification = 'Notification' in window;
      const config = await api('/push/config', PushConfig, { schoolId, signal: controller.signal }).catch(() => ({ publicKey: null }));
      const reg = hasServiceWorker && hasPushManager ? await navigator.serviceWorker.getRegistration('/') : undefined;
      const subscription = await reg?.pushManager.getSubscription();
      if (controller.signal.aborted) return;
      setBrowser({
        availability: pushAvailability({ hasServiceWorker, hasPushManager, hasNotification, permission: hasNotification ? Notification.permission : null, publicKey: config.publicKey }),
        publicKey: config.publicKey,
        subscribed: Boolean(subscription),
      });
      setActive(Boolean(subscription) && readFlag(schoolId));
    })();
    return () => controller.abort();
  }, [schoolId]);

  async function enable() {
    if (!schoolId || !browser?.publicKey) return;
    setBusy(true);
    setMessage(null);
    try {
      if ((await Notification.requestPermission()) !== 'granted') {
        setMessage(MESSAGES.denied);
        return;
      }
      // The same worker as the portal's: one worker per scope, and it also shows the push.
      const reg = await navigator.serviceWorker.register('/portal-sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      const subscription = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(browser.publicKey) }));
      const body = subscribeBody(subscription.toJSON());
      if (!body) {
        setMessage('Browser ini tidak bisa menerima notifikasi. Coba browser lain.');
        return;
      }
      await api('/push/subscriptions', PushStatus, { method: 'PUT', schoolId, idempotencyKey: newIdempotencyKey(), body });
      try {
        localStorage.setItem(pushFlagKey(schoolId), '1');
      } catch {
        // private mode: it still works, the page just forgets that it is on
      }
      setBrowser({ ...browser, subscribed: true });
      setActive(true);
      setMessage('Notifikasi aktif di HP ini.');
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : 'Tidak bisa mengaktifkan notifikasi. Periksa internet dan coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (!schoolId) return;
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const subscription = await reg?.pushManager.getSubscription();
      if (subscription) await api('/push/subscriptions/remove', PushStatus, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body: { endpoint: subscription.endpoint } });
      try {
        localStorage.removeItem(pushFlagKey(schoolId));
        // The browser keeps its subscription while another school still uses it.
        if (subscription && otherPushSchools(localStorage, schoolId).length === 0) await subscription.unsubscribe();
      } catch {
        // storage unavailable: leave the browser subscription, the server no longer sends to it
      }
      setActive(false);
      setBrowser((b) => (b ? { ...b, subscribed: otherPushSchools(localStorage, schoolId).length > 0 } : b));
      setMessage('Notifikasi dimatikan di HP ini.');
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : 'Tidak bisa mematikan notifikasi. Periksa internet dan coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  const ready = browser?.availability === 'ready';
  const ok = message === 'Notifikasi aktif di HP ini.' || message === 'Notifikasi dimatikan di HP ini.';
  return (
    <PageMain width="lg">
      <DataHeader title="Notifikasi di HP ini" {...(schoolName ? { subtitle: schoolName } : {})} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card as="section" aria-labelledby="status-notifikasi" className="flex flex-col gap-4">
            {!browser && <LoadingState variant="detail" label="Memeriksa browser" />}
            {browser && (
              <>
                <div className="flex items-start gap-4">
                  <span
                    aria-hidden
                    className={cx('inline-flex size-12 shrink-0 items-center justify-center rounded-full', active ? 'bg-papan text-on-papan' : 'bg-kapur text-tinta-muted')}
                  >
                    {active ? <Bell strokeWidth={1.75} className="size-6" /> : <BellOff strokeWidth={1.75} className="size-6" />}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h2 id="status-notifikasi" className="m-0 flex flex-wrap items-center gap-2 text-body-strong">
                      {active ? 'Notifikasi menyala' : 'Notifikasi mati'}
                      <Chip tone={active ? 'hadir' : 'neutral'}>{active ? 'Aktif di HP ini' : 'Belum aktif'}</Chip>
                    </h2>
                    <p className="m-0 text-small text-tinta-muted">
                      Absah memberi tahu Anda saat ada tamu yang menunggu, sesi yang belum diisi, atau izin siswa yang perlu disetujui. Pesan tidak memuat nama siapa pun.
                    </p>
                  </div>
                </div>
                {browser.availability !== 'ready' && (
                  <Banner kind="warning" title="Belum bisa dinyalakan">
                    <span role="status">{MESSAGES[browser.availability]}</span>
                  </Banner>
                )}
                {ready && (
                  <div className="flex flex-wrap items-center gap-3">
                    <Button size="48" variant={active ? 'secondary' : 'primary'} disabled={busy} onClick={() => void (active ? disable() : enable())}>
                      {active ? 'Matikan notifikasi di HP ini' : 'Aktifkan notifikasi di HP ini'}
                    </Button>
                    {!active && <span className="text-small text-tinta-muted">Browser akan meminta izin sekali.</span>}
                  </div>
                )}
                {message && (
                  <p role="status" className={cx('m-0 text-small font-semibold', ok ? 'text-hadir' : 'text-alpa')}>
                    {message}
                  </p>
                )}
              </>
            )}
          </Card>

          <section aria-labelledby="yang-dikabarkan" className="flex flex-col gap-3">
            <h2 id="yang-dikabarkan" className="m-0 text-body-strong">
              Yang dikabarkan
            </h2>
            <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-3">
              {KINDS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="card-surface box-border flex items-start gap-3 rounded-kartu border border-hairline bg-kapur-raised p-4 md:flex-col md:gap-2">
                  <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-papan-soft text-papan">
                    <Icon strokeWidth={1.75} className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-isi-strong">{title}</span>
                    <span className="text-small text-tinta-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside aria-label="Tentang notifikasi" className="flex flex-col gap-4">
          <Card tone="muted" className="flex flex-col gap-2">
            <h2 className="m-0 flex items-center gap-2 text-body-strong">
              <Lock aria-hidden strokeWidth={1.75} className="size-4" /> Aman di layar kunci
            </h2>
            <p className="m-0 text-small text-tinta-muted">Notifikasi hanya menyebut apa yang terjadi, tidak pernah nama siswa atau tamu. Buka Absah untuk melihat rinciannya.</p>
          </Card>
          <Card tone="muted" className="flex flex-col gap-2">
            <h2 className="m-0 text-body-strong">Perlu diketahui</h2>
            <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
              <li>Berlaku untuk HP atau browser ini saja. Nyalakan di setiap perangkat yang Anda pakai.</li>
              <li>Bila Anda bekerja di lebih dari satu sekolah, aktifkan lagi setelah memilih sekolah itu.</li>
              <li>Di iPhone: buka Absah di Safari, Bagikan, Tambah ke Layar Utama, lalu buka dari ikon itu.</li>
            </ul>
          </Card>
        </aside>
      </div>
    </PageMain>
  );
}
