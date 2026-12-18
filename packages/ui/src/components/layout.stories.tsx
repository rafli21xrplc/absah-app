import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from './card';
import { PageColumns, PageSection } from './layout';
import { PageMain } from './frames';

// PageMain is the page's own <main>, so the story brings it (ownsMain) and the page's h1 instead of sitting inside the decorator's <main>.
const meta = { title: 'Primitif/Jarak halaman', parameters: { layout: 'fullscreen', ownsMain: true } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const block = (text: string) => (
  <Card>
    <p className="m-0 text-body-strong">{text}</p>
  </Card>
);

/** UIX-01: 24 px between blocks from 1024 px (16 px on a phone), 32 px between titled parts, a 288 px side column 24 px away. */
export const Skala: Story = {
  render: () => (
    <PageMain width="full">
      <h1 className="sr-only">Jarak halaman</h1>
      {block('Blok satu')}
      {block('Blok dua, 24 px di bawah blok satu')}
      <PageSection title="Bagian berjudul" aside="32 px dari blok di atasnya">
        <PageColumns aside={block('Kolom samping 288 px')}>{block('Kolom utama')}</PageColumns>
      </PageSection>
    </PageMain>
  ),
};
