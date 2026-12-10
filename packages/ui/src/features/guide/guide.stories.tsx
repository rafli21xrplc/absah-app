import type { Meta, StoryObj } from '@storybook/react-vite';
import { GuideView } from './guide-view';

const meta = { title: 'Panduan/Halaman', component: GuideView } satisfies Meta<typeof GuideView>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Isi: Story = {
  args: {
    sections: [
      {
        key: 'harian',
        title: 'Setiap hari',
        topics: [
          {
            key: 'presensi',
            title: 'Mengisi presensi kelas',
            summary: 'Catat siapa yang hadir pada jam pelajaran Anda.',
            where: 'Menu Presensi kelas',
            href: '#',
            steps: ['Buka sesi yang sedang berlangsung.', 'Ketuk Semua hadir, lalu ubah yang tidak hadir.', 'Ketuk Periksa dan kirim.'],
            tips: ['Tanpa sinyal pun bisa: presensi disimpan di HP dan terkirim sendiri.'],
          },
        ],
      },
    ],
    glossary: [['Rombel', 'Rombongan belajar: satu kelompok kelas, misalnya VII A.']],
  },
};
