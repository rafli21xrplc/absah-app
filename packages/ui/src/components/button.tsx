'use client';

import { type VariantProps } from 'class-variance-authority';
import { useId, type ButtonHTMLAttributes, type MouseEvent } from 'react';
import { messages } from '../../messages/id';
import { cx } from '../cx';
import { buttonStyles } from './button-styles';
import { Spinner } from './motion/spinner';

export type ButtonVariant = 'primary' | 'stabilo' | 'secondary' | 'soft' | 'outline' | 'ghost' | 'danger';
/** Minimum height in px: 44 web, 48 quiet actions on a phone, 52 the main action on a phone, 64 the kiosk. `quick` is a quick choice in a form (suggested reason, date or score). */
export type ButtonSize = '36' | '40' | '44' | '48' | '52' | '64' | 'quick';

const button = buttonStyles;

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'>, Pick<VariantProps<typeof button>, 'variant'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  /**
   * Why the button cannot be used, in words, shown under it. A grey button alone does not say what to do next
   * (Sistem-UI). With a reason the button stays focusable (aria-disabled) so a screen reader reaches the reason too.
   */
  disabledReason?: string;
  /** Shows a spinner and ignores presses until the work is done. */
  loading?: boolean;
}

/** The ring's colour on a filled button; the outlined and soft ones use papan. */
const SPINNER_TONE: Partial<Record<ButtonVariant, 'on-papan' | 'on-stabilo'>> = { primary: 'on-papan', stabilo: 'on-stabilo' };

/**
 * `stabilo` (yellow) is the ONE main action of a page; `primary` (green, the default) is every other filled button: rows, cards,
 * dialogs, sheets, drawers. Keeping one yellow is the page's job, not the component's.
 */
export function Button({ variant = 'primary', size = '44', type = 'button', disabled = false, disabledReason, loading = false, className, children, onClick, 'aria-describedby': describedBy, ...props }: ButtonProps) {
  const reasonId = useId();
  const blocked = disabled || loading;
  // Disabled looks unavailable (grey). Loading keeps its colour and shows the ring.
  const looksBlocked = disabled;
  // With a reason the button stays focusable (aria-disabled) so the reason can be reached; without one it is a native disabled button.
  const soft = blocked && Boolean(disabledReason);

  const guard = (e: MouseEvent<HTMLButtonElement>) => {
    if (blocked) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  };

  const control = (
    <button
      type={type}
      data-variant={variant}
      className={cx(button({ variant, size, blocked: looksBlocked, busy: loading && !disabled }), className)}
      disabled={blocked && !soft}
      aria-disabled={soft || undefined}
      aria-busy={loading || undefined}
      aria-describedby={soft ? [describedBy, reasonId].filter(Boolean).join(' ') : describedBy}
      onClick={guard}
      {...props}
    >
      {loading && <Spinner tone={disabled ? 'papan' : (SPINNER_TONE[variant] ?? 'papan')} />}
      {children}
      {loading && <span className="sr-only">{messages.button.loading}</span>}
    </button>
  );

  if (!soft) return control;
  return (
    // A button that fills its row must fill the wrapper too, or the reason would shrink it to the width of its words.
    <span className={cx('inline-flex flex-col items-start gap-1', className?.includes('w-full') && 'w-full')}>
      {control}
      <span id={reasonId} className="text-small text-tinta-muted">
        {disabledReason}
      </span>
    </span>
  );
}
