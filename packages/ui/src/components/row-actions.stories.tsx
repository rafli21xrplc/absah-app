import type { Meta, StoryObj } from '@storybook/react-vite';
import { Check, X } from 'lucide-react';
import { RowActions } from './row-actions';
import { Cell, Matrix } from './story-helpers';

const meta = { title: 'Primitif/RowActions', component: RowActions } satisfies Meta<typeof RowActions>;
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;

/** Up to 2 actions stay buttons; more go behind "Lainnya" (UIX-01 K5). */
export const Playground: Story = {
  args: {
    name: 'Gilang Ramadhan',
    actions: [
      { key: 'setujui', label: 'Setujui', icon: Check, onSelect: noop },
      { key: 'tolak', label: 'Tolak', icon: X, variant: 'danger', onSelect: noop },
      { key: 'lampiran', label: 'Lihat lampiran', onSelect: noop },
      { key: 'batalkan', label: 'Batalkan izin', onSelect: noop },
    ],
  },
};

export const Counts: Story = {
  args: { name: 'Gilang', actions: [] },
  render: () => (
    <Matrix cols={3}>
      <Cell title="1 aksi">
        <RowActions name="Gilang" actions={[{ key: 'a', label: 'Setujui', onSelect: noop }]} />
      </Cell>
      <Cell title="2 aksi">
        <RowActions name="Gilang" actions={[{ key: 'a', label: 'Setujui', onSelect: noop }, { key: 'b', label: 'Tolak', onSelect: noop }]} />
      </Cell>
      <Cell title="3 aksi: 1 + Lainnya">
        <RowActions name="Gilang" actions={[{ key: 'a', label: 'Setujui', onSelect: noop }, { key: 'b', label: 'Tolak', onSelect: noop }, { key: 'c', label: 'Lihat lampiran', onSelect: noop }]} />
      </Cell>
    </Matrix>
  ),
};

/** UIX-01 K2: Setujui and Tolak both stay buttons; the rest sits under a labelled "Lainnya" (a word, not an icon alone). */
export const DuaJawabanTerlihat: Story = {
  args: {
    name: 'Gilang Ramadhan',
    buttons: 2,
    moreLabel: 'Lainnya',
    actions: [
      { key: 'setujui', label: 'Setujui', icon: Check, onSelect: noop },
      { key: 'tolak', label: 'Tolak', icon: X, variant: 'outline', onSelect: noop },
      { key: 'lampiran', label: 'Lihat lampiran', onSelect: noop },
      { key: 'batalkan', label: 'Batalkan izin', variant: 'danger', onSelect: noop },
    ],
  },
};
