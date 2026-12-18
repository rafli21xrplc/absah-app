// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Check, X } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../test/axe';
import { RowActions, type RowAction } from './row-actions';

const make = (n: number, spy: (key: string) => void = vi.fn()): RowAction[] =>
  [
    { key: 'setujui', label: 'Setujui', icon: Check, onSelect: () => spy('setujui') },
    { key: 'tolak', label: 'Tolak', icon: X, variant: 'danger' as const, onSelect: () => spy('tolak') },
    { key: 'lampiran', label: 'Lihat lampiran', onSelect: () => spy('lampiran') },
    { key: 'batalkan', label: 'Batalkan izin', onSelect: () => spy('batalkan') },
  ].slice(0, n);

function row(actions: RowAction[]) {
  return render(
    <main>
      <table>
        <caption>Izin</caption>
        <tbody>
          <tr>
            <td>
              <RowActions name="Gilang Ramadhan" actions={actions} />
            </td>
          </tr>
        </tbody>
      </table>
    </main>,
  );
}

describe('RowActions (K5)', () => {
  it('keeps one or two actions as buttons and shows no menu', () => {
    row(make(2));
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Lainnya/ })).toBeNull();
  });

  it('names every button with the person, so rows can be told apart', () => {
    row(make(1));
    expect(screen.getByRole('button', { name: 'Setujui Gilang Ramadhan' })).toBeTruthy();
  });

  it('shows at most 2 buttons with 3 or 4 actions: the first one and "Lainnya"', () => {
    row(make(4));
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    expect(buttons[0]?.getAttribute('aria-label')).toBe('Setujui Gilang Ramadhan');
    expect(buttons[1]?.getAttribute('aria-label')).toBe('Lainnya untuk Gilang Ramadhan');
  });

  it('opens with the keyboard, moves with the arrows, runs an item and gives the focus back', async () => {
    const spy = vi.fn();
    const user = userEvent.setup();
    const { container } = row(make(4, spy));
    const trigger = screen.getByRole('button', { name: 'Lainnya untuk Gilang Ramadhan' });
    trigger.focus();
    await user.keyboard('{Enter}');
    const menu = await screen.findByRole('menu', { name: 'Lainnya untuk Gilang Ramadhan' });
    const items = within(menu).getAllByRole('menuitem');
    expect(items.map((i) => i.textContent)).toEqual(['Tolak', 'Lihat lampiran', 'Batalkan izin']);
    expect(document.activeElement).toBe(items[0]);
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(items[1]);
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(items[2]);
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(items[0]);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(spy).toHaveBeenCalledWith('lampiran');
    expect(screen.queryByRole('menu')).toBeNull();
    await expectNoAxeViolations(container);
  });

  it('works with a tap (pointer) too, and axe is clean with the menu open', async () => {
    const spy = vi.fn();
    const user = userEvent.setup();
    row(make(3, spy));
    await user.click(screen.getByRole('button', { name: 'Lainnya untuk Gilang Ramadhan' }));
    const menu = await screen.findByRole('menu');
    await expectNoAxeViolations(menu.closest('[role=dialog]') ?? menu);
    await user.click(within(menu).getByRole('menuitem', { name: 'Lihat lampiran' }));
    expect(spy).toHaveBeenCalledWith('lampiran');
  });

  it('does not run a disabled item', async () => {
    const spy = vi.fn();
    const user = userEvent.setup();
    const actions = make(3, spy).map((a) => (a.key === 'lampiran' ? { ...a, disabled: true } : a));
    row(actions);
    await user.click(screen.getByRole('button', { name: 'Lainnya untuk Gilang Ramadhan' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Tolak' }));
    expect(spy).toHaveBeenCalledWith('tolak');
  });

  it('with `buttons` the main answers stay buttons and the menu button comes on top, with a word on it', async () => {
    const spy = vi.fn();
    const user = userEvent.setup();
    render(
      <main>
        <RowActions name="Gilang Ramadhan" actions={make(4, spy)} buttons={2} moreLabel="Lainnya" />
      </main>,
    );
    expect(screen.getByRole('button', { name: 'Setujui Gilang Ramadhan' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tolak Gilang Ramadhan' })).toBeTruthy();
    const more = screen.getByRole('button', { name: 'Lainnya untuk Gilang Ramadhan' });
    // The word is on the button (visible text), and the accessible name starts with it (label-content-name).
    expect(more.textContent).toBe('Lainnya');
    const menu = await (async () => {
      await user.click(more);
      return screen.findByRole('menu');
    })();
    expect(within(menu).getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['Lihat lampiran', 'Batalkan izin']);
  });

  it('with `buttons`, as many actions as buttons make no menu', () => {
    render(
      <main>
        <RowActions name="Gilang Ramadhan" actions={make(2)} buttons={2} moreLabel="Lainnya" />
      </main>,
    );
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });
});
