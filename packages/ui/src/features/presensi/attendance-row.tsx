import { messages } from '../../../messages/id';
import { cx } from '../../cx';
import { Glyph } from '../../components/glyph';
import { initials } from '../../components/initials';
import { StatusPill } from '../../components/status-pill';
import { statusTokens } from '../../status';
import type { Mark } from './reducer';

export interface AttendanceRowProps {
  name: string;
  /** A small line under the name: where the mark came from ("Izin disetujui", "Gerbang"), or the rombel of a mixed group. */
  detail?: string;
  mark: Mark;
  /** A student the teacher cannot change here: a plain row with no chevron and no button. */
  fixed?: boolean;
  onOpen?: () => void;
}

// The status never covers the name (BUG-SESI-01).
// Phone: the status goes under the name only in a row whose longest word does not fit beside it. That follows the real text size.
// Laptop: a card narrower than 26rem (the list item is the container) puts every status under the name.
const BOX = 'flex min-h-16 w-full box-border items-center gap-3 rounded-md border border-garis bg-kapur-raised px-3 py-2 text-left text-body text-tinta max-lg:flex-wrap max-lg:justify-end lg:@max-[26rem]:flex-wrap lg:@max-[26rem]:justify-end';
// The name column: at least its longest word on a phone (that decides the line break). break-words stays on every width: the status
// moves down instead of squeezing the name, so only a word wider than a whole line breaks (without it that row spills out of its card).
const NAME = 'flex min-w-0 flex-1 flex-col break-words max-lg:basis-[min-content] max-lg:max-w-[calc(100%-3.25rem)] lg:@max-[26rem]:basis-[calc(100%-4rem)]';

/**
 * One student. A row is one <button> named "{nama}: {kata}. Ketuk untuk mengubah.", so a screen reader gets the name and the
 * answer in one go. A small line (source, rombel of a mixed group) goes into the name too: "{nama}, {baris kecil}: {kata}. ...".
 * The visible words (name, small line, status word) are separated by spaces and all appear in the name in the same order, so the
 * name contains what is printed on the button (WCAG 2.5.3, axe label-content-name-mismatch, UIX-01 B4). A student the teacher
 * cannot change (an official source filled it) is a plain row and says so in words.
 */
export function AttendanceRow({ name, detail, mark, fixed = false, onOpen }: AttendanceRowProps) {
  const word = statusTokens(mark).kata;
  const inner = (
    <>
      <Glyph text={initials(name)} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-garis bg-kapur text-small font-bold text-tinta" />
      <span className={NAME}>
        <span className="text-body-strong">{name}</span>{' '}
        {detail && <span className="text-small text-tinta-muted">{detail}</span>}
      </span>{' '}
      {fixed ? (
        <StatusPill code={mark} drawLetter />
      ) : (
        // As wide as the widest status ("Belum diisi", drawn invisibly), so the row keeps its height when the answer changes.
        <span className="grid shrink-0 justify-items-end [&>*]:[grid-area:1/1]">
          <StatusPill code={mark} chevron drawLetter />
          <StatusPill code="?" chevron drawLetter drawWord className="invisible" />
        </span>
      )}
    </>
  );
  if (fixed) {
    return <div className={BOX}>{inner}</div>;
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${detail ? `${name}, ${detail}` : name}: ${word}. ${messages.presensi.rowHint}`}
      className={cx(BOX, 'cursor-pointer')}
    >
      {inner}
    </button>
  );
}
