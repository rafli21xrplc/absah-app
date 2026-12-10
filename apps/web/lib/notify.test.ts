import { NOTIFICATION_STATUSES, TEMPLATE_CODES } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { deliveredShare, errorAdvice, errorLabel, STATUS_LABELS, TEMPLATE_LABELS } from './notify';

describe('notify labels', () => {
  it('covers every status and template', () => {
    expect(Object.keys(STATUS_LABELS).sort()).toEqual([...NOTIFICATION_STATUSES].sort());
    expect(Object.keys(TEMPLATE_LABELS).sort()).toEqual([...TEMPLATE_CODES].sort());
  });

  it('explains common failures in plain words', () => {
    expect(errorLabel('wa_131026')).toBe('Nomor tidak bisa menerima WhatsApp');
    expect(errorLabel('http_400:131026')).toBe('Nomor tidak bisa menerima WhatsApp');
    expect(errorLabel('http_429:130429')).toBe('Batas kirim WhatsApp tercapai');
    expect(errorLabel('template_not_approved')).toBe('Template belum disetujui WhatsApp');
    expect(errorLabel(null)).toBe('Tidak diketahui');
  });
});

describe('errorAdvice and deliveredShare', () => {
  it('says what to do next', () => {
    expect(errorAdvice('template_not_approved')).toContain('tim Absah');
    expect(errorAdvice('wa_131026')).toContain('Kontak siswa');
    expect(errorAdvice('network')).toContain('sementara');
    expect(errorAdvice(null)).toContain('telepon');
  });
  it('counts diterima and dibaca as reached', () => {
    expect(deliveredShare({})).toBeNull();
    expect(deliveredShare({ queued: 1, sent: 1, delivered: 1, read: 1 })).toBe(0.5);
  });
});
