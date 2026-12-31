// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PageColumns } from '../../components/layout';
import { SegmentedControl } from '../../components/segmented-control';
import { Table, TableBody, TableHead, TableRow, Td, Th } from '../../components/table';
import { SessionItem } from '../../components/today';
import { expectNoAxeViolations } from '../../test/axe';
import { KpiStrip, ListHeader, ListMain, ListSection, SummaryBlock } from './list-parts';

const classes = (el: Element | null | undefined) => (el?.getAttribute('class') ?? '').split(/\s+/);

const FIVE = ['Kehadiran', 'Terlambat', 'Sakit', 'Izin', 'Alpa'].map((label, i) => ({ key: label, label, value: i, unit: 'hari', swatch: 'hadir' as const }));

describe('flat list page (UIX-02 L4 to L9)', () => {
  it('has one h1 without a count, a hidden h2 for the list, and no axe violation', async () => {
    const { container } = render(
      <ListMain>
        <ListHeader title="Izin siswa" meta="10 Desember 2026" actions={<button type="button">Catat izin baru</button>} />
        <KpiStrip label="Ringkasan izin" items={[{ key: 'p', label: 'Menunggu', value: 7, unit: 'izin', parts: [{ value: 4, label: 'ditolak' }] }]} />
        <ListSection title="Daftar izin">
          <p>isi</p>
        </ListSection>
      </ListMain>,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Izin siswa');
    expect(classes(screen.getByRole('heading', { level: 2, name: 'Daftar izin' }))).toContain('sr-only');
    expect(container.querySelector('main')?.getAttribute('data-page')).toBe('daftar');
    await expectNoAxeViolations(container);
  });

  it('names the strip and each figure, keeps the words, and has no card', () => {
    const { container } = render(<KpiStrip label="Ringkasan kehadiran" items={FIVE} bar={<span>batang</span>} />);
    expect(screen.getByRole('list', { name: 'Ringkasan kehadiran' }).children).toHaveLength(5);
    expect(screen.getByRole('region', { name: 'Sakit' }).textContent).toContain('2 hari');
    // The square is the legend of the bar: hidden from screen readers.
    expect(container.querySelectorAll('h2 > span[aria-hidden]')).toHaveLength(5);
    expect(container.innerHTML).not.toMatch(/card-surface|shadow|truncate/);
  });

  it('gives the first of an odd number of figures the whole row on a phone, then pairs', () => {
    render(<KpiStrip label="Ringkasan" items={FIVE} />);
    const cells = [...screen.getByRole('list').children];
    expect(classes(cells[0])).toContain('max-lg:col-span-2');
    expect(cells.map((c) => classes(c).includes('max-lg:border-l'))).toEqual([false, false, true, false, true]);
    expect(cells.map((c) => classes(c).includes('max-lg:border-t'))).toEqual([false, true, true, true, true]);
    expect(cells.map((c) => classes(c).includes('lg:border-l'))).toEqual([false, true, true, true, true]);
  });

  it('underline tabs keep the buttons, names, counts and aria-pressed of the segmented control', () => {
    const onChange = vi.fn();
    render(<SegmentedControl variant="underline" label="Tampilkan" value="a" onChange={onChange} options={[{ value: 'a', label: 'Menunggu', count: 7 }, { value: 'b', label: 'Semua', count: 66 }]} />);
    expect(screen.getByRole('group', { name: 'Tampilkan' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Menunggu\s*7/ }).getAttribute('aria-pressed')).toBe('true');
    expect(classes(screen.getByRole('button', { name: /Menunggu/ }))).toContain('bg-papan-soft');
    fireEvent.click(screen.getByRole('button', { name: /Semua/ }));
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('a flat table has no card, rows of 44 px and a head that sticks to the screen', () => {
    const { container } = render(
      <Table flat caption="Siswa">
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
    const box = classes(container.firstElementChild);
    expect(box).not.toContain('card-surface');
    expect(box).toContain('[&_td]:h-11');
    expect(box).toContain('[&_thead_th]:sticky');
    expect(box).toContain('lg:overflow-visible');
    expect(classes(container.querySelector('table'))).toContain('border-separate');
  });

  it('flat columns have no gap, and no side column when there is nothing for it', () => {
    const { container, rerender } = render(
      <PageColumns flat from="2xl" aside={<SummaryBlock title="Per rombel">x</SummaryBlock>}>
        utama
      </PageColumns>,
    );
    expect(classes(container.firstElementChild)).not.toContain('gap-4');
    expect(classes(container.firstElementChild?.lastElementChild)).toContain('2xl:border-l');
    expect(screen.getByRole('region', { name: 'Per rombel' })).toBeTruthy();
    rerender(
      <PageColumns flat aside={null}>
        utama
      </PageColumns>,
    );
    expect(container.firstElementChild?.children).toHaveLength(1);
  });

  it('a flat session row is a line, not a box', async () => {
    const { container } = render(
      <ul>
        <SessionItem flat variant="next" title="X-1" href="/sesi/1" />
      </ul>,
    );
    expect(classes(container.querySelector('li'))).toContain('border-b');
    expect(classes(container.querySelector('a'))).not.toContain('rounded-md');
    await expectNoAxeViolations(container);
  });
});
