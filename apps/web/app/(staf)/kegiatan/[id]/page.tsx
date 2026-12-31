'use client';

import { Activity, ActivityMemberList, ActivityRecap, SessionDetail } from '@absah/contracts';
import {
  Badge,
  Banner,
  Button,
  buttonStyles,
  Card,
  cx,
  DataCard,
  DataHeader,
  DateInput,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  PageMain,
  Pagination,
  PersonCell,
  SearchBox,
  SkeletonRows,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
  usePaged,
} from '@absah/ui';
import { AlertTriangle, ArrowLeft, CalendarCheck, Percent, Plus, Users, X } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ACTIVITY_MANAGERS, DAY_LABELS, DAYS, KIND_LABELS, LOCATION_LABELS, monthRange, percent, scheduleLabel } from '@/lib/activities';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { monthIn } from '@/lib/journal';
import { todayIn } from '@/lib/leave';
import { useWorkspace } from '@/lib/workspace';

type Member = ActivityMemberList['items'][number];
type RecapRow = ActivityRecap['items'][number];

/** Below this rate a member is listed under "Perlu perhatian". */
const LOW_RATE = 0.75;
const RECAP_PAGE = 15;
const linkButton = cx(buttonStyles({ variant: 'secondary' }), 'no-underline');

/** One activity: open today's session, members (pembina or managers), monthly rekap. v3: stats, rekap table, members aside. */
export default function KegiatanDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { schoolId, me, hasRole } = useWorkspace();
  const timezone = me.schools.find((s) => s.id === schoolId)?.timezone ?? 'Asia/Jakarta';
  const manager = hasRole(...ACTIVITY_MANAGERS);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [month, setMonth] = useState(() => monthIn(timezone));
  const [recap, setRecap] = useState<ActivityRecap | null>(null);
  const [recapFailed, setRecapFailed] = useState(false);
  const [reloads, setReloads] = useState(0);
  const coach = activity?.coaches.some((c) => c.id === me.user.id) ?? false;

  const load = useCallback(() => {
    if (!schoolId) return;
    api(`/activities/${id}`, Activity, { schoolId })
      .then((a) => {
        setError(null);
        setActivity(a);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat kegiatan.'));
  }, [schoolId, id]);
  useEffect(load, [load]);

  useEffect(() => {
    if (!schoolId || !month) return;
    const { from, to } = monthRange(month);
    api(`/activities/${id}/recap?from=${from}&to=${to}`, ActivityRecap, { schoolId })
      .then((r) => {
        setRecapFailed(false);
        setRecap(r);
      })
      .catch(() => setRecapFailed(true));
  }, [schoolId, id, month, reloads]);

  async function openSession() {
    setBusy(true);
    setError(null);
    try {
      const session = await api(`/activities/${id}/sessions`, SessionDetail, { method: 'POST', schoolId, body: {} });
      router.push(`/sesi/${session.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum terbuka. Periksa sinyal, lalu coba lagi.');
      setBusy(false);
    }
  }

  async function setActive(active: boolean) {
    setBusy(true);
    setConfirmOff(false);
    try {
      setActivity(await api(`/activities/${id}`, Activity, { method: 'PATCH', schoolId, idempotencyKey: newIdempotencyKey(), body: { active } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Belum tersimpan.');
    } finally {
      setBusy(false);
    }
  }

  const today = todayIn(timezone);
  const weekday = ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const meetsToday = activity ? activity.active && (activity.days.length === 0 ? inRange(activity, today) : activity.days.includes(weekday) && inRange(activity, today)) : false;
  const rated = recap?.items.filter((r) => r.presentRate !== null) ?? [];
  const average = rated.length > 0 ? rated.reduce((n, r) => n + (r.presentRate ?? 0), 0) / rated.length : null;
  const low = rated.filter((r) => (r.presentRate ?? 1) < LOW_RATE);

  if (!activity) {
    return (
      <PageMain width="full">
        <DataHeader title="Kegiatan" actions={<BackLink />} />
        {error ? <ErrorState title={error} onRetry={load} /> : <LoadingState variant="detail" label="Memuat kegiatan" />}
      </PageMain>
    );
  }

  return (
    <PageMain width="full">
      <DataHeader
        title={activity.name}
        subtitle={`${KIND_LABELS[activity.kind]} · ${LOCATION_LABELS[activity.location]} · ${scheduleLabel(activity)}`}
        actions={
          <>
            <BackLink />
            {manager && activity.active && (
              <Button variant="secondary" disabled={busy} onClick={() => setConfirmOff(true)}>
                Nonaktifkan
              </Button>
            )}
            {activity.active && (coach || manager) && (
              <Button variant="stabilo" disabled={busy} onClick={() => void openSession()}>
                <CalendarCheck aria-hidden strokeWidth={1.75} className="size-4" /> Presensi kegiatan hari ini
              </Button>
            )}
          </>
        }
      />

      {error && <Banner kind="error">{error}</Banner>}
      {!activity.active && (
        <Banner kind="warning" title="Kegiatan tidak aktif">
          Sesi presensinya tidak dibuat lagi. Rekap lama tetap bisa dilihat.
          {manager && (
            <span className="mt-2 block">
              <Button variant="secondary" disabled={busy} onClick={() => void setActive(true)}>
                Aktifkan lagi
              </Button>
            </span>
          )}
        </Banner>
      )}

      <ul aria-label="Ringkasan kegiatan" className="m-0 grid list-none grid-cols-2 gap-3 p-0 xl:grid-cols-4">
        <li className="flex">
          <StatCard className="flex-1" title="Peserta" tone="papan" icon={Users} value={activity.memberCount} unit="siswa" note={activity.coaches.length > 0 ? `Pembina: ${activity.coaches.map((c) => c.name).join(', ')}` : 'Belum ada pembina'} />
        </li>
        <li className="flex">
          <StatCard className="flex-1" title="Pertemuan bulan ini" tone="hadir" icon={CalendarCheck} value={recap?.sessions ?? '–'} unit="pertemuan" note={meetsToday ? 'Ada jadwal hari ini' : 'Tidak ada jadwal hari ini'} />
        </li>
        <li className="flex">
          <StatCard className="flex-1" title="Rata-rata kehadiran" tone="izin" icon={Percent} value={percent(average)} meter={average} note="Hadir dan terlambat dihitung hadir" />
        </li>
        <li className="flex">
          <StatCard className="flex-1" title="Perlu perhatian" tone={low.length > 0 ? 'alpa' : 'netral'} icon={AlertTriangle} value={low.length} unit="siswa" note={`Kehadiran di bawah ${Math.round(LOW_RATE * 100)}%`} />
        </li>
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <RecapCard recap={recap} failed={recapFailed} month={month} onMonth={setMonth} onRetry={() => setReloads((n) => n + 1)} />
        <div className="flex min-w-0 flex-col gap-4">
          <Members schoolId={schoolId} activityId={id} canEdit={coach || manager} onSaved={load} />
          <Card tone="muted" className="flex flex-col gap-3">
            <h2 className="m-0 text-body-strong">Jadwal</h2>
            <ul aria-label={scheduleLabel(activity)} className="m-0 flex list-none gap-1 p-0">
              {DAYS.map((d) => (
                <li
                  key={d}
                  className={cx(
                    'inline-flex h-8 flex-1 items-center justify-center rounded-md text-small font-semibold',
                    activity.days.includes(d) ? 'bg-papan text-on-papan' : 'bg-kapur text-tinta-muted',
                    d === weekday && 'ring-2 ring-papan ring-offset-1',
                  )}
                >
                  {DAY_LABELS[d]}
                </li>
              ))}
            </ul>
            <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
              <li>{scheduleLabel(activity)}</li>
              <li>Presensi kegiatan terpisah dari presensi kelas: siswa yang alpa di sini tidak tercatat alpa di kelas.</li>
              <li>Pembina membuka sesi dari tombol di atas, lalu mengisi seperti presensi kelas.</li>
            </ul>
          </Card>
        </div>
      </div>

      <Dialog
        alert
        open={confirmOff}
        onOpenChange={setConfirmOff}
        title="Nonaktifkan kegiatan ini?"
        description="Sesi presensinya tidak dibuat lagi. Peserta dan rekap lama tetap tersimpan, dan kegiatan bisa diaktifkan lagi."
        actions={
          <Button variant="danger" disabled={busy} onClick={() => void setActive(false)}>
            Ya, nonaktifkan
          </Button>
        }
      />
    </PageMain>
  );
}

function BackLink() {
  return (
    <Link className={linkButton} href="/kegiatan">
      <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> Kegiatan
    </Link>
  );
}

function inRange(a: { startsOn: string | null; endsOn: string | null }, day: string) {
  return (!a.startsOn || a.startsOn <= day) && (!a.endsOn || day <= a.endsOn);
}

function RecapCard({ recap, failed, month, onMonth, onRetry }: { recap: ActivityRecap | null; failed: boolean; month: string; onMonth: (m: string) => void; onRetry: () => void }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => {
    const items = recap?.items ?? [];
    // Lowest attendance first: the pembina reads who needs a word, not an alphabetical list.
    return [...items]
      .filter((r) => !q || r.name.toLowerCase().includes(q))
      .sort((a, b) => (a.presentRate ?? 2) - (b.presentRate ?? 2) || a.name.localeCompare(b.name));
  }, [recap, q]);
  const paged = usePaged(rows, RECAP_PAGE);

  return (
    <DataCard
      title="Rekap kehadiran kegiatan"
      {...(recap ? { aside: `${recap.sessions} pertemuan. Terpisah dari rekap kehadiran kelas.` } : {})}
      toolbar={
        <>
          <SearchBox label="Cari peserta" value={query} onChange={setQuery} className="w-52" />
          <label className="flex items-center gap-2 text-small text-tinta-muted">
            Bulan
            <DateInput type="month" value={month} onChange={(e) => onMonth(e.target.value)} />
          </label>
        </>
      }
      {...(rows.length > RECAP_PAGE ? { footer: <Pagination page={paged.page} pageCount={paged.pageCount} total={paged.total} size={RECAP_PAGE} onPage={paged.setPage} /> } : {})}
    >
      {failed && <ErrorState headingLevel="h3" title="Rekap belum bisa dimuat." onRetry={onRetry} />}
      {!recap && !failed && <SkeletonRows count={4} />}
      {recap && recap.items.length === 0 && <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada peserta untuk direkap." />}
      {recap && recap.items.length > 0 && rows.length === 0 && <EmptyState bare headingLevel="h3" kind="search" title="Tidak ada peserta dengan nama itu." />}
      {rows.length > 0 && (
        <Table caption="Rekap kehadiran per peserta" bare dense sticky className="min-w-[40rem]">
          <TableHead>
            <tr>
              <Th>Siswa</Th>
              {(['H', 'T', 'S', 'I', 'A'] as const).map((c) => (
                <Th key={c} className="text-right">
                  <abbr title={CODE_LABELS[c]} className="no-underline">
                    {c}
                  </abbr>
                </Th>
              ))}
              <Th className="w-40">Kehadiran</Th>
            </tr>
          </TableHead>
          <TableBody>
            {paged.slice.map((r) => (
              <RecapLine key={r.enrollmentId} row={r} />
            ))}
          </TableBody>
        </Table>
      )}
    </DataCard>
  );
}

const CODE_LABELS = { H: 'Hadir', T: 'Terlambat', S: 'Sakit', I: 'Izin', A: 'Alpa' } as const;

function RecapLine({ row }: { row: RecapRow }) {
  const rate = row.presentRate;
  const tone = rate === null ? 'bg-garis' : rate >= 0.9 ? 'bg-hadir' : rate >= LOW_RATE ? 'bg-telat' : 'bg-alpa';
  return (
    <TableRow>
      <Th scope="row">
        <PersonCell name={row.name} detail={row.className} />
      </Th>
      {(['H', 'T', 'S', 'I', 'A'] as const).map((c) => (
        <Td key={c} className={cx('text-right tabular-nums', row.counts[c] === 0 && 'text-tinta-muted', c === 'A' && row.counts.A > 0 && 'font-semibold text-alpa')}>
          {row.counts[c]}
        </Td>
      ))}
      <Td>
        <span className="flex items-center gap-2">
          <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-kapur">
            <span className={cx('block h-full rounded-full', tone)} style={{ width: `${Math.round((rate ?? 0) * 100)}%` }} />
          </span>
          <span className="w-10 text-right tabular-nums text-isi-strong">{percent(rate)}</span>
          {rate !== null && rate < LOW_RATE && <Badge tone="alpa">Rendah</Badge>}
        </span>
      </Td>
    </TableRow>
  );
}

function Members({ schoolId, activityId, canEdit, onSaved }: { schoolId: string | null; activityId: string; canEdit: boolean; onSaved: () => void }) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Member[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const key = useRef<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    api(`/activities/${activityId}/members`, ActivityMemberList, { schoolId })
      .then((r) => setMembers(r.items))
      .catch(() => setMembers([]));
  }, [schoolId, activityId]);

  useEffect(() => {
    if (!schoolId || !canEdit || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api(`/activities/students?q=${encodeURIComponent(query.trim())}`, ActivityMemberList, { schoolId, signal: controller.signal })
        .then((r) => setFound(r.items))
        .catch(() => undefined);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [schoolId, canEdit, query]);

  const change = (next: Member[]) => {
    key.current = null;
    setMembers(next);
    setDirty(true);
    setMessage(null);
  };

  async function save() {
    if (!members) return;
    key.current ??= newIdempotencyKey();
    setBusy(true);
    try {
      const saved = await api(`/activities/${activityId}/members`, ActivityMemberList, {
        method: 'PUT',
        schoolId,
        idempotencyKey: key.current,
        body: { enrollmentIds: members.map((m) => m.enrollmentId) },
      });
      key.current = null;
      setMembers(saved.items);
      setDirty(false);
      setMessage({ ok: true, text: 'Peserta tersimpan.' });
      onSaved();
    } catch (err) {
      setMessage({ ok: false, text: err instanceof ApiError ? err.message : 'Belum tersimpan. Periksa sinyal, lalu simpan lagi.' });
    } finally {
      setBusy(false);
    }
  }

  const has = (m: Member) => members?.some((x) => x.enrollmentId === m.enrollmentId) ?? false;
  const results = query.trim().length >= 2 ? found.filter((s) => !has(s)) : [];

  return (
    <DataCard title="Peserta" {...(members ? { aside: `${members.length} siswa` } : {})}>
      {canEdit && (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-small font-semibold text-tinta">
            Tambah siswa
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ketik minimal 2 huruf nama" autoComplete="off" />
          </label>
          {query.trim().length >= 2 && (
            <ul aria-label="Hasil pencarian" className="m-0 flex max-h-56 list-none flex-col gap-1 overflow-y-auto p-0">
              {results.length === 0 && <li className="text-small text-tinta-muted">Tidak ada siswa lain dengan nama itu.</li>}
              {results.map((s) => (
                <li key={s.enrollmentId}>
                  <button
                    type="button"
                    onClick={() => change([...(members ?? []), s])}
                    className="box-border flex w-full cursor-pointer items-center gap-2 rounded-md border border-dashed border-garis bg-transparent px-3 py-2 text-left text-tinta hover:border-papan hover:bg-papan-tipis"
                  >
                    <Plus aria-hidden strokeWidth={2} className="size-4 shrink-0 text-papan" />
                    <span className="min-w-0 flex-1 truncate text-isi">
                      <span className="sr-only">Tambah </span>
                      {s.name}
                      <span className="sr-only"> · </span>
                    </span>
                    <span className="text-small text-tinta-muted">{s.className}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {!members && <SkeletonRows count={3} />}
      {members && members.length === 0 && <EmptyState bare headingLevel="h3" kind="empty" title="Belum ada peserta." />}
      {members && members.length > 0 && (
        <ul aria-label="Peserta" tabIndex={0} className="m-0 flex max-h-[28rem] list-none flex-col overflow-y-auto p-0">
          {members.map((m) => (
            <li key={m.enrollmentId} className="flex items-center gap-2 border-b border-hairline py-2 last:border-b-0">
              <span className="min-w-0 flex-1">
                <PersonCell name={m.name} detail={m.className} />
              </span>
              {canEdit && (
                <button
                  type="button"
                  aria-label={`Keluarkan ${m.name}`}
                  onClick={() => change(members.filter((x) => x.enrollmentId !== m.enrollmentId))}
                  className="inline-flex size-11 cursor-pointer items-center justify-center rounded-md border-transparent bg-transparent text-tinta-muted hover:bg-alpa-soft hover:text-alpa lg:size-9"
                >
                  <X aria-hidden strokeWidth={2} className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {message && (
        <p role="status" className={cx('m-0 text-small', message.ok ? 'text-hadir' : 'text-alpa')}>
          {message.text}
        </p>
      )}
      {canEdit && (
        <Button disabled={!dirty || busy} onClick={() => void save()}>
          {busy ? 'Menyimpan…' : 'Simpan peserta'}
        </Button>
      )}
    </DataCard>
  );
}
