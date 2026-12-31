import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cx } from '../cx';
import { CARD_PADDING, CARD_SURFACE } from './card-shell';

// v4: white card, radius 24, two-layer shadow, no visible border. The transparent border keeps an outline in forced colours.
const card = cva(CARD_SURFACE, {
  variants: {
    // active = "what is happening now" (the lesson in progress), muted = quiet background group.
    tone: { default: '', active: 'border-2 border-papan', muted: 'bg-ubin shadow-none' },
    // md is the shell's padding (UIX-01 W2): 16 px on a phone, 24 px on a laptop.
    padding: { none: '', sm: 'p-3', md: CARD_PADDING, lg: 'p-5 lg:p-6', xl: 'p-6' },
  },
  defaultVariants: { tone: 'default', padding: 'md' },
});

export interface CardProps extends HTMLAttributes<HTMLElement>, VariantProps<typeof card> {
  /** The element: a section or article gives the card a place in the page outline, li goes inside a list. */
  as?: 'div' | 'section' | 'article' | 'li';
}

export function Card({ as: Tag = 'div', tone, padding, className, ...props }: CardProps) {
  return <Tag className={cx(card({ tone, padding }), className)} {...props} />;
}
