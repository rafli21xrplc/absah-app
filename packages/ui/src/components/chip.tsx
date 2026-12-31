import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '../cx';
import { statusTokens, type StatusCode } from '../status';
import { STATUS_ICON } from './status-pill';

export type ChipTone = 'neutral' | 'papan' | 'stabilo' | 'hadir' | 'telat' | 'izin' | 'sakit' | 'alpa';

const TONE: Record<ChipTone, string> = {
  neutral: 'border-hairline bg-ubin text-tinta',
  papan: 'border-transparent bg-papan-soft text-papan',
  stabilo: 'border-transparent bg-stabilo-soft text-on-stabilo-soft',
  hadir: 'border-transparent bg-hadir-soft text-hadir',
  telat: 'border-transparent bg-telat-soft text-telat',
  izin: 'border-transparent bg-izin-soft text-izin',
  sakit: 'border-transparent bg-sakit-soft text-sakit',
  alpa: 'border-transparent bg-alpa-soft text-alpa',
};

const CODE_TONE: Record<Exclude<StatusCode, '?'>, ChipTone> = { H: 'hadir', T: 'telat', I: 'izin', S: 'sakit', A: 'alpa' };

export interface ChipProps {
  children: ReactNode;
  tone?: ChipTone;
  icon?: LucideIcon;
  /** Rounded rectangle (rombel code) instead of a pill. */
  square?: boolean;
  /** 24 px high instead of 28, for a dense place. */
  small?: boolean;
  className?: string;
  title?: string;
}

/** A short label: rombel, source, count. The text is always there; colour only supports it. */
export function Chip({ children, tone = 'neutral', icon: Icon, square = false, small = false, className, title }: ChipProps) {
  return (
    <span
      title={title}
      className={cx(
        'box-border inline-flex max-w-full shrink-0 items-center gap-1 whitespace-nowrap border font-semibold',
        small ? 'h-6 px-2 text-mini' : 'h-7 px-2 text-small',
        square ? 'rounded-sm' : 'rounded-full',
        TONE[tone],
        className,
      )}
    >
      {Icon && <Icon aria-hidden strokeWidth={1.75} className="size-4 shrink-0" />}
      <span className="truncate">{children}</span>
    </span>
  );
}

export interface StatusChipProps {
  code: StatusCode;
  /** Replaces the word, e.g. "Telat 14 m". It must still start with the status word. */
  label?: string;
  className?: string;
}

/** A status without a press: "icon H · Hadir" on the status' soft colour. "Belum diisi" is a dashed outline, so it differs without colour. */
export function StatusChip({ code, label, className }: StatusChipProps) {
  const text = label ?? statusTokens(code).kata;
  const base = 'box-border inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full px-2 text-small font-semibold';
  if (code === '?') {
    return <span className={cx(base, 'border-[1.5px] border-dashed border-garis-kuat bg-kapur-raised text-tinta-muted', className)}>{text}</span>;
  }
  const Icon = STATUS_ICON[code];
  return (
    <span className={cx(base, TONE[CODE_TONE[code]], 'border', className)}>
      {Icon && <Icon aria-hidden strokeWidth={1.75} className="size-4 shrink-0" />}
      <span>
        <span aria-hidden className="whitespace-pre">{`${code} · `}</span>
        {text}
      </span>
    </span>
  );
}
