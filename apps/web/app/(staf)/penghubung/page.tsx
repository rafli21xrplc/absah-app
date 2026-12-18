'use client';

import { LiaisonSettings, LiaisonStudentList } from '@absah/contracts';
import { Avatar, Banner, Button, Card, Chip, DataHeader, DateInput, EmptyState, Field, Input, LoadingState, PageMain, SegmentedControl, Spinner } from '@absah/ui';
import { MessagesSquare } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { LiaisonThreadItems, useLiaisonThreads } from '../../_liaison/thread-list';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';
import { ToolbarSearch } from '../rekap/parts';

/** Buku penghubung for the wali kelas and guru mapel (write) and the admin (read, service hours). */
function Penghubung({ schoolId }: { schoolId: string }) {
  const { me, isAdmin } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const [params, setParams] = useUrlState();
  const unreadOnly = params.get('tampil') === 'belum-dibaca';
  // Names stay out of the address.
  const [query, setQuery] = useState('');
  const { list, error } = useLiaisonThreads(schoolId);
  const unread = list?.filter((t) => t.unread > 0) ?? [];
  const q = query.trim().toLowerCase();
  const rows = (unreadOnly ? unread : (list ?? [])).filter((t) => !q || `${t.studentName} ${t.className ?? ''}`.toLowerCase().includes(q));

  return (
    <PageMain width="full">
      <DataHeader
        title="Buku penghubung"
        subtitle={
          list && unread.length > 0
            ? `${unread.length} percakapan punya pesan yang belum Anda baca.`
            : 'Pesan antara sekolah dan orang tua, per siswa. Orang tua membalas lewat portal.'
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <StartThread schoolId={schoolId} />
          {isAdmin && <ServiceHours schoolId={schoolId} />}
        </div>
        <section className="flex min-w-0 flex-col gap-3" aria-labelledby="percakapan">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="percakapan" className="m-0 text-body-strong">
              Percakapan
            </h2>
            {list && list.length > 0 && (
              <div className="flex max-w-full min-w-0 flex-wrap items-center gap-3">
                <ToolbarSearch>
                  <Input type="search" className="w-full" aria-label="Cari percakapan" placeholder="Cari siswa atau rombel" value={query} onChange={(e) => setQuery(e.target.value)} />
                </ToolbarSearch>
                <SegmentedControl
                  label="Tampilkan"
                  value={unreadOnly ? 'belum-dibaca' : 'semua'}
                  onChange={(v) => setParams({ tampil: v === 'semua' ? null : v })}
                  options={[
                    { value: 'semua', label: 'Semua', count: list.length },
                    { value: 'belum-dibaca', label: 'Belum dibaca', count: unread.length },
                  ]}
                />
              </div>
            )}
          </div>
          {error && <Banner kind="error">{error}</Banner>}
          {!list && !error && <LoadingState variant="rows" label="Memuat percakapan" />}
          {list &&
            (list.length === 0 ? (
              <EmptyState kind="empty" icon={MessagesSquare} title="Belum ada percakapan.">
                Mulai dengan mencari siswa yang Anda ajar di kolom samping.
              </EmptyState>
            ) : rows.length === 0 ? (
              <EmptyState kind={q ? 'search' : 'done'} title={q ? 'Tidak ada percakapan yang cocok.' : 'Semua pesan sudah dibaca.'} />
            ) : (
              <LiaisonThreadItems items={rows} timezone={timezone} base="/penghubung" />
            ))}
        </section>
      </div>
    </PageMain>
  );
}

/** Find a student the user teaches to write to the parents. */
function StartThread({ schoolId }: { schoolId: string }) {
  const [query, setQuery] = useState('');
  // The answer is kept with the words it answers, so a slow reply for "ad" is never shown for "adi".
  const [found, setFound] = useState<{ q: string; items: LiaisonStudentList['items'] } | null>(null);
  const q = query.trim();
  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api(`/liaison/students?q=${encodeURIComponent(q)}`, LiaisonStudentList, { schoolId, signal: controller.signal })
        .then((r) => setFound({ q, items: r.items }))
        .catch(() => undefined);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [schoolId, q]);
  const items = found && found.q === q ? found.items : null;

  return (
    <Card as="section" padding="lg" aria-labelledby="tulis" className="flex flex-col gap-3">
      <h2 id="tulis" className="m-0 text-h2">
        Tulis ke orang tua
      </h2>
      <Field label="Cari siswa yang Anda ajar" hint={q.length >= 2 ? undefined : 'Ketik minimal 2 huruf nama.'}>
        <Input type="search" className="w-full" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nama siswa" autoComplete="off" />
      </Field>
      {q.length >= 2 && (
        <div aria-live="polite">
          {items === null ? (
            <p className="m-0 flex items-center gap-2 text-small text-tinta-muted">
              <Spinner size={16} /> Mencari…
            </p>
          ) : items.length === 0 ? (
            <p className="m-0 text-small text-tinta-muted">Tidak ada siswa yang Anda ajar bernama “{q}”.</p>
          ) : (
            <ul aria-label="Hasil pencarian" className="m-0 flex list-none flex-col overflow-hidden rounded-kontrol border border-garis-kuat p-0">
              {items.map((s) => (
                <li key={s.id} className="border-b border-garis last:border-b-0">
                  <Link href={`/penghubung/${s.id}`} className="flex min-h-11 items-center gap-3 bg-kapur-raised px-3 py-2 text-isi text-tinta no-underline hover:bg-ubin">
                    <Avatar name={s.name} seed={s.id} size={30} />
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{s.name}</span>
                      {s.className && <span className="text-tinta-muted"> · {s.className}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <p className="m-0 text-small text-tinta-muted">Wali kelas dan guru yang mengajar siswa itu ikut dalam percakapan yang sama.</p>
    </Card>
  );
}

/** Admin: WhatsApp notices outside these hours wait for the next start; messages are never held. */
function ServiceHours({ schoolId }: { schoolId: string }) {
  const [startsAt, setStartsAt] = useState('06:00');
  const [endsAt, setEndsAt] = useState('18:00');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api('/liaison/settings', LiaisonSettings, { schoolId })
      .then((s) => {
        setStartsAt(s.startsAt);
        setEndsAt(s.endsAt);
      })
      .catch(() => undefined);
  }, [schoolId]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await api('/liaison/settings', LiaisonSettings, { method: 'PUT', schoolId, idempotencyKey: newIdempotencyKey(), body: { startsAt, endsAt } });
      setMessage({ ok: true, text: 'Jam layanan tersimpan.' });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof ApiError ? err.message : 'Belum tersimpan.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" aria-labelledby="jam">
      <form onSubmit={(e) => void save(e)} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="jam" className="m-0 text-body-strong">
          Jam layanan
        </h2>
        <Chip>Admin</Chip>
      </div>
      <p className="m-0 text-small text-tinta-muted">Pemberitahuan WhatsApp di luar jam ini dikirim saat jam layanan dimulai. Pesannya sendiri tetap masuk.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Mulai">
          <DateInput type="time" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        </Field>
        <Field label="Selesai">
          <DateInput type="time" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </Field>
      </div>
      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={message.ok ? 'm-0 text-small font-semibold text-tinta' : 'm-0 text-small font-semibold text-alpa'}>
          {message.text}
        </p>
      )}
      <Button type="submit" variant="secondary" loading={busy} disabled={busy} className="self-start">
        Simpan jam layanan
      </Button>
      </form>
    </Card>
  );
}

export default function PenghubungPage() {
  const { schoolId } = useWorkspace();
  return (
    <IfCap
      name="portal.liaison"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Buku penghubung belum diaktifkan." />
        </PageMain>
      }
    >
      <Suspense>{schoolId && <Penghubung schoolId={schoolId} />}</Suspense>
    </IfCap>
  );
}
