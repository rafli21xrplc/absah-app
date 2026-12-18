import type { Meta, StoryObj } from '@storybook/react-vite';
import { WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { Banner } from '../../components/banner';
import { Button } from '../../components/button';
import { EmptyState } from '../../components/empty-state';
import { ErrorState } from '../../components/error-state';
import { PageColumns } from '../../components/layout';
import { SegmentedControl } from '../../components/segmented-control';
import { LoadingState } from '../../components/loading-state';
import { StackBar } from '../../components/stack-bar';
import { Table, TableBody, TableHead, TableRow, Td, Th } from '../../components/table';
import { CountList, SearchBox } from '../dashboard/dashboard-parts';
import { KpiStrip, KpiStripSkeleton, ListBody, ListHeader, ListMain, ListSection, ListToolbar, SummaryBlock, type KpiItem } from './list-parts';

const meta = { title: 'Daftar/Halaman datar', component: ListMain, parameters: { layout: 'fullscreen', ownsMain: true }, args: { children: null } } satisfies Meta<typeof ListMain>;
export default meta;
type Story = StoryObj<typeof meta>;

const FIGURES: KpiItem[] = [
  { key: 'today', label: 'Sedang izin hari ini', value: 1, unit: 'siswa', parts: [{ value: 0, label: 'sakit' }, { value: 1, label: 'izin' }] },
  { key: 'pending', label: 'Menunggu', value: 7, unit: 'izin', note: 'Perlu jawaban wali kelas' },
  { key: 'upcoming', label: 'Akan datang', value: 0, unit: 'izin', note: 'Sudah disetujui, mulai setelah hari ini' },
  { key: 'closed', label: 'Ditolak atau dibatalkan', value: 4, unit: 'izin', parts: [{ value: 4, label: 'ditolak' }, { value: 0, label: 'dibatalkan' }] },
];

const TABS = [
  { value: 'pending', label: 'Menunggu', count: 7 },
  { value: 'approved', label: 'Disetujui', count: 55 },
  { value: 'all', label: 'Semua', count: 66 },
] as const;

function Page({ children, kpi = <KpiStrip label="Ringkasan izin" items={FIGURES} />, banner }: { children: ReactNode; kpi?: ReactNode; banner?: ReactNode }) {
  return (
    <ListMain>
      {banner}
      <ListHeader title="Izin siswa" meta="Kamis, 10 Desember 2026" actions={<Button>Catat izin baru</Button>} />
      {kpi}
      {children}
    </ListMain>
  );
}

const tabs = <SegmentedControl variant="underline" label="Tampilkan" value="pending" onChange={() => undefined} options={TABS} />;
const toolbar = (
  <ListToolbar actions={<Button variant="secondary">Unduh Excel</Button>}>
    <SearchBox label="Cari nama siswa" placeholder="Cari" value="" onChange={() => undefined} className="w-full sm:w-72" />
    <span className="text-small text-tinta-muted">7 dari 7 izin</span>
  </ListToolbar>
);

const table = (
  <Table flat caption="Tabel izin siswa">
    <TableHead>
      <TableRow>
        <Th>Siswa</Th>
        <Th>Alasan</Th>
        <Th>Status</Th>
      </TableRow>
    </TableHead>
    <TableBody>
      {['DINDA WIBOWO KUSUMA', 'HENDRA LESTARI WIBOWO', 'PUTRI HIDAYAT RAMADHAN'].map((name) => (
        <TableRow key={name}>
          <Th scope="row">{name}</Th>
          <Td>Acara keluarga di luar kota</Td>
          <Td>Menunggu</Td>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export const Berhasil: Story = {
  render: () => (
    <Page>
      <PageColumns
        flat
        from="2xl"
        aside={
          <SummaryBlock title="Izin per rombel" aside="menunggu dan disetujui">
            <CountList label="Izin per rombel" rows={[{ key: 'a', label: 'XI AKL 1', value: 9 }, { key: 'b', label: 'X RPL 1', value: 5 }]} tone="izin" />
          </SummaryBlock>
        }
      >
        <ListSection title="Daftar izin">
          {tabs}
          {toolbar}
          {table}
        </ListSection>
      </PageColumns>
    </Page>
  ),
};

/** Five figures with the bar of their shares (the rekap): the squares are its legend. */
export const DenganBatangKomposisi: Story = {
  render: () => (
    <Page
      kpi={
        <KpiStrip
          label="Ringkasan kehadiran"
          items={[
            { key: 'h', label: 'Kehadiran', value: '95%', note: '950 dari 1.000', swatch: 'hadir' },
            { key: 't', label: 'Terlambat', value: 20, note: 'dari 1.000 hari-siswa', swatch: 'telat' },
            { key: 's', label: 'Sakit', value: 20, note: 'dari 1.000 hari-siswa', swatch: 'sakit' },
            { key: 'i', label: 'Izin', value: 20, note: 'dari 1.000 hari-siswa', swatch: 'izin' },
            { key: 'a', label: 'Alpa', value: 10, note: 'dari 1.000 hari-siswa', swatch: 'alpa' },
          ]}
          bar={
            <StackBar
              label="Komposisi kehadiran"
              parts={[
                { label: 'Tepat waktu', value: 930, tone: 'hadir' },
                { label: 'Terlambat', value: 20, tone: 'telat' },
                { label: 'Sakit', value: 20, tone: 'sakit' },
                { label: 'Izin', value: 20, tone: 'izin' },
                { label: 'Alpa', value: 10, tone: 'alpa' },
              ]}
            />
          }
        />
      }
    >
      {table}
    </Page>
  ),
};

export const Memuat: Story = {
  render: () => (
    <Page kpi={<KpiStripSkeleton count={4} />}>
      <ListBody>
        <LoadingState variant="table" label="Memuat daftar izin" />
      </ListBody>
    </Page>
  ),
};

export const Kosong: Story = {
  render: () => (
    <Page>
      {tabs}
      <EmptyState bare headingLevel="h2" kind="done" title="Tidak ada izin yang menunggu." action={<Button variant="secondary">Lihat semua</Button>} />
    </Page>
  ),
};

export const Galat: Story = {
  render: () => (
    <Page kpi={null}>
      <ListBody>
        <ErrorState title="Daftar izin belum bisa dimuat" onRetry={() => undefined}>
          Data Anda aman. Coba lagi sebentar lagi.
        </ErrorState>
      </ListBody>
    </Page>
  ),
};

export const TanpaSinyal: Story = {
  render: () => (
    <Page banner={<Banner kind="offline" icon={WifiOff}>Yang tampil adalah salinan pukul 08.40.</Banner>}>
      {tabs}
      {table}
    </Page>
  ),
};

export const TanpaIzin: Story = {
  render: () => (
    <Page kpi={null}>
      <EmptyState bare headingLevel="h2" kind="noAccess" title="Halaman ini untuk wali kelas dan pimpinan." />
    </Page>
  ),
};
