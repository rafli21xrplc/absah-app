// One shell for every white card (UIX-01 S1, W2): radius `kartu` (24), padding 24 on a laptop and 16 on a phone, no visible border (the
// transparent one keeps an outline in forced colours), the shadow-kartu of .card-surface. Card, StatCard, SummaryCard, DataCard,
// BoardSection and StatGroupCard all take their classes from here, so a page never writes a radius or a padding on a card.

/** Surface only (radius, fill, line, shadow): for a box that sets its own padding, like a table that scrolls to the edge. */
export const CARD_SURFACE = 'card-surface box-border min-w-0 rounded-kartu border border-transparent bg-kapur-raised text-tinta';

/** The padding of a card: 16 px on a phone, 24 px from 1024 px. */
export const CARD_PADDING = 'p-4 lg:p-6';

/** The inset of a table that is its own card (from 1024 px), so a hovered row does not run into the round corners. */
export const TABLE_INSET = 'lg:px-2 lg:pb-2';

/** The whole shell. */
export const CARD_SHELL = `${CARD_SURFACE} ${CARD_PADDING}`;

/** Reading width of long text (W4): at most 70 characters, so a sentence never stretches across a wide screen. */
export const PROSE_WIDTH = 'max-w-[70ch]';
