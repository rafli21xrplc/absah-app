import { describe, expect, it } from 'vitest';
import { SUBSCRIPTION_TIERS } from '@absah/contracts';
import { dateLabel, groupDigits, monthLabel, rupiah, seats, share, tariffSentence, tierRange } from './billing';

describe('billing labels', () => {
  it('formats rupiah the Indonesian way', () => {
    expect(rupiah(28_387)).toBe('Rp28.387');
    expect(rupiah(9_000_000)).toBe('Rp9.000.000');
    expect(share('3225.8065')).toBe('Rp3.225,81');
  });

  it('names months and dates', () => {
    expect(monthLabel('2027-01')).toBe('Januari 2027');
    expect(dateLabel('2027-02-15')).toBe('15 Februari 2027');
  });

  it('words the tariff from the contract, so the numbers cannot drift', () => {
    expect(tariffSentence(SUBSCRIPTION_TIERS)).toBe('Rp2.500 per siswa per bulan untuk siswa ke-1 sampai 300, Rp2.000 untuk ke-301 sampai 600, Rp1.500 di atas 600.');
  });

  it('names a tier and counts its students with at most two decimals', () => {
    expect(tierRange(1, 300)).toBe('Siswa 1–300');
    expect(tierRange(301, 600)).toBe('Siswa 301–600');
    expect(tierRange(601, null)).toBe('Siswa 601 ke atas');
    expect(seats('300.0000')).toBe('300');
    expect(seats('32.2581')).toBe('32,26');
  });

  it('groups VA digits by four', () => {
    expect(groupDigits('9881234567890')).toBe('9881 2345 6789 0');
  });
});
