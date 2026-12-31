'use client';

import { ChevronDown, Ellipsis, type LucideIcon } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { messages } from '../../messages/id';
import { cx } from '../cx';
import { Button, type ButtonVariant } from './button';
import { MENU_PADDING } from './overlay';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

const t = messages.rowActions;

export interface RowAction {
  key: string;
  /** A verb: "Setujui", "Lihat lampiran". */
  label: string;
  onSelect: () => void;
  icon?: LucideIcon;
  /** Style of the button when it is one of the visible ones (the menu lists them all alike, a danger one in red). */
  variant?: ButtonVariant;
  /** Working on it: the button shows its spinner and the menu item ignores presses. */
  loading?: boolean;
  disabled?: boolean;
  /** Shown in the menu under the label ("Tidak bisa: sudah diputuskan"); optional. */
  hint?: string;
}

export interface RowActionsProps {
  /** In order of importance: the first ones stay visible. */
  actions: RowAction[];
  /** Who the row is about ("Gilang Ramadhan"). Goes into the names of the buttons so a screen reader can tell rows apart. */
  name: string;
  /** At most this many buttons are visible, the menu trigger included (UIX-01 K5: 2). */
  maxVisible?: number;
  /**
   * Show exactly this many action buttons; the rest go under the menu, whose button comes on top of them (it is not counted). For a
   * row whose two main answers (Setujui, Tolak) must both be one tap away. Without it `maxVisible` decides.
   */
  buttons?: number;
  /** A word on the menu button ("Lainnya") instead of an icon alone: an unlabelled icon hides what is in the menu. */
  moreLabel?: string;
  className?: string;
  /** Extra content after the buttons (a link that is not an action). */
  children?: ReactNode;
}

const ITEM =
  'box-border flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-3 py-2 text-left text-isi hover:bg-papan-soft focus-visible:bg-papan-soft disabled:cursor-not-allowed disabled:text-tinta-muted lg:min-h-10';

/**
 * Row actions (UIX-01 K5): at most `maxVisible` buttons in a row, the rest behind an icon button "Lainnya". With more actions than
 * fit, the first ones stay visible and the menu holds the others. The menu opens with the keyboard and by touch, the arrow keys move
 * between items, Escape closes it and the focus goes back to the trigger. Buttons are 36 px on a laptop and 44 px on a phone.
 */
export function RowActions({ actions, name, maxVisible = 2, buttons, moreLabel, className, children }: RowActionsProps) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const keep = buttons ?? Math.max(0, maxVisible - 1);
  const overflow = actions.length > (buttons ?? maxVisible);
  const visible = overflow ? actions.slice(0, keep) : actions;
  const hidden = overflow ? actions.slice(keep) : [];

  function move(e: KeyboardEvent<HTMLUListElement>) {
    const items = [...(list.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    if (items.length === 0) return;
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const target = { ArrowDown: items[(at + 1) % items.length], ArrowUp: items[(at - 1 + items.length) % items.length], Home: items[0], End: items[items.length - 1] }[e.key];
    if (!target) return;
    e.preventDefault();
    target.focus();
  }

  function choose(a: RowAction) {
    if (a.disabled || a.loading) return;
    setOpen(false);
    a.onSelect();
  }

  return (
    <div className={cx('flex items-center justify-end gap-2', className)}>
      {visible.map((a) => (
        <Button key={a.key} size="40" variant={a.variant ?? 'outline'} disabled={a.disabled ?? false} loading={a.loading ?? false} aria-label={`${a.label} ${name}`} onClick={a.onSelect} className="max-lg:min-h-11">
          {a.icon && <a.icon aria-hidden strokeWidth={1.75} className="size-4" />}
          {a.label}
        </Button>
      ))}
      {hidden.length > 0 && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              size="40"
              variant="outline"
              aria-label={t.moreFor.replace('{name}', name)}
              aria-haspopup="menu"
              className={cx('max-lg:min-h-11', moreLabel ? 'gap-1' : 'px-0 max-lg:min-w-11 lg:min-w-9')}
            >
              {moreLabel ? (
                <>
                  {moreLabel}
                  <ChevronDown aria-hidden strokeWidth={2} className="size-4" />
                </>
              ) : (
                <Ellipsis aria-hidden strokeWidth={2} className="size-4" />
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" aria-label={t.menu} className={cx('w-auto min-w-48 max-w-72', MENU_PADDING)}>
            <ul ref={list} role="menu" aria-label={t.moreFor.replace('{name}', name)} onKeyDown={move} className="m-0 flex list-none flex-col gap-0 p-0">
              {hidden.map((a) => (
                <li key={a.key} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={a.disabled ?? false}
                    aria-busy={a.loading || undefined}
                    onClick={() => choose(a)}
                    className={cx(ITEM, a.variant === 'danger' ? 'text-alpa' : 'text-tinta')}
                  >
                    {a.icon && <a.icon aria-hidden strokeWidth={1.75} className="size-4 shrink-0" />}
                    <span className="flex min-w-0 flex-col">
                      <span className="font-semibold">{a.label}</span>
                      {a.hint && <span className="text-small text-tinta-muted">{a.hint}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      )}
      {children}
    </div>
  );
}
