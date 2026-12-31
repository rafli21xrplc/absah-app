import type { AttendanceStatus } from '@absah/contracts';
import { cx } from '@absah/ui';
import { STATUS_LABELS } from '@/lib/attendance';

const LOOK: Record<AttendanceStatus, { soft: string; solid: string }> = {
  H: { soft: 'bg-hadir-soft text-hadir', solid: 'bg-hadir' },
  T: { soft: 'bg-telat-soft text-telat', solid: 'bg-telat' },
  I: { soft: 'bg-izin-soft text-izin', solid: 'bg-izin' },
  S: { soft: 'bg-sakit-soft text-sakit', solid: 'bg-sakit' },
  A: { soft: 'bg-alpa-soft text-alpa', solid: 'bg-alpa' },
};

const letter = 'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-small font-semibold';

/**
 * An attendance status in a grid or a list: its letter and colour, never colour alone. Hadir is only its letter unless
 * `spelled`, so the exceptions, which always carry their word, stand out. `emptyText` names "no status" (default "Belum diisi").
 */
export function Mark({ status, spelled = false, emptyText = 'Belum diisi' }: { status: AttendanceStatus | null; spelled?: boolean; emptyText?: string }) {
  if (!status) {
    return (
      <span className="inline-flex items-center gap-1" title={emptyText}>
        <span aria-hidden className={cx(letter, 'box-border border-[1.5px] border-dashed border-garis-kuat text-tinta-muted')}>
          ?
        </span>
        <span className={spelled ? 'whitespace-nowrap text-mini text-tinta-muted' : 'sr-only'}>{emptyText}</span>
      </span>
    );
  }
  if (status === 'H' && !spelled) {
    return (
      <span className="inline-flex" title={STATUS_LABELS.H}>
        <span aria-hidden className={cx(letter, LOOK.H.soft)}>
          H
        </span>
        <span className="sr-only">{STATUS_LABELS.H}</span>
      </span>
    );
  }
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full py-0.5 pl-0.5 pr-2 text-small font-semibold', LOOK[status].soft)}>
      <span aria-hidden className={cx(letter, 'text-on-papan', LOOK[status].solid)}>
        {status}
      </span>
      {STATUS_LABELS[status]}
    </span>
  );
}
