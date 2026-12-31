import { STAFF_ROLES } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { INVITE_ROLES, ROLE_LABELS } from './roles';

describe('INVITE_ROLES', () => {
  it('offers every staff role except pembimbing industri and the old tppk role (BSAN-01)', () => {
    expect(INVITE_ROLES).toEqual(STAFF_ROLES.filter((r) => r !== 'pembimbing_industri' && r !== 'tppk'));
    expect(INVITE_ROLES).not.toContain('tppk');
  });
  it('still names the old role for people who have it', () => {
    expect(ROLE_LABELS.tppk).toBe('Penerima pengaduan (peran lama)');
  });
});
