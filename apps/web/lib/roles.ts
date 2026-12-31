import { messages } from '@absah/ui/messages';
import { STAFF_ROLES, type Role } from '@absah/contracts';

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  operator: 'Operator',
  kepsek: 'Kepala sekolah',
  wakasek: 'Wakil kepala sekolah',
  wali_kelas: 'Wali kelas',
  guru: 'Guru',
  piket: 'Guru piket',
  petugas_uks: 'Petugas UKS',
  guru_bk: 'Guru BK',
  guru_tahfidz: 'Guru tahfidz',
  bendahara: 'Bendahara',
  tppk: messages.pengaduan.oldRole,
  pembina: 'Pembina',
  humas_pkl: 'Humas / koordinator PKL',
  pembimbing_pkl: 'Guru pembimbing PKL',
  pembimbing_industri: 'Pembimbing industri',
  orang_tua: 'Orang tua',
  siswa: 'Siswa',
};

/**
 * Roles the invitation forms offer. A pembimbing industri is invited from the PKL page. `tppk` gives no access at all (only the
 * list of recipients does), so it is no longer offered (BSAN-01); people who already have it keep its label.
 */
export const INVITE_ROLES = STAFF_ROLES.filter((r) => r !== 'pembimbing_industri' && r !== 'tppk');
