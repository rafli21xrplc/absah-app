// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe';
import { WeekGrid, type WeekGridRow } from './week-grid';

const DAYS = ['Senin', 'Selasa', 'Jumat'];
const ROWS: WeekGridRow[] = [
  {
    number: 1,
    cells: [
      { time: '07.00–07.45', subject: 'Matematika', teacher: 'Bu Sari D.', label: 'Senin jam 1: Matematika' },
      { time: '07.00–07.45', label: 'Selasa jam 1: kosong' },
      { time: '07.00–07.45', label: 'Jumat jam 1: kosong' },
    ],
  },
  { number: 8, cells: [{ time: '13.15–14.00', label: 'Senin jam 8: kosong', selected: true }, { time: '13.15–14.00', label: 'Selasa jam 8: kosong' }, null] },
];

describe('WeekGrid', () => {
  it('is a table named for the week; every cell is a button that says what is in it', async () => {
    const { container } = render(<WeekGrid label="Jadwal mingguan" days={DAYS} rows={ROWS} onPick={() => undefined} />);
    expect(screen.getByRole('table', { name: 'Jadwal mingguan' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Senin jam 1: Matematika,/ }).textContent).toContain('Bu Sari D.');
    // An empty slot says "kosong" in its name, not only in a dashed border.
    expect(screen.getByRole('button', { name: /^Selasa jam 1: kosong,/ })).toBeTruthy();
    // Friday has no jam 8: no button, not a dead one.
    expect(screen.getAllByRole('button')).toHaveLength(5);
    await expectNoAxeViolations(container);
  });

  it('marks the chosen cell and reports day and jam on a tap', async () => {
    const onPick = vi.fn();
    render(<WeekGrid label="Jadwal mingguan" days={DAYS} rows={ROWS} onPick={onPick} />);
    expect(screen.getByRole('button', { name: /^Senin jam 8: kosong,/ }).getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: /^Selasa jam 8: kosong,/ }));
    expect(onPick).toHaveBeenCalledWith(1, 8);
  });

  it('writes a shared time once beside the jam, keeps it in every name, and shows the break', () => {
    const rows: WeekGridRow[] = [
      { number: 3, time: '09.30–10.15', breakBefore: 'Istirahat 09.15–09.30', cells: [{ time: '09.30–10.15', label: 'Senin jam 3: kosong' }, { time: '09.45–10.30', label: 'Selasa jam 3: kosong' }] },
    ];
    render(<WeekGrid label="Jadwal mingguan" days={['Senin', 'Selasa']} rows={rows} todayIndex={1} onPick={() => undefined} />);
    expect(screen.getByText('Istirahat 09.15–09.30')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /Selasa\s*Hari ini/ })).toBeTruthy();
    expect(screen.getByText('09.45–10.30').className).not.toContain('sr-only');
    expect(screen.getByRole('button', { name: /^Senin jam 3: kosong,\s*09\.30–10\.15/ })).toBeTruthy();
  });

  it('lets read-only roles see the lessons but not open them', () => {
    render(<WeekGrid label="Jadwal mingguan" days={DAYS} rows={ROWS} disabled onPick={() => undefined} />);
    expect(screen.getAllByRole<HTMLButtonElement>('button').every((b) => b.disabled)).toBe(true);
  });
});
