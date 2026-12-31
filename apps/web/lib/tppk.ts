import { messages } from '@absah/ui/messages';
import {
  TPPK_MIN_MEMBERS,
  TPPK_RECIPIENT_ROLES,
  TRACKING_CODE_LENGTH,
  type Role,
  type TppkCaseStatus,
  type TppkEventKind,
  type TppkMember,
  type TppkMemberList,
  type TppkReportCategory,
  type TppkReporterRelation,
  type TppkReportStatus,
} from '@absah/contracts';
import { staffCandidates } from './school-staff';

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

/** Two groups, easier to copy by hand. The API accepts the code with or without the dash. */
export const formatCode = (code: string) => (code.length === TRACKING_CODE_LENGTH ? `${code.slice(0, TRACKING_CODE_LENGTH / 2)}-${code.slice(TRACKING_CODE_LENGTH / 2)}` : code);

/** The address on the QR poster: the school id is not secret, the form is public. */
export const reportUrl = (origin: string, schoolId: string) => `${origin}/lapor?s=${encodeURIComponent(schoolId)}`;

/** Admin appoints the team (mirrors absah-api canAppointTppk). */
export const TPPK_APPOINTERS: Role[] = ['admin'];

export const CASE_STATUS_LABELS = { open: 'Ditangani', closed: 'Selesai' } as const satisfies Record<TppkCaseStatus, string>;
export const EVENT_LABELS = { catatan: 'Catatan', langkah: 'Langkah', ditutup: 'Ditutup', dibuka_kembali: 'Dibuka kembali' } as const satisfies Record<TppkEventKind, string>;

/** Who can be offered as a recipient: the contract's own rule, apart from the other staff pickers. */
export const recipientCandidates = (members: Parameters<typeof staffCandidates>[0]) => staffCandidates(members, TPPK_RECIPIENT_ROLES);

/** Whether the user is on the team that GET /tppk/members answered with. */
export const isTppkMember = (team: { items: readonly Pick<TppkMember, 'userId'>[] }, userId: string): boolean => team.items.some((m) => m.userId === userId);

/** A missing `active` counts as active, as the contract's default does. */
type Recipient = Partial<Pick<TppkMember, 'userId' | 'active'>>;
export type RecipientTeam = Pick<TppkMemberList, 'minimum' | 'belowMinimum'> & { items: readonly Recipient[] };

const isActive = (m: Recipient): boolean => m.active !== false;
const activeCount = (items: readonly Recipient[]): number => items.filter(isActive).length;

/**
 * The advice written to people (KM-3): the contract's minimum, and a second person as stand-in (the contract has no constant for
 * that). Warnings use the `minimum` the API answers with.
 */
const RECIPIENT_ADVICE = { minimum: TPPK_MIN_MEMBERS, suggested: 2 } as const;
const withAdvice = (text: string): string => text.replace('{minimum}', String(RECIPIENT_ADVICE.minimum)).replace('{suggested}', String(RECIPIENT_ADVICE.suggested));

/** Nobody can read the complaints. With a minimum of 1, the API's belowMinimum says it by itself (it counts active recipients). */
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
