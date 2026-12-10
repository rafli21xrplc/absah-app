'use client';

import { CandidateList, SubstitutionItem, SubstitutionList, type SubstituteCandidate } from '@absah/contracts';
import { Avatar, Banner, Button, Card, Chip, DataHeader, DateInput, Dialog, EmptyState, Field, IconButton, LoadingState, PageMain, SegmentedControl } from '@absah/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { IfCap } from '@/lib/capabilities';
import { dayLabel } from '@/lib/teacher';
import { todayIn } from '@/lib/leave';
import { shiftDate } from '@/lib/student-hours';
import { candidateFacts, orderSubstitutions, sessionTimeLabel, SUBSTITUTION_ASSIGNING, SUBSTITUTION_READING, substitutionCounts, TEACHER_LEAVE_KIND_LABELS, type SubstitutionView } from '@/lib/teacher';
import { useUrlState } from '@/lib/url-state';
import { useWorkspace } from '@/lib/workspace';

const VIEWS = ['semua', 'belum', 'sudah'] as const satisfies readonly SubstitutionView[];

/** Guru pengganti (GRU-03): sessions whose teacher is on izin stay here until someone is assigned. */
function Pengganti() {
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const today = todayIn(timezone);
  const assigns = hasRole(...SUBSTITUTION_ASSIGNING);
  const [params, setParams] = useUrlState();
  const asked = params.get('tanggal') ?? '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : today;
  const [loaded, setLoaded] = useState<{ date: string; items: SubstitutionItem[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [picking, setPicking] = useState<SubstitutionItem | null>(null);
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    if (!schoolId) return;
    api(`/substitutions?date=${date}`, SubstitutionList, { schoolId })
      .then((r) => {
        setLoaded({ date, items: r.items });
        setError(null);
      })
      .catch(() => setError('Tidak bisa memuat daftar pengganti.'));
  }, [schoolId, date, reloads]);

  const goDate = (next: string) => {
    setNotice(null);
    setParams({ tanggal: next === today ? null : next });
  };
  const items = loaded?.date === date ? loaded.items : null;
  const counts = substitutionCounts(items ?? []);
  const asked2 = params.get('tampil');
  const view: SubstitutionView = VIEWS.find((v) => v === asked2) ?? (counts.belum > 0 ? 'belum' : 'semua');
  const rows = orderSubstitutions(items ?? []).filter((i) => view === 'semua' || (view === 'belum') === (i.status === 'needed'));
  const isToday = date === today;

  if (!hasRole(...SUBSTITUTION_READING)) {
    return (
      <PageMain width="full">
        <DataHeader title="Guru pengganti" />
        <EmptyState kind="noAccess" title="Peran Anda tidak membuka daftar guru pengganti." />
      </PageMain>
    );
  }

  return (
    <PageMain width="full">
      <DataHeader title="Guru pengganti" subtitle="Jam pelajaran yang gurunya sedang izin. Tunjuk guru yang kosong supaya kelas tidak ditinggal." />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Tanggal" className="w-56">
            <DateInput type="date" value={date} onChange={(e) => e.target.value && goDate(e.target.value)} />
          </Field>
          <IconButton variant="secondary" className="lg:size-9" label="Hari sebelumnya" onClick={() => goDate(shiftDate(date, -1))} icon={<ChevronLeft strokeWidth={1.75} className="size-4" />} />
          <IconButton variant="secondary" className="lg:size-9" label="Hari berikutnya" onClick={() => goDate(shiftDate(date, 1))} icon={<ChevronRight strokeWidth={1.75} className="size-4" />} />
          {!isToday && (
            <Button variant="secondary" onClick={() => goDate(today)}>
              Hari ini
            </Button>
          )}
        </div>
        {items && items.length > 0 && (
          <SegmentedControl
            label="Tampilkan"
            value={view}
            onChange={(v) => setParams({ tampil: v })}
            options={[
              { value: 'belum', label: 'Belum ada pengganti', count: counts.belum },
              { value: 'sudah', label: 'Sudah ada', count: counts.sudah },
              { value: 'semua', label: 'Semua', count: counts.semua },
            ]}
          />
        )}
      </div>
      {error && <Banner kind="error">{error}</Banner>}
      {notice && (
        <Banner kind="info" title="Tersimpan">
          {notice}
        </Banner>
      )}
      {!items && !error && <LoadingState variant="cards" />}
      {items && items.length > 0 && (
        <p className="m-0 text-isi text-tinta-muted" role="status">
          {dayLabel(date)}: {counts.belum > 0 ? `${counts.belum} sesi belum punya pengganti` : 'semua sesi sudah punya pengganti'}
          {counts.belum > 0 && counts.sudah > 0 ? `, ${counts.sudah} sudah ada.` : '.'}
        </p>
      )}
      {items &&
        (items.length === 0 ? (
          <EmptyState kind="done" title="Tidak ada sesi yang gurunya sedang izin.">
            Hanya izin yang sudah disetujui yang muncul. Daftar memuat sesi yang sudah dibuat sistem untuk hari itu, jadi hari yang belum berjalan masih kosong.
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState kind="done" title={view === 'belum' ? 'Semua sesi sudah punya pengganti.' : 'Belum ada sesi yang diganti.'} />
        ) : (
          <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0 xl:grid-cols-2 2xl:grid-cols-3">
            {rows.map((i) => (
              <Card as="li" key={i.session.id} aria-label={`${i.session.owner.name} ${sessionTimeLabel(i.session.period)}`} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip square tone="papan">
                    {i.session.owner.name}
                  </Chip>
                  <span className="text-isi-strong tabular-nums">{sessionTimeLabel(i.session.period)}</span>
                  {i.session.subject && <span className="text-small text-tinta-muted">{i.session.subject.name}</span>}
                </div>
                <p className="m-0 flex flex-wrap items-center gap-2 text-isi">
                  <Avatar name={i.absentTeacher.name} seed={i.absentTeacher.id} size={30} />
                  <span>{i.absentTeacher.name}</span>
                  {i.leaveKind && <Chip tone={i.leaveKind === 'sakit' ? 'sakit' : i.leaveKind === 'izin' ? 'izin' : 'papan'}>{TEACHER_LEAVE_KIND_LABELS[i.leaveKind]}</Chip>}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {i.status === 'needed' ? <Chip tone="alpa">Belum ada pengganti</Chip> : <Chip tone="hadir">Pengganti: {i.substitute?.name}</Chip>}
                  {assigns && (
                    <Button variant={i.status === 'needed' ? 'primary' : 'secondary'} onClick={() => setPicking(i)}>
                      {i.status === 'needed' ? 'Pilih pengganti' : 'Ganti pengganti'}
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </ul>
        ))}
      {picking && (
        <PickDialog
          key={picking.session.id}
          schoolId={schoolId}
          item={picking}
          onClose={() => setPicking(null)}
          onDone={(name) => {
            setNotice(`${name} menggantikan ${picking.absentTeacher.name} di ${picking.session.owner.name}, ${sessionTimeLabel(picking.session.period)}.`);
            setPicking(null);
            setReloads((n) => n + 1);
          }}
        />
      )}
    </PageMain>
  );
}

function PickDialog({ schoolId, item, onClose, onDone }: { schoolId: string | null; item: SubstitutionItem; onClose: () => void; onDone: (name: string) => void }) {
  const [list, setList] = useState<SubstituteCandidate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api(`/substitutions/candidates?sessionId=${item.session.id}`, CandidateList, { schoolId })
      .then((r) => setList(r.items))
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat guru yang kosong.'));
  }, [schoolId, item.session.id]);

  async function assign(c: SubstituteCandidate) {
    setBusy(c.userId);
    setError(null);
    try {
      await api('/substitutions', SubstitutionItem, { method: 'POST', schoolId, idempotencyKey: newIdempotencyKey(), body: { sessionId: item.session.id, substituteId: c.userId } });
      onDone(c.name);
    } catch (err) {
      // The list may be stale (someone else just assigned this teacher): say why and show it again.
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu coba lagi.');
      setBusy(null);
      api(`/substitutions/candidates?sessionId=${item.session.id}`, CandidateList, { schoolId })
        .then((r) => setList(r.items))
        .catch(() => undefined);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={item.status === 'needed' ? 'Pilih pengganti' : 'Ganti pengganti'}
      description={`Menggantikan ${item.absentTeacher.name} di ${item.session.owner.name}, ${sessionTimeLabel(item.session.period)}${item.session.subject ? `, ${item.session.subject.name}` : ''}. Guru yang paling cocok ada di atas.`}
    >
      <div role="group" aria-label="Guru yang kosong" className="flex flex-col gap-3">
        {error && <Banner kind="error">{error}</Banner>}
        {!list && !error && <LoadingState variant="rows" />}
        {list?.length === 0 && <EmptyState bare headingLevel="p" kind="empty" title="Tidak ada guru yang kosong pada jam ini." />}
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {list?.map((c, n) => (
            <li key={c.userId} className="flex flex-wrap items-center gap-3 rounded-kontrol border border-batas-lembut p-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  {c.name}
                  {n === 0 && list.length > 1 && <Chip tone="papan">Disarankan</Chip>}
                </span>
                <span className="flex flex-wrap gap-1">
                  {candidateFacts(c).map((f) => (
                    <Chip key={f.label} tone={f.tone}>
                      {f.label}
                    </Chip>
                  ))}
                </span>
              </div>
              <Button aria-label={`Tugaskan ${c.name}`} loading={busy === c.userId} disabled={busy !== null && busy !== c.userId} onClick={() => void assign(c)}>
                Tugaskan
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}

export default function PenggantiPage() {
  return (
    <IfCap
      name="teacher.attendance"
      fallback={
        <PageMain>
          <EmptyState kind="empty" title="Guru pengganti belum diaktifkan." />
        </PageMain>
      }
    >
      <Suspense>
        <Pengganti />
      </Suspense>
    </IfCap>
  );
}
