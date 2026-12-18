import { describe, expect, it } from 'vitest';
import { DAY_LABELS } from './activities';
import { DEFAULT_WORK_HOURS, matchesPlacement, missingIndustryMentor, parseCoordinates, placementCounts, placementPhase, placementTiming, workHoursLabel } from './pkl';

describe('parseCoordinates', () => {
  it('reads a pasted pair or a Google Maps URL', () => {
    expect(parseCoordinates('-6.2383, 106.9756')).toEqual({ latitude: -6.2383, longitude: 106.9756 });
    expect(parseCoordinates('https://www.google.com/maps/@-6.238312,106.975601,17z')).toEqual({ latitude: -6.238312, longitude: 106.975601 });
  });

  it('refuses text without a valid pair', () => {
    expect(parseCoordinates('Jl. Raya Bekasi')).toBeNull();
    expect(parseCoordinates('95.1, 106.9')).toBeNull();
  });
});

describe('workHoursLabel', () => {
  it('collapses a regular week', () => {
    expect(workHoursLabel(DEFAULT_WORK_HOURS, DAY_LABELS)).toBe('Sen–Jum 08.00–16.00');
  });

  it('lists irregular days', () => {
    expect(
      workHoursLabel(
        [
          { day: 1, startsAt: '08:00', endsAt: '16:00' },
          { day: 6, startsAt: '08:00', endsAt: '12:00' },
        ],
        DAY_LABELS,
      ),
    ).toBe('Sen 08.00–16.00, Sab 08.00–12.00');
    expect(workHoursLabel([], DAY_LABELS)).toBe('Belum ada hari kerja');
  });
});

describe('clockIn', () => {
  it('shows the school clock', async () => {
    const { clockIn } = await import('./pkl');
    expect(clockIn('2027-01-12T00:52:00Z', 'Asia/Jakarta')).toBe('07.52');
    expect(clockIn('2027-01-12T00:52:00Z', 'Asia/Makassar')).toBe('08.52');
  });
});

describe('readPosition', () => {
  const geo = (outcome: { coords?: { latitude: number; longitude: number; accuracy: number }; code?: number }): Geolocation =>
    ({
      getCurrentPosition: (ok: PositionCallback, fail?: PositionErrorCallback | null) => {
        if (outcome.coords) ok({ coords: outcome.coords } as GeolocationPosition);
        else fail?.({ code: outcome.code ?? 2 } as GeolocationPositionError);
      },
    }) as unknown as Geolocation;

  it('reads one position with a rounded accuracy', async () => {
    const { readPosition } = await import('./pkl');
    await expect(readPosition(geo({ coords: { latitude: -6.2383, longitude: 106.9756, accuracy: 12.6 } }))).resolves.toEqual({ latitude: -6.2383, longitude: 106.9756, accuracyM: 13 });
  });

  it('explains a refused permission and a missing GPS', async () => {
    const { readPosition } = await import('./pkl');
    await expect(readPosition(geo({ code: 1 }))).rejects.toThrow(/Izin lokasi ditolak/);
    await expect(readPosition(undefined)).rejects.toThrow(/Nyalakan GPS/);
  });
});

const placement = (startsOn: string, endsOn: string, status: 'active' | 'cancelled' = 'active', industryMentor: { name: string } | null = null) => ({ status, startsOn, endsOn, industryMentor });
const TODAY = '2026-12-06';

describe('placementPhase and placementCounts', () => {
  it('tells running, coming, over and cancelled apart', () => {
    expect(placementPhase(placement('2026-10-05', '2026-12-18'), TODAY)).toBe('berjalan');
    expect(placementPhase(placement('2026-12-06', '2026-12-06'), TODAY)).toBe('berjalan');
    expect(placementPhase(placement('2026-12-07', '2027-02-01'), TODAY)).toBe('akan');
    expect(placementPhase(placement('2026-09-01', '2026-12-05'), TODAY)).toBe('selesai');
    expect(placementPhase(placement('2026-10-05', '2026-12-18', 'cancelled'), TODAY)).toBe('batal');
  });
  it('counts every phase and the total', () => {
    const list = [placement('2026-10-05', '2026-12-18'), placement('2026-10-05', '2026-12-18'), placement('2027-01-01', '2027-02-01'), placement('2026-09-01', '2026-10-01'), placement('2026-10-05', '2026-12-18', 'cancelled')];
    expect(placementCounts(list, TODAY)).toEqual({ berjalan: 2, akan: 1, selesai: 1, batal: 1, semua: 5 });
  });
});

describe('placementTiming', () => {
  it('says what is left, or when it starts, and nothing once over', () => {
    expect(placementTiming(placement('2026-10-05', '2026-12-18'), TODAY)).toBe('Sisa 12 hari');
    expect(placementTiming(placement('2026-10-05', '2026-12-07'), TODAY)).toBe('Sisa 1 hari');
    expect(placementTiming(placement('2026-10-05', '2026-12-06'), TODAY)).toBe('Berakhir hari ini');
    expect(placementTiming(placement('2026-12-07', '2027-01-01'), TODAY)).toBe('Mulai besok');
    expect(placementTiming(placement('2026-12-11', '2027-01-01'), TODAY)).toBe('Mulai 5 hari lagi');
    expect(placementTiming(placement('2026-09-01', '2026-10-01'), TODAY)).toBeNull();
    expect(placementTiming(placement('2026-10-05', '2026-12-18', 'cancelled'), TODAY)).toBeNull();
  });
});

describe('matchesPlacement', () => {
  const p = { student: { name: 'ILHAM SAPUTRA', className: 'XII TKJ 1' }, partner: { name: 'CV Media Netindo' }, schoolMentor: { name: 'Arif Saputra, S.Pd.' }, industryMentor: { name: 'Pak Hendra' } };
  it('matches student, rombel, DUDI and supervisors, ignoring case', () => {
    for (const q of ['ilham', 'tkj 1', 'netindo', 'arif', 'hendra', '  ']) expect(matchesPlacement(p, q)).toBe(true);
    expect(matchesPlacement(p, 'zzz')).toBe(false);
  });
});

describe('missingIndustryMentor', () => {
  it('counts only running or coming placements', () => {
    const list = [placement('2026-10-05', '2026-12-18'), placement('2026-10-05', '2026-12-18', 'active', { name: 'Pak H' }), placement('2027-01-01', '2027-02-01'), placement('2026-09-01', '2026-10-01'), placement('2026-10-05', '2026-12-18', 'cancelled')];
    expect(missingIndustryMentor(list, TODAY)).toEqual({ missing: 2, of: 3 });
  });
});
