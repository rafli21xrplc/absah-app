import type { AttendanceStatus, DudiWorkDay, PklConfirmStatus, PklJournalStatus, PklReviewReason, Role } from '@absah/contracts';

/** Mirror absah-api canManagePkl / canSeeAllPkl (the API enforces them). */
export const PKL_MANAGERS: Role[] = ['admin', 'wakasek', 'humas_pkl'];
export const PKL_OVERSEERS: Role[] = ['admin', 'wakasek', 'humas_pkl', 'kepsek'];

export const CONFIRM_LABELS: Record<PklConfirmStatus, string> = {
  pending: 'Menunggu pembimbing industri',
  confirmed: 'Dikonfirmasi',
  needs_review: 'Perlu ditinjau guru',
  disputed: 'Disanggah',
  decided: 'Diputuskan guru',
};

export const REASON_LABELS: Record<PklReviewReason, string> = {
  outside_radius: 'di luar radius',
  outside_hours: 'di luar jam kerja',
  clock_skew: 'jam HP tidak cocok',
  no_industry_mentor: 'belum ada pembimbing industri',
};

export const JOURNAL_STATUS_LABELS: Record<PklJournalStatus, string> = { submitted: 'Menunggu tinjauan', approved: 'Disetujui', revision: 'Perlu revisi' };

export const STATUS_WORDS: Record<AttendanceStatus, string> = { H: 'Hadir', T: 'Terlambat', S: 'Sakit', I: 'Izin', A: 'Alpa' };

/** Mon-Fri 08.00-16.00: the usual office week, the starting point of the form. */
export const DEFAULT_WORK_HOURS: DudiWorkDay[] = [1, 2, 3, 4, 5].map((day) => ({ day, startsAt: '08:00', endsAt: '16:00' }));

/**
 * Coordinates pasted from Google Maps ("-6.2383, 106.9756" or a URL with "@-6.2383,106.9756,17z").
 * Returns null when there is no valid pair.
 */
export function parseCoordinates(text: string): { latitude: number; longitude: number } | null {
  const m = /(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/.exec(text);
  if (!m) return null;
  const latitude = Number(m[1]);
  const longitude = Number(m[2]);
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

/** "Sen–Jum 08.00–16.00" when every day shares the hours, else one entry per day. */
export function workHoursLabel(hours: DudiWorkDay[], dayLabels: Record<number, string>): string {
  if (hours.length === 0) return 'Belum ada hari kerja';
  const clock = (t: string) => t.replace(':', '.');
  const first = hours[0];
  const same = first && hours.every((h) => h.startsAt === first.startsAt && h.endsAt === first.endsAt);
  const consecutive = hours.every((h, i) => i === 0 || h.day === (hours[i - 1]?.day ?? 0) + 1);
  if (first && same) {
    const last = hours[hours.length - 1] ?? first;
    const days = consecutive && hours.length > 2 ? `${dayLabels[first.day]}–${dayLabels[last.day]}` : hours.map((h) => dayLabels[h.day]).join(', ');
    return `${days} ${clock(first.startsAt)}–${clock(first.endsAt)}`;
  }
  return hours.map((h) => `${dayLabels[h.day]} ${clock(h.startsAt)}–${clock(h.endsAt)}`).join(', ');
}

/** "07.52" on the school clock (CLAUDE.md rule 6). */
export const clockIn = (iso: string, timezone: string) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)).replace(':', '.');

export interface Position {
  latitude: number;
  longitude: number;
  accuracyM: number;
}

/** Why the location could not be read, in plain words (GeolocationPositionError codes). */
export function geoErrorMessage(code: number): string {
  if (code === 1) return 'Izin lokasi ditolak. Buka pengaturan browser, izinkan lokasi untuk situs ini, lalu coba lagi.';
  if (code === 3) return 'Lokasi belum terbaca. Pindah ke dekat jendela atau luar ruangan, lalu coba lagi.';
  return 'Lokasi tidak tersedia. Nyalakan GPS di HP, lalu coba lagi.';
}

/** Reads the location once, only when the student presses the button (no background tracking). */
export function readPosition(geo: Geolocation | undefined = typeof navigator === 'undefined' ? undefined : navigator.geolocation): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!geo) {
      reject(new Error(geoErrorMessage(2)));
      return;
    }
    geo.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracyM: Math.round(p.coords.accuracy) }),
      (e) => reject(new Error(geoErrorMessage(e.code))),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  });
}

interface PlacementLike {
  status: 'active' | 'cancelled';
  startsOn: string;
  endsOn: string;
}

export type PlacementPhase = 'berjalan' | 'akan' | 'selesai' | 'batal';
export type PlacementView = PlacementPhase | 'semua';

export const PHASE_LABELS: Record<PlacementPhase, string> = { berjalan: 'Berjalan', akan: 'Akan datang', selesai: 'Selesai', batal: 'Batal' };

/** Where a placement stands against today on the school's calendar. */
export function placementPhase(p: PlacementLike, today: string): PlacementPhase {
  if (p.status === 'cancelled') return 'batal';
  if (p.endsOn < today) return 'selesai';
  return p.startsOn > today ? 'akan' : 'berjalan';
}

export function placementCounts(items: readonly PlacementLike[], today: string): Record<PlacementView, number> {
  const counts: Record<PlacementView, number> = { berjalan: 0, akan: 0, selesai: 0, batal: 0, semua: items.length };
  for (const p of items) counts[placementPhase(p, today)] += 1;
  return counts;
}

const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** "Sisa 12 hari", "Berakhir hari ini", "Mulai besok", "Mulai 5 hari lagi"; null once over or cancelled. */
export function placementTiming(p: PlacementLike, today: string): string | null {
  const phase = placementPhase(p, today);
  if (phase === 'akan') {
    const ahead = days(today, p.startsOn);
    return ahead === 1 ? 'Mulai besok' : `Mulai ${ahead} hari lagi`;
  }
  if (phase !== 'berjalan') return null;
  const left = days(today, p.endsOn);
  return left === 0 ? 'Berakhir hari ini' : left === 1 ? 'Sisa 1 hari' : `Sisa ${left} hari`;
}

/** A search matches the student, the rombel, the DUDI and both supervisors. */
export function matchesPlacement(
  p: { student: { name: string; className: string }; partner: { name: string }; schoolMentor: { name: string } | null; industryMentor: { name: string } | null },
  needle: string,
): boolean {
  const q = needle.trim().toLocaleLowerCase('id');
  return !q || [p.student.name, p.student.className, p.partner.name, p.schoolMentor?.name, p.industryMentor?.name].filter(Boolean).join(' ').toLocaleLowerCase('id').includes(q);
}

/** Placements still to run or running that have no pembimbing industri yet, out of those that are. */
export function missingIndustryMentor(items: readonly (PlacementLike & { industryMentor: unknown })[], today: string): { missing: number; of: number } {
  const open = items.filter((p) => ['berjalan', 'akan'].includes(placementPhase(p, today)));
  return { missing: open.filter((p) => !p.industryMentor).length, of: open.length };
}
