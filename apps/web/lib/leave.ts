import type { LeaveKind, LeaveRequest, LeaveStatus, Role } from '@absah/contracts';

export const LEAVE_KIND_LABELS: Record<LeaveKind, string> = { sakit: 'Sakit', izin: 'Izin' };
export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
};
/**
 * Staff who can enter and decide izin. The API checks the wali kelas of each student, and in a small
 * school the admin is often a wali kelas too, so the admin role is included.
 */
export const LEAVE_STAFF: Role[] = ['guru', 'wali_kelas', 'wakasek', 'kepsek', 'admin'];

/** YYYY-MM-DD in the school timezone (CLAUDE.md rule 6). */
export const todayIn = (timezone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());

export function dateRangeLabel(startsOn: string, endsOn: string): string {
  const fmt = (d: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  return startsOn === endsOn ? fmt(startsOn) : `${fmt(startsOn)} – ${fmt(endsOn)}`;
}

/** Reasons a wali kelas hears most on the phone, per kind; one tap fills the field (still editable). */
export const COMMON_LEAVE_REASONS: Record<LeaveKind, string[]> = {
  sakit: ['Demam', 'Batuk dan pilek', 'Sakit perut', 'Kontrol ke dokter'],
  izin: ['Acara keluarga', 'Ada keluarga yang meninggal', 'Mengurus dokumen', 'Keperluan keluarga'],
};

/** Plain date math on ISO dates (no timezone involved). */
export function shiftDay(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Days in an inclusive range, 1 for a single day. */
export const spanDays = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;

/** Quick choices for the dates: today, tomorrow, today and tomorrow, three days from today. */
export function quickRanges(today: string): { label: string; from: string; to: string }[] {
  return [
    { label: 'Hari ini', from: today, to: today },
    { label: 'Besok', from: shiftDay(today, 1), to: shiftDay(today, 1) },
    { label: '2 hari', from: today, to: shiftDay(today, 1) },
    { label: '3 hari', from: today, to: shiftDay(today, 2) },
  ];
}

/**
 * "baru saja", "5 menit lalu", "2 jam lalu", "kemarin", "3 hari lalu" (UIX-01 D2). `nowMs` comes from the page (a clock that ticks),
 * so the label is a pure function and a test can pin it. A moment in the future (the phone's clock is ahead) reads "baru saja".
 */
export function agoLabel(iso: string, nowMs: number): string {
  const minutes = Math.floor((nowMs - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'kemarin' : `${days} hari lalu`;
}

/** Full date and time on the school clock, for the `title` of a relative time: "10 Des 2026, 08.15". */
export function dateTimeLabel(iso: string, timezone: string): string {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: timezone }).format(d);
  const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: timezone }).format(d).replace(':', '.');
  return `${date}, ${time}`;
}

/**
 * The order a decider wants (UIX-01 "urutan awal bermakna"): what waits comes first, the longest waiting on top; then the rest, the
 * newest decision first. A stable copy: the API's own order breaks ties.
 */
export function sortLeaves(items: readonly LeaveRequest[]): LeaveRequest[] {
  const time = (l: LeaveRequest) => Date.parse(l.decidedAt ?? l.cancelledAt ?? l.createdAt);
  return items
    .map((l, i) => ({ l, i }))
    .sort((a, b) => {
      const ap = a.l.status === 'pending';
      const bp = b.l.status === 'pending';
      if (ap !== bp) return ap ? -1 : 1;
      const diff = ap ? Date.parse(a.l.createdAt) - Date.parse(b.l.createdAt) : time(b.l) - time(a.l);
      return diff !== 0 ? diff : a.i - b.i;
    })
    .map((x) => x.l);
}

/** What a person can answer to an izin on the list: Setujui and Tolak are decisions, Batalkan is its own call. */
export type LeaveAnswer = 'approve' | 'reject' | 'cancel';

/** The request body of an answer. A note only goes with Tolak (the API takes `note` on a decision, max 300) and only when it has text. */
export function answerBody(answer: LeaveAnswer, note = ''): { approve: boolean; note?: string } | Record<string, never> {
  if (answer === 'cancel') return {};
  const text = note.trim();
  return answer === 'approve' ? { approve: true } : { approve: false, ...(text ? { note: text } : {}) };
}

/** The path of an answer under /leave-requests/{id}. */
export const answerPath = (id: string, answer: LeaveAnswer) => `/leave-requests/${id}/${answer === 'cancel' ? 'cancel' : 'decide'}`;

/**
 * The Idempotency-Key slot of an answer: one per (izin, answer, note). The same press sent again after a lost reply is the same slot, so
 * it reuses the key and the server answers once. Another note is another request (the same key with another body would be refused).
 */
export const answerSlot = (id: string, answer: LeaveAnswer, note = '') => `${id}:${answer}:${answer === 'reject' ? note.trim() : ''}`;

/** The key for a slot: the one already made, or a new one that is kept. `make` is `newIdempotencyKey` in the page. */
export function keyForSlot(keys: Map<string, string>, slot: string, make: () => string): string {
  const known = keys.get(slot);
  if (known) return known;
  const fresh = make();
  keys.set(slot, fresh);
  return fresh;
}

/** After the call: any answer from the API (saved or refused) ends the slot; no answer (the reply may have been lost) keeps the key. */
export function settleSlot(keys: Map<string, string>, slot: string, answered: boolean) {
  if (answered) keys.delete(slot);
}

export type LeaveActionKey = LeaveAnswer;

/**
 * The buttons of one row's action column, in the order they are shown (UIX-01 K2, K5): never more than two, so there is no overflow
 * menu. Setujui and Tolak are both one tap away. Someone who can answer a waiting izin has Tolak, so they are not offered Batalkan on
 * it too; the requester is not allowed to answer their own request and can still cancel it, and anyone can cancel an approved one.
 * The attachment is not an action of the row: it is the paperclip button next to the reason.
 */
export function leaveActionKeys(l: Pick<LeaveRequest, 'status' | 'requestedBy'>, who: { staff: boolean; meId: string }): LeaveActionKey[] {
  if (l.status === 'pending') return who.staff && l.requestedBy?.id !== who.meId ? ['approve', 'reject'] : ['cancel'];
  return l.status === 'approved' ? ['cancel'] : [];
}
