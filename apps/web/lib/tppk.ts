import { messages } from '@absah/ui/messages';
import type { Role, TppkReportCategory, TppkReporterRelation, TppkReportStatus } from '@absah/contracts';

/** Plain words so a reporter can pick one. A helping label, not a legal classification. */
export const CATEGORY_LABELS: Record<TppkReportCategory, { label: string; hint: string }> = {
  fisik: { label: 'Kekerasan fisik', hint: 'Dipukul, ditendang, didorong, dilukai.' },
  psikis: { label: 'Kekerasan psikis', hint: 'Diancam, dihina, dipermalukan, ditakut-takuti.' },
  perundungan: { label: 'Perundungan', hint: 'Diejek atau dikucilkan berulang kali, termasuk di media sosial.' },
  seksual: { label: 'Kekerasan seksual', hint: 'Disentuh, dipaksa, atau dilecehkan secara seksual.' },
  diskriminasi: { label: 'Diskriminasi dan intoleransi', hint: 'Dibedakan karena agama, suku, disabilitas, atau latar belakang.' },
  kebijakan: { label: 'Aturan yang mengandung kekerasan', hint: 'Aturan atau hukuman sekolah yang menyakiti.' },
  lainnya: { label: 'Lainnya', hint: 'Tidak cocok dengan pilihan di atas.' },
};
export const CATEGORIES = Object.keys(CATEGORY_LABELS) as TppkReportCategory[];

export const RELATION_LABELS: Record<TppkReporterRelation, string> = {
  siswa: 'Siswa',
  orang_tua: 'Orang tua atau wali',
  guru: 'Guru',
  tenaga_kependidikan: 'Tenaga kependidikan',
  lainnya: 'Lainnya',
};
export const RELATIONS = Object.keys(RELATION_LABELS) as TppkReporterRelation[];

/** What the reporter reads on the tracking page. */
export const STATUS_LABELS: Record<TppkReportStatus, { label: string; hint: string }> = {
  diterima: { label: 'Diterima', hint: messages.pengaduan.statusReceived },
  ditangani: { label: 'Sedang ditangani', hint: messages.pengaduan.statusHandled },
  selesai: { label: 'Selesai', hint: messages.pengaduan.statusDone },
};

/** 10 characters as two groups of 5, easier to copy by hand. The API accepts it with or without the dash. */
export const formatCode = (code: string) => (code.length === 10 ? `${code.slice(0, 5)}-${code.slice(5)}` : code);

/** The address on the QR poster: the school id is not secret, the form is public. */
export const reportUrl = (origin: string, schoolId: string) => `${origin}/lapor?s=${encodeURIComponent(schoolId)}`;

/** Admin appoints the team (mirrors absah-api canAppointTppk). */
export const TPPK_APPOINTERS: Role[] = ['admin'];

export const CASE_STATUS_LABELS = { open: 'Ditangani', closed: 'Selesai' } as const;
export const EVENT_LABELS = { catatan: 'Catatan', langkah: 'Langkah', ditutup: 'Ditutup', dibuka_kembali: 'Dibuka kembali' } as const;

const NOT_APPOINTABLE: ReadonlySet<Role> = new Set<Role>(['orang_tua', 'siswa', 'pembimbing_industri']);

/** Staff who can be appointed: active staff, once each (a person may hold several roles). */
export function staffCandidates(members: { userId: string; name: string; role: Role; status: string }[]): { userId: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const m of members) if (m.status === 'active' && !NOT_APPOINTABLE.has(m.role) && !seen.has(m.userId)) seen.set(m.userId, m.name);
  return [...seen].map(([userId, name]) => ({ userId, name })).sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

/** Whether the user is on the team that GET /tppk/members answered with. */
export const isTppkMember = (team: { items: readonly { userId: string }[] }, userId: string): boolean => team.items.some((m) => m.userId === userId);

/** `active` arrives with the next contracts (default true); the pinned ones do not carry it, so its absence means "not said". */
type Recipient = { userId?: string; active?: boolean };
export type RecipientTeam = { items: readonly Recipient[]; minimum: number; belowMinimum: boolean };

const isActive = (m: Recipient): boolean => m.active !== false;
const activeCount = (items: readonly Recipient[]): number => items.filter(isActive).length;

/**
 * The advice written to people (KM-3). Not taken from TPPK_MIN_MEMBERS: the pinned contracts still say 3. Warnings keep using the
 * `minimum` the API answers with.
 */
const RECIPIENT_ADVICE = { minimum: 1, suggested: 2 } as const;
const withAdvice = (text: string): string => text.replace('{minimum}', String(RECIPIENT_ADVICE.minimum)).replace('{suggested}', String(RECIPIENT_ADVICE.suggested));

/**
 * Nobody can read the complaints. With a minimum of 1, the API's belowMinimum says it by itself (it counts active recipients),
 * which covers an inactive account even when `active` did not come through.
 */
export const noActiveRecipient = (team: RecipientTeam, active = activeCount(team.items)): boolean =>
  active === 0 || (team.belowMinimum && team.minimum <= 1);

/**
 * Stored recipients who can no longer be one: not in the school's active staff (`staffIds`, null while unknown) or marked inactive
 * by the API. Sending them again is refused (400), so they are shown apart and left out of the save.
 */
export function splitRecipients<T extends Recipient & { userId: string }>(items: readonly T[], staffIds: ReadonlySet<string> | null): { active: T[]; inactive: T[] } {
  const ok = (m: T) => isActive(m) && (!staffIds || staffIds.has(m.userId));
  return { active: items.filter(ok), inactive: items.filter((m) => !ok(m)) };
}

/**
 * The warning on the recipients page, from what the API answered: nobody at all is said apart from "too few". The minimum is the
 * API's (never a number written here), so it stays right whether the contract asks for 1 or 3.
 */
export function recipientWarning(team: RecipientTeam, active = activeCount(team.items)): { title: string; body: string } | null {
  const t = messages.pengaduan;
  if (noActiveRecipient(team, active)) return { title: t.noneTitle, body: t.noneBody };
  if (!team.belowMinimum) return null;
  return { title: t.fewTitle, body: t.fewBody.replace('{minimum}', String(team.minimum)).replace('{n}', String(active)) };
}

/** Plain help, not a warning (AC-2): one recipient is enough, a second one can stand in. Silent while a warning speaks. */
export const recipientHint = (active: number, warned: boolean): string | null =>
  !warned && active >= RECIPIENT_ADVICE.minimum && active < RECIPIENT_ADVICE.suggested ? withAdvice(messages.pengaduan.suggestTwo) : null;

export const recipientGuideTip = (): string => withAdvice(messages.pengaduan.guideMinimum);
