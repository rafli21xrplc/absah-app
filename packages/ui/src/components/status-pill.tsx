import { Check, ChevronDown, ChevronRight, Clock, FileText, Plus, X, type LucideIcon } from 'lucide-react';
import { statusTokens, type StatusCode } from '../status';
import { cx } from '../cx';
import { Glyph } from './glyph';

// Complete class names, so Tailwind can see them. Colours come only from the status tokens.
export const STATUS_LOOK: Record<StatusCode, { pill: string; chip: string }> = {
  H: { pill: 'border-hadir-soft bg-hadir-soft text-hadir', chip: 'bg-hadir text-on-papan' },
  T: { pill: 'border-telat-soft bg-telat-soft text-telat', chip: 'bg-telat text-on-papan' },
  I: { pill: 'border-izin-soft bg-izin-soft text-izin', chip: 'bg-izin text-on-papan' },
  S: { pill: 'border-sakit-soft bg-sakit-soft text-sakit', chip: 'bg-sakit text-on-papan' },
  A: { pill: 'border-alpa-soft bg-alpa-soft text-alpa', chip: 'bg-alpa text-on-papan' },
  // Dashed border: the one cue that tells "not filled" from the rest without colour.
  '?': { pill: 'border-[1.5px] border-dashed border-garis-kuat bg-kapur-raised text-tinta-muted', chip: 'bg-garis text-tinta' },
};

/** The icon of each status, so it can be told apart by shape too. "Belum diisi" has none: its dashed border is the cue. */
export const STATUS_ICON: Record<StatusCode, LucideIcon | null> = { H: Check, T: Clock, I: FileText, S: Plus, A: X, '?': null };

export interface StatusPillProps {
  code: StatusCode;
  /** Makes the pill a button (with a chevron) that opens the choice. Give it a full name with ariaLabel. */
  onPress?: () => void;
  /** Full accessible name when the pill is a button, e.g. "Gilang Ramadhan: Hadir. Ketuk untuk mengubah." */
  ariaLabel?: string;
  /** A chevron on the plain (non-button) pill, for a pill that sits inside a row that opens a choice. */
  chevron?: boolean;
  /**
   * Draw the letter with CSS instead of as text. For a pill INSIDE a button whose name already says the word: the letter would
   * otherwise be visible text that the name lacks (WCAG 2.5.3, UIX-01 B4).
   */
  drawLetter?: boolean;
  /** Draw the word with CSS too: for a pill that only reserves room (invisible) and must not add text to the page. */
  drawWord?: boolean;
  className?: string;
}

/**
 * Status reads "icon H · Hadir" in the status colour on its soft fill, in a fixed order (Hadir, Telat, Izin, Sakit, Alpa).
 * Never colour alone. 28 px high as a label, 44 px as a button.
 */
export function StatusPill({ code, onPress, ariaLabel, chevron = false, drawLetter = false, drawWord = false, className }: StatusPillProps) {
  const { huruf, kata } = statusTokens(code);
  const look = STATUS_LOOK[code];
  const Icon = STATUS_ICON[code];
  const base = cx('box-border inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 text-small font-semibold', onPress ? 'min-h-11' : 'min-h-7', look.pill, className);
  const letter = `${huruf} · `;
  const inner = (
    <>
      {Icon && <Icon aria-hidden strokeWidth={1.75} className="size-4 shrink-0" />}
      <span>
        {drawLetter ? (
          <Glyph text={letter} className="whitespace-pre" />
        ) : (
          <span aria-hidden className="whitespace-pre">
            {letter}
          </span>
        )}
        {drawWord ? <Glyph text={kata} /> : kata}
      </span>
      {onPress && <ChevronRight aria-hidden strokeWidth={1.75} className="size-4" />}
      {/* Down: it opens a list of choices below, as on the board. */}
      {!onPress && chevron && <ChevronDown aria-hidden strokeWidth={1.75} className="size-4" />}
    </>
  );
  if (!onPress) return <span className={base}>{inner}</span>;
  return (
    <button type="button" aria-label={ariaLabel} onClick={onPress} className={cx(base, 'cursor-pointer')}>
      {inner}
    </button>
  );
}
