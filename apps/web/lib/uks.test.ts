import { UKS_OUTCOMES } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { matchesVisit, OUTCOME_HINTS, OUTCOME_LABELS, OUTCOME_VIEWS, OUTCOMES, outcomeCounts, visitsPerStudent } from './uks';

const visit = (id: string, name: string, outcome: (typeof OUTCOMES)[number], complaint = 'Pusing', action: string | null = null) => ({
  outcome,
  complaint,
  action,
  student: { enrollmentId: id, name, className: 'VII A' },
});

describe('UKS labels', () => {
  it('covers every outcome the API knows, in its order', () => {
    expect(OUTCOMES).toEqual([...UKS_OUTCOMES]);
    expect(OUTCOME_LABELS.dipulangkan).toBe('Dipulangkan');
    expect(Object.keys(OUTCOME_HINTS)).toEqual([...UKS_OUTCOMES]);
    expect(OUTCOME_VIEWS).toEqual(['semua', ...UKS_OUTCOMES]);
  });
});

describe('outcomeCounts and visitsPerStudent', () => {
  const day = [visit('a', 'Adi', 'kembali_kelas'), visit('b', 'Budi', 'dipulangkan'), visit('a', 'Adi', 'istirahat')];
  it('counts each outcome and the total', () => {
    expect(outcomeCounts(day)).toEqual({ semua: 3, kembali_kelas: 1, istirahat: 1, dipulangkan: 1 });
    expect(outcomeCounts([])).toEqual({ semua: 0, kembali_kelas: 0, istirahat: 0, dipulangkan: 0 });
  });
  it('counts visits per student', () => {
    const seen = visitsPerStudent(day);
    expect(seen.get('a')).toBe(2);
    expect(seen.get('b')).toBe(1);
  });
});

describe('matchesVisit', () => {
  const v = visit('a', 'Aditya Pratama', 'istirahat', 'Demam 38,5', 'Kompres');
  it('finds by name, rombel, complaint and action, every word', () => {
    expect(matchesVisit(v, '')).toBe(true);
    expect(matchesVisit(v, 'adit')).toBe(true);
    expect(matchesVisit(v, 'vii demam')).toBe(true);
    expect(matchesVisit(v, 'kompres')).toBe(true);
    expect(matchesVisit(v, 'budi')).toBe(false);
  });
});
