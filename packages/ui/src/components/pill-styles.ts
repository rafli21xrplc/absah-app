import { cx } from '../cx';

const ON = { papan: 'border-papan bg-papan-soft text-papan', alpa: 'border-alpa bg-alpa-soft text-alpa' };

/** A pill that is on or off: a tick box in its label, or a button with aria-pressed. The caller adds only its layout. */
export function pillStyles(on: boolean, tone: keyof typeof ON = 'papan'): string {
  return cx('min-h-11 cursor-pointer rounded-full border text-small font-semibold lg:min-h-9', on ? ON[tone] : 'border-garis text-tinta-muted');
}
