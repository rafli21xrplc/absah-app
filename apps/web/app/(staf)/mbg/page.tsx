'use client';

import { MbgDaily, MbgSettings } from '@absah/contracts';
import {
  Banner,
  Button,
  Card,
  Chip,
  DataHeader,
  DateInput,
  Dialog,
  EmptyState,
  Field,
  Input,
  LoadingState,
  PageMain,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from '@absah/ui';
import { Clock, Send, Utensils } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { normalizePhone } from '@/lib/auth';
import { timeIn } from '@/lib/gate';
import { clock, MBG_MANAGERS, mbgStatusLine } from '@/lib/mbg';
import { useWorkspace } from '@/lib/workspace';
import { Rate } from '../rekap/parts';
import { MbgForecastSection } from './forecast';

/**
 * Jumlah hadir MBG (RKP-08): today's present students per rombel, sent to the PIC at the cutoff.
 * Admins set the cutoff and PIC, and can send a correction when attendance changed afterwards.
 */
export default function MbgPage() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const manager = hasRole(...MBG_MANAGERS);
  const [daily, setDaily] = useState<MbgDaily | null>(null);
  const [settings, setSettings] = useState<MbgSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    if (!schoolId) return;
    Promise.all([api('/mbg/daily', MbgDaily, { schoolId }), api('/mbg/settings', MbgSettings, { schoolId })])
      .then(([d, s]) => {
        setDaily(d);
        setSettings(s);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat data MBG.'));
  }, [schoolId, reloads]);

  async function recount() {
    if (!schoolId || !daily) return;
    setBusy(true);
    setNotice(null);
    try {
      const next = await api('/mbg/daily/recount', MbgDaily, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey() });
      const changed = JSON.stringify(next.classes) !== JSON.stringify(daily.classes);
      setDaily(next);
      setNotice({ text: changed ? 'Koreksi tersimpan dan dikirim ke PIC.' : 'Angka tidak berubah. Tidak ada koreksi yang dikirim.', ok: true });
    } catch (err) {
      setNotice({ text: err instanceof ApiError ? err.message : 'Koreksi gagal. Coba lagi.', ok: false });
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schoolId || !settings) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const typed = normalizePhone(String(data.get('picPhone') ?? ''));
    const picName = String(data.get('picName') ?? '').trim();
    const body = {
      cutoffTime: String(data.get('cutoffTime') ?? settings.cutoffTime).slice(0, 5),
      picName: picName || null,
      // Left out keeps the stored number; "hapus" removes it; a typed number replaces it.
      ...(data.get('clearPhone') === 'on' ? { picPhone: null } : typed ? { picPhone: typed } : {}),
    };
    setBusy(true);
    setNotice(null);
    try {
      setSettings(await api('/mbg/settings', MbgSettings, { method: 'PUT', schoolId, idempotencyKey: newIdempotencyKey(), body }));
      setNotice({ text: 'Pengaturan MBG tersimpan.', ok: true });
      form.reset();
      setReloads((n) => n + 1);
    } catch (err) {
      const text =
        err instanceof ApiError && err.code === 'VALIDATION_FAILED'
          ? 'Periksa jam (HH.MM) dan nomor WhatsApp (diawali 08 atau +628).'
          : err instanceof ApiError
            ? err.message
            : 'Tidak tersimpan. Coba lagi.';
      setNotice({ text, ok: false });
    } finally {
      setBusy(false);
    }
  }

  const share = daily && daily.total.enrolled > 0 ? daily.total.present / daily.total.enrolled : null;

  return (
    <PageMain width="full">
      <DataHeader title="Jumlah hadir MBG" subtitle={daily ? mbgStatusLine(daily, timezone) : 'Siswa yang hadir hari ini, untuk porsi Makan Bergizi Gratis.'} />
      {error && <Banner kind="error">{error}</Banner>}
      {notice &&
        (notice.ok ? (
          <Banner kind="info" title="Tersimpan">
            {notice.text}
          </Banner>
        ) : (
          <Banner kind="error">{notice.text}</Banner>
        ))}
      {!daily && !error && <LoadingState variant="cards" label="Memuat jumlah hadir MBG" />}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {daily && (
            <>
              <div role="group" aria-label="Hari ini" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <StatCard
                  title="Porsi hari ini"
                  tone="hadir"
                  icon={Utensils}
                  value={daily.total.present}
                  unit={`dari ${daily.total.enrolled} siswa aktif`}
                  meter={share}
                  note="Siswa hadir dan terlambat"
                />
                <StatCard
                  title="Belum diisi"
                  tone={daily.total.unrecorded > 0 ? 'telat' : 'netral'}
                  icon={Clock}
                  value={daily.total.unrecorded}
                  unit="siswa"
                  note={daily.total.unrecorded > 0 ? 'Presensinya belum masuk' : 'Semua presensi masuk'}
                />
                <StatCard
                  title="Kirim ke PIC"
                  tone="papan"
                  icon={Send}
                  value={clock(daily.cutoffTime)}
                  className="col-span-2 sm:col-span-1"
                  note={daily.sentAt ? `Terkirim pukul ${timeIn(timezone, daily.sentAt)}` : daily.status === 'counted' ? 'Tidak dikirim: belum ada nomor PIC' : 'Jam batas hari ini'}
                />
              </div>
              {daily.status === 'not_school_day' ? (
                <EmptyState kind="offDay" title="Bukan hari sekolah.">
                  Tidak ada laporan MBG hari ini.
                </EmptyState>
              ) : daily.classes.length === 0 ? (
                <EmptyState kind="empty" title="Belum ada rombel dengan siswa aktif." />
              ) : (
                <Table caption="Jumlah hadir per rombel" sticky dense>
                  <TableHead>
                    <TableRow>
                      <Th>Rombel</Th>
                      <Th className="text-right">Hadir</Th>
                      <Th className="text-right">Siswa</Th>
                      <Th className="text-right">Belum diisi</Th>
                      <Th>Persen hadir</Th>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {daily.classes.map((c) => (
                      <TableRow key={c.classId}>
                        <Td>
                          <span className="flex flex-wrap items-center gap-2">
                            <Chip square tone="papan">
                              {c.name}
                            </Chip>
                            {c.corrected && <Chip tone="stabilo">Dikoreksi</Chip>}
                          </span>
                        </Td>
                        <Td className="text-right font-semibold tabular-nums">{c.present}</Td>
                        <Td className="text-right tabular-nums">{c.enrolled}</Td>
                        <Td className="text-right tabular-nums">{c.unrecorded ? <span className="font-semibold text-telat">{c.unrecorded}</span> : '–'}</Td>
                        <Td>
                          <Rate value={c.enrolled > 0 ? c.present / c.enrolled : null} />
                        </Td>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </>
          )}
          {schoolId && daily && <MbgForecastSection schoolId={schoolId} timezone={timezone} />}
        </div>

        <aside className="flex min-w-0 flex-col gap-4" aria-label="Pengaturan dan koreksi MBG">
          {settings && (
            <Card as="section" aria-labelledby="pengaturan" className="flex flex-col gap-4">
              <h2 id="pengaturan" className="m-0 text-body-strong">
                Pengaturan
              </h2>
              {manager ? (
                <form className="flex flex-col gap-3" onSubmit={(e) => void saveSettings(e)}>
                  <Field label="Jam batas" hint="Angka hadir dihitung dan dikirim ke PIC pada jam ini.">
                    <DateInput name="cutoffTime" type="time" required defaultValue={settings.cutoffTime} />
                  </Field>
                  <Field label="Nama PIC MBG" optional>
                    <Input name="picName" className="w-full" defaultValue={settings.picName ?? ''} maxLength={100} autoComplete="off" />
                  </Field>
                  <Field label={`WhatsApp PIC ${settings.picPhone ? `(sekarang ${settings.picPhone})` : '(belum ada)'}`} hint="Kosongkan untuk memakai nomor yang tersimpan.">
                    <Input name="picPhone" className="w-full" type="tel" inputMode="tel" placeholder="0812 3456 7890" autoComplete="off" />
                  </Field>
                  {settings.picPhone && (
                    <label className="flex items-start gap-2 text-isi">
                      <input type="checkbox" name="clearPhone" className="mt-0.5" /> Hapus nomor PIC (angka tetap dihitung, tidak dikirim)
                    </label>
                  )}
                  <Button type="submit" loading={busy && !asking} disabled={busy} className="self-start">
                    Simpan pengaturan
                  </Button>
                </form>
              ) : (
                <dl className="m-0 grid grid-cols-[7rem_minmax(0,1fr)] gap-y-2 text-isi">
                  <dt className="text-tinta-muted">Jam batas</dt>
                  <dd className="m-0">{clock(settings.cutoffTime)}</dd>
                  <dt className="text-tinta-muted">PIC</dt>
                  <dd className="m-0">{settings.picName ?? 'Belum diisi'}</dd>
                </dl>
              )}
            </Card>
          )}
          {manager && daily?.status === 'counted' && (
            <Card as="section" aria-labelledby="koreksi" className="flex flex-col gap-3">
              <h2 id="koreksi" className="m-0 text-body-strong">
                Koreksi
              </h2>
              <p className="m-0 text-isi text-tinta-muted">Bila presensi berubah setelah jam batas, kirim angka terbaru ke PIC. Angka yang sudah terkirim tetap tercatat.</p>
              <Button variant="secondary" disabled={busy} className="self-start" onClick={() => setAsking(true)}>
                Hitung ulang dan kirim koreksi
              </Button>
            </Card>
          )}
        </aside>
      </div>
      <Dialog
        open={asking}
        onOpenChange={(open) => !busy && setAsking(open)}
        alert
        title="Hitung ulang jumlah hadir?"
        description="Rombel yang angkanya berubah dikirim ulang ke PIC sebagai koreksi. Bila tidak ada yang berubah, tidak ada pesan."
        actions={
          <Button loading={busy} onClick={() => void recount()}>
            Ya, hitung ulang
          </Button>
        }
      />
    </PageMain>
  );
}
