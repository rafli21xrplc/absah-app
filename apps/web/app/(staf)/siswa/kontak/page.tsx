'use client';

import { StudentContacts, type GuardianRelation } from '@absah/contracts';
import { Avatar, Banner, Button, buttonStyles, Card, Chip, cx, DataHeader, EmptyState, ErrorState, Field, Input, LoadingState, PageMain } from '@absah/ui';
import { ArrowLeft, MessageCircle, Smartphone, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { normalizePhone } from '@/lib/auth';
import { useWorkspace } from '@/lib/workspace';

const RELATION_LABELS: Record<GuardianRelation, string> = { ayah: 'Ayah', ibu: 'Ibu', wali: 'Wali' };
const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');
const TICK = 'flex cursor-pointer items-start gap-2 text-small text-tinta [&>input]:mt-0.5 [&>input]:size-4 [&>input]:shrink-0 [&>input]:accent-papan';

/**
 * WhatsApp numbers of one student (ORT-02, NTF): guardians receive messages and action links, and
 * with portal access log in to the Absah app as orang tua; the student's own number is their login. Numbers are shown masked; typing a new one
 * replaces it, an empty field leaves it unchanged. The student id is in the query, never a name.
 */
function ContactsView() {
  const studentId = useSearchParams().get('id') ?? '';
  const { schoolId } = useWorkspace();
  const [contacts, setContacts] = useState<StudentContacts | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [unchanged, setUnchanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(newIdempotencyKey);

  const load = useCallback(() => {
    if (!schoolId || !studentId) return;
    api(`/students/${studentId}/contacts`, StudentContacts, { schoolId })
      .then((c) => {
        setLoadError(null);
        setContacts(c);
      })
      .catch((err: unknown) => setLoadError(err instanceof ApiError ? err.message : 'Tidak bisa memuat kontak.'));
  }, [schoolId, studentId]);
  useEffect(load, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schoolId || !contacts) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const typed = (name: string) => normalizePhone(String(data.get(name) ?? ''));
    type GuardianChange = { guardianId: string; phone?: string | null; portal?: boolean };
    const body: { studentPhone?: string | null; guardians?: GuardianChange[] } = {};
    if (typed('student')) body.studentPhone = typed('student');
    if (data.get('endStudent') === 'on') body.studentPhone = null;
    const guardians = contacts.guardians.flatMap((g): GuardianChange[] => {
      if (data.get(`clear-${g.id}`) === 'on') return [{ guardianId: g.id, phone: null }];
      const change: GuardianChange = { guardianId: g.id };
      const phone = typed(`guardian-${g.id}`);
      if (phone) change.phone = phone;
      const portal = data.get(`portal-${g.id}`) === 'on';
      if (portal !== g.portal) change.portal = portal;
      return Object.keys(change).length > 1 ? [change] : [];
    });
    if (guardians.length) body.guardians = guardians;
    setUnchanged(Object.keys(body).length === 0);
    if (Object.keys(body).length === 0) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      setContacts(await api(`/students/${studentId}/contacts`, StudentContacts, { method: 'PUT', body, schoolId, idempotencyKey: key }));
      setSaved(true);
      setKey(newIdempotencyKey());
      form.reset();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VALIDATION_FAILED') setError('Periksa nomor WhatsApp: harus diawali 08 atau +628. Masuk aplikasi butuh nomor wali.');
      else setError(err instanceof ApiError ? err.message : 'Tidak tersimpan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  const header = (subtitle?: string) => (
    <DataHeader
      title="Kontak WhatsApp"
      {...(subtitle ? { subtitle } : {})}
      actions={
        <Link className={linkButton} href="/siswa">
          <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Data siswa
        </Link>
      }
    />
  );

  if (!studentId) {
    return (
      <PageMain width="full">
        {header()}
        <EmptyState kind="empty" title="Pilih siswa dulu.">Buka Data siswa, lalu pilih Kontak WhatsApp pada baris siswa.</EmptyState>
      </PageMain>
    );
  }
  if (!contacts) {
    return (
      <PageMain width="full">
        {header()}
        {loadError ? <ErrorState title={loadError} onRetry={load} /> : <LoadingState variant="detail" label="Memuat kontak" />}
      </PageMain>
    );
  }

  const withPhone = contacts.guardians.filter((g) => g.phone).length;
  const withPortal = contacts.guardians.filter((g) => g.portal).length;

  return (
    <PageMain width="full">
      {header(`${contacts.name} · ${contacts.className ?? 'tanpa rombel'}`)}

      <ul aria-label="Ringkasan kontak" className="m-0 flex list-none flex-wrap gap-2 p-0">
        <li>
          <Chip tone={withPhone > 0 ? 'hadir' : 'alpa'} icon={MessageCircle}>
            {withPhone > 0 ? `${withPhone} dari ${contacts.guardians.length} wali menerima pesan` : 'Belum ada wali yang menerima pesan'}
          </Chip>
        </li>
        <li>
          <Chip tone={withPortal > 0 ? 'papan' : 'neutral'} icon={UserRound}>
            {withPortal > 0 ? `${withPortal} wali bisa masuk aplikasi` : 'Belum ada wali yang masuk aplikasi'}
          </Chip>
        </li>
        <li>
          <Chip tone={contacts.account.active ? 'papan' : 'neutral'} icon={Smartphone}>
            {contacts.account.active ? 'Siswa bisa masuk aplikasi' : 'Siswa belum masuk aplikasi'}
          </Chip>
        </li>
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <form className="flex min-w-0 flex-col gap-4" onSubmit={(e) => void save(e)} onChange={() => {
            setKey(newIdempotencyKey());
            setUnchanged(false);
          }}>
          <Card as="section" className="flex flex-col gap-4" aria-labelledby="kontak-wali">
            <div className="flex flex-col gap-1">
              <h2 id="kontak-wali" className="m-0 text-body-strong">
                Orang tua dan wali
              </h2>
              <p className="m-0 text-small text-tinta-muted">Menerima pesan dan tautan dari sekolah, misalnya saat anak alpa.</p>
            </div>
            {contacts.guardians.length === 0 && <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada data wali.">Wali ikut terisi saat data Dapodik dimasukkan.</EmptyState>}
            <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-2">
              {contacts.guardians.map((g) => (
                // Keyed on the saved state: form.reset() must not bring back the previous portal tick.
                <li key={`${g.id}:${String(g.portal)}:${g.phone ?? ''}`} className="box-border flex min-w-0 flex-col gap-3 rounded-md border border-garis bg-kapur p-4">
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar name={g.name} seed={g.id} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body-strong">{g.name}</span>
                      <span className="text-small text-tinta-muted">{RELATION_LABELS[g.relation]}</span>
                    </span>
                    {g.portal && <Chip tone="papan">Masuk aplikasi</Chip>}
                  </span>
                  <Field
                    label={`${RELATION_LABELS[g.relation]}: ${g.name}`}
                    hint={g.phone ? `Sekarang ${g.phone}. Kosongkan bila tidak berubah.` : 'Belum ada nomor.'}
                  >
                    <Input name={`guardian-${g.id}`} type="tel" inputMode="tel" placeholder="0812 3456 7890" autoComplete="off" />
                  </Field>
                  <label className={TICK}>
                    <input type="checkbox" name={`portal-${g.id}`} defaultChecked={g.portal} />
                    <span>Boleh masuk aplikasi: {g.name} masuk ke aplikasi Absah dengan nomor ini</span>
                  </label>
                  {g.phone && (
                    <label className={TICK}>
                      <input type="checkbox" name={`clear-${g.id}`} />
                      <span>Hapus nomor {g.name}</span>
                    </label>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          <Card as="section" className="flex flex-col gap-4" aria-labelledby="kontak-siswa">
            <div className="flex flex-col gap-1">
              <h2 id="kontak-siswa" className="m-0 text-body-strong">
                Nomor siswa
              </h2>
              <p className="m-0 text-small text-tinta-muted">Dipakai siswa untuk masuk ke aplikasi Absah dengan kode WhatsApp.</p>
            </div>
            <Field
              label="WhatsApp siswa"
              hint={contacts.account.phone ? `Sekarang ${contacts.account.phone}${contacts.account.active ? '' : ', tidak aktif'}. Kosongkan bila tidak berubah.` : 'Belum ada nomor.'}
              className="lg:max-w-120"
            >
              <Input name="student" type="tel" inputMode="tel" placeholder="0812 3456 7890" autoComplete="off" />
            </Field>
            {contacts.account.active && (
              <label className={TICK}>
                <input type="checkbox" name="endStudent" />
                <span>Hentikan akses siswa ke aplikasi</span>
              </label>
            )}
          </Card>

          {error && <Banner kind="error">{error}</Banner>}
          {unchanged && (
            <Banner kind="info" title="Belum ada perubahan">
              Ketik nomor baru atau ubah centang, lalu simpan.
            </Banner>
          )}
          <div className="card-surface flex flex-wrap items-center justify-end gap-3 rounded-kartu border border-hairline bg-kapur-raised px-4 py-3 lg:sticky lg:bottom-3 lg:z-30">
            {saved && (
              <p role="status" className="m-0 mr-auto text-small font-semibold text-hadir">
                Kontak tersimpan.
              </p>
            )}
            <Button variant="stabilo" type="submit" disabled={busy}>
              {busy ? 'Menyimpan…' : 'Simpan kontak'}
            </Button>
          </div>
        </form>

        <aside aria-label="Tentang kontak">
          <Card tone="muted" className="flex flex-col gap-2">
            <h2 className="m-0 text-body-strong">Yang perlu diketahui</h2>
            <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
              <li>Nomor diawali 08 atau +628. Spasi dan tanda hubung boleh.</li>
              <li>Kolom kosong tidak mengubah nomor yang sudah ada.</li>
              <li>Nomor hanya ditampilkan sebagian supaya tetap terlindungi.</li>
              <li>Wali yang boleh masuk aplikasi memakai satu nomor untuk semua anaknya, juga di sekolah lain.</li>
              <li>Menghapus nomor wali menghentikan pesan dan akses aplikasinya.</li>
            </ul>
          </Card>
        </aside>
      </div>
    </PageMain>
  );
}

export default function ContactsPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ContactsView />
    </Suspense>
  );
}
