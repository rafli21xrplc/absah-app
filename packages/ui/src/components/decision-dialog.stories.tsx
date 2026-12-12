import type { Meta, StoryObj } from '@storybook/react-vite';
import { DecisionDialog } from './decision-dialog';

const meta = {
  title: 'Primitif/DecisionDialog',
  component: DecisionDialog,
  args: { open: true, onOpenChange: () => undefined, onConfirm: () => undefined, title: 'Tolak izin Gilang Ramadhan?', description: 'Orang tua diberi tahu bahwa izin ini ditolak.', confirmLabel: 'Ya, tolak' },
} satisfies Meta<typeof DecisionDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Tolak: a confirm and an OPTIONAL note (never required, so it adds no step). */
export const DenganCatatan: Story = { args: { note: { label: 'Catatan', hint: 'Boleh dikosongkan. Ikut tampil di daftar izin.', maxLength: 300 }, cancelLabel: 'Tidak jadi' } };
/** Batalkan: only the question; the API takes no reason for a cancel. */
export const TanpaCatatan: Story = { args: { title: 'Batalkan izin Gilang Ramadhan?', description: 'Izin tidak berlaku lagi.', confirmLabel: 'Ya, batalkan izin', cancelLabel: 'Tidak jadi' } };
export const Memproses: Story = { args: { busy: true } };
export const Galat: Story = { args: { error: 'Tidak tersimpan. Periksa sambungan, lalu coba lagi.' } };
