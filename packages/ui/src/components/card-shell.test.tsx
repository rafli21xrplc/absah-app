// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { CircleCheck } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { StatCard, DataCard } from '../features/dashboard/dashboard-parts';
import { BoardSection } from '../features/papan/board';
import { StatGroupCard, SummaryCard } from '../features/papan/v3';
import { expectNoAxeViolations } from '../test/axe';
import { Card } from './card';
import { CARD_PADDING, CARD_SHELL, CARD_SURFACE } from './card-shell';
import { PageColumns, PageSection } from './layout';
import { PageMain } from './frames';
import { Table, TableBody, TableHead, TableRow, Td, Th } from './table';

const classes = (el: Element | null) => (el?.className ?? '').split(/\s+/);

// UIX-01 S1/W2: one shell for every white card. The page never writes a radius or a padding on a card.
describe('card shell (S1, W2)', () => {
  it('is radius 20, padding 16 on a phone and 20 on a laptop, a transparent border', () => {
    expect(CARD_SURFACE).toContain('rounded-kartu');
    expect(CARD_SURFACE).toContain('border-transparent');
    expect(CARD_PADDING).toBe('p-4 lg:p-5');
    expect(CARD_SHELL).toBe(`${CARD_SURFACE} ${CARD_PADDING}`);
  });

  it('is shared by StatCard, SummaryCard, DataCard, BoardSection, StatGroupCard and Card', () => {
    const cards = [
      <StatCard key="stat" title="Hadir" tone="hadir" value="98" />,
      <SummaryCard key="summary" title="Sudah diisi" icon={CircleCheck} value="130" unit="dari 308 sesi" note="42%" />,
      <DataCard key="data" title="Daftar">
        isi
      </DataCard>,
      <BoardSection key="board" title="Belum diisi" state="ready">
        isi
      </BoardSection>,
      <StatGroupCard key="group" title="Ringkasan" icon={CircleCheck} stats={[{ label: 'Hadir', value: 1 }]} />,
      <Card key="card">biasa</Card>,
    ];
    for (const card of cards) {
      const { container, unmount } = render(card);
      const own = classes(container.firstElementChild);
      for (const cls of CARD_SHELL.split(' ')) expect(own, `${String(card.key)} lacks ${cls}`).toContain(cls);
      // No card brings its own radius, padding or border colour on top of the shell.
      expect(own.filter((c) => !CARD_SHELL.split(' ').includes(c)).filter((c) => /^(rounded-(?!kartu)|border-garis|p-[0-9]$)/.test(c)), String(card.key)).toEqual([]);
      unmount();
    }
  });

  it('gives a table card the same surface', () => {
    const { container } = render(
      <Table caption="Siswa">
        <TableHead>
          <TableRow>
            <Th>Nama</Th>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <Td>Gilang</Td>
          </TableRow>
        </TableBody>
      </Table>,
    );
    for (const cls of CARD_SURFACE.split(' ')) expect(classes(container.firstElementChild)).toContain(cls);
  });
});

// UIX-01 W1/W6: 16 px between blocks on a phone and 24 px from 1024 px, 32 px between titled parts, 288 px side column 24 px away.
describe('page spacing (W1, W6)', () => {
  it.each(['md', 'lg', 'xl', 'full'] as const)('PageMain %s keeps 16 px between blocks and 24 px from 1024 px', (width) => {
    const { container } = render(<PageMain width={width}>x</PageMain>);
    const main = classes(container.querySelector('main'));
    expect(main).toContain('gap-4');
    expect(main).toContain('lg:gap-6');
  });

  it('a titled part is 8 px further than a block (32 px in all)', async () => {
    const { container } = render(
      <main>
        <PageSection title="Pintasan" aside="3">
          <p>isi</p>
        </PageSection>
      </main>,
    );
    expect(classes(container.querySelector('section'))).toContain('mt-2');
    expect(container.querySelector('h2')?.textContent).toBe('Pintasan');
    await expectNoAxeViolations(container);
  });

  it('the side column is 18rem from 1280 px with 24 px between the columns', () => {
    const { container } = render(<PageColumns aside={<p>samping</p>}>utama</PageColumns>);
    const grid = classes(container.firstElementChild);
    expect(grid).toContain('xl:grid-cols-[minmax(0,1fr)_18rem]');
    expect(grid).toContain('lg:gap-6');
  });
});
