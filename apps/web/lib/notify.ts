import { messages } from '@absah/ui/messages';
import type { NotificationStatus, Role, TemplateCode } from '@absah/contracts';

/** Mirrors absah-api canSeeNotifications. */
export const NOTIFY_VIEWERS: Role[] = ['admin', 'operator'];

export const STATUS_LABELS: Record<NotificationStatus, string> = {
  queued: 'Antre',
  sent: 'Terkirim',
  delivered: 'Diterima',
  read: 'Dibaca',
  failed: 'Gagal',
};

export const TEMPLATE_LABELS: Record<TemplateCode, string> = {
  absent_marked: 'Alpa',
  leave_approved: 'Izin disetujui',
  leave_rejected: 'Izin ditolak',
  liaison_message: 'Buku penghubung',
  login_otp: 'Kode masuk',
  mbg_count: 'Jumlah hadir MBG',
  mbg_count_corrected: 'Koreksi MBG',
  mbg_forecast: 'Prakiraan MBG',
  student_sent_home: 'Dipulangkan dari UKS',
  student_picked_up: 'Dijemput pulang',
  unlisted_pickup: 'Penjemput tidak terdaftar',
  tppk_report_received: messages.pengaduan.notifyReport,
  tppk_team_changed: messages.pengaduan.notifyRecipients,
  pkl_mentor_assigned: 'Akses pembimbing industri',
  pkl_checkin_missing: 'Pengingat absen PKL',
  student_discipline_threshold: 'Catatan kesiswaan perlu dibicarakan',
  student_bill_due: 'Pengingat tagihan sekolah yang segera jatuh tempo',
  tracer_invitation: 'Undangan kabar alumni',
};

/** Plain words for the common failure codes; the code itself stays visible for support. */
export function errorLabel(code: string | null): string {
  if (!code) return 'Tidak diketahui';
  if (code === 'template_not_approved') return 'Template belum disetujui WhatsApp';
  if (code === 'no_template') return 'Template tidak ditemukan';
  if (code === 'network') return 'Koneksi ke WhatsApp gagal';
  if (code.startsWith('http_429')) return 'Batas kirim WhatsApp tercapai';
  if (code === 'wa_131026' || code.includes(':131026')) return 'Nomor tidak bisa menerima WhatsApp';
  return 'Ditolak WhatsApp';
}

/** What the admin can do about a failure, in one line under the reason. */
export function errorAdvice(code: string | null): string {
  if (code === 'template_not_approved' || code === 'no_template') return 'Pesan jenis ini menunggu persetujuan WhatsApp. Hubungi tim Absah.';
  if (code === 'network' || code?.startsWith('http_429')) return 'Biasanya sementara. Pesan baru akan dicoba seperti biasa.';
  if (code === 'wa_131026' || code?.includes(':131026')) return 'Periksa nomor WhatsApp orang tua di Kontak siswa.';
  return 'Hubungi orang tua lewat telepon bila pesannya penting.';
}

/** Share of today's messages that reached the phone (diterima or dibaca), or null when none were sent. */
export function deliveredShare(counts: Partial<Record<NotificationStatus, number>>): number | null {
  const total = Object.values(counts).reduce((s, n) => s + (n ?? 0), 0);
  return total === 0 ? null : ((counts.delivered ?? 0) + (counts.read ?? 0)) / total;
}
