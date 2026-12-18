// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe';
import { GuideView, searchGuide, type GuideSection } from './guide-view';

const sections: GuideSection[] = [
  {
    key: 'harian',
    title: 'Setiap hari',
    topics: [
      { key: 'presensi', title: 'Mengisi presensi', summary: 'Hadir dan tidak hadir.', steps: ['Ketuk Semua hadir.'], href: '/hari-ini' },
      { key: 'izin', title: 'Mencatat izin', summary: 'Surat sakit.', steps: ['Pilih siswa.'], tips: ['Lampiran boleh foto.'] },
    ],
  },
];

describe('GuideView', () => {
  it('searches every word in titles, steps and tips', () => {
    expect(searchGuide(sections, 'lampiran foto')[0]?.topics.map((t) => t.key)).toEqual(['izin']);
    expect(searchGuide(sections, 'SEMUA hadir')[0]?.topics.map((t) => t.key)).toEqual(['presensi']);
    expect(searchGuide(sections, 'tagihan')).toEqual([]);
  });

  it('says so when nothing matches, and hides the glossary while searching', async () => {
    render(<GuideView sections={sections} glossary={[['Rombel', 'Satu kelompok kelas.']]} />);
    expect(screen.getByText('Rombel')).toBeTruthy();
    await userEvent.type(screen.getByLabelText('Cari di panduan'), 'tagihan');
    expect(screen.getByText('Belum ada panduan yang cocok')).toBeTruthy();
    expect(screen.queryByText('Rombel')).toBeNull();
  });

  it('passes axe', async () => {
    const { container } = render(<GuideView sections={sections} />);
    await expectNoAxeViolations(container);
  });
});
