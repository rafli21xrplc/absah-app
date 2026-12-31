import { CircleAlert, Info, TriangleAlert, WifiOff, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { messages } from '../../messages/id';
import { cx } from '../cx';
import { PROSE_WIDTH } from './card-shell';

export type BannerKind = 'info' | 'warning' | 'offline' | 'error';

// v4: a soft fill, no visible line (the transparent one keeps an outline in forced colours). The body is tinta and the title
// keeps the status colour. Icon, bold title and colour always travel together.
const KIND: Record<BannerKind, { box: string; title: string; icon: typeof Info; role: 'status' | 'alert' }> = {
  info: { box: 'bg-papan-soft', title: 'text-papan', icon: Info, role: 'status' },
  warning: { box: 'bg-telat-soft', title: 'text-telat', icon: TriangleAlert, role: 'status' },
  offline: { box: 'bg-telat-soft', title: 'text-telat', icon: WifiOff, role: 'status' },
  error: { box: 'bg-alpa-soft', title: 'text-alpa', icon: CircleAlert, role: 'alert' },
};

export interface BannerProps {
  kind?: BannerKind;
  /** Bold lead-in. Defaults to the kind's own word ("Info", "Tanpa sinyal", ...). */
  title?: string;
  /** One sentence: what happened and what is safe. Never an error code. */
  children: ReactNode;
  /** A more exact icon than the kind's own, e.g. a padlock for a locked account. Colour and bold title still carry the kind. */
  icon?: LucideIcon;
  /** Optional button or link on the right, e.g. "Coba lagi". */
  action?: ReactNode;
  className?: string;
}

export function Banner({ kind = 'info', title, children, icon, action, className }: BannerProps) {
  const k = KIND[kind];
  const Icon = icon ?? k.icon;
  return (
    <div role={k.role} className={cx('motion-banner-in flex items-start gap-3 rounded-ubin border border-transparent px-4 py-3 text-body text-tinta', k.box, className)}>
      <Icon aria-hidden strokeWidth={1.75} className={cx('mt-px size-5 shrink-0', k.title)} />
      <p className={cx('m-0 min-w-0 flex-1', PROSE_WIDTH)}>
        <b className={cx('font-semibold', k.title)}>{title ?? messages.banner[kind]}.</b> {children}
      </p>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
