import { cx } from '../cx';

/**
 * A decorative letter (initials of a name, the letter of a status) that the screen draws with CSS, not as a text node.
 * WCAG 2.5.3 (axe label-content-name-mismatch, UIX-01 B4) compares the text that is VISIBLE on a button with its name, and
 * aria-hidden text still counts as visible. The letter is already in the name as a word ("Hadir"), so keeping it out of the
 * text keeps the name and the printed words the same.
 */
export function Glyph({ text, className }: { text: string; className?: string }) {
  return <span aria-hidden data-glyph={text} className={cx('after:content-[attr(data-glyph)]', className)} />;
}
