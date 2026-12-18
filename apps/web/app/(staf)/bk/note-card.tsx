import type { CounselingNote } from '@absah/contracts';
import { Avatar, Button, Card, Chip } from '@absah/ui';
import { isOverdue, overdueDays } from '@/lib/counseling';
import { ago, momentIn } from '@/lib/corrections';
import { shortDate } from '@/lib/journal';
import { FOLLOW_UP_LABELS } from '@/lib/ksw';
import { dayLabel } from '@/lib/teacher';

/** One counselling note: who, when, the note itself, and where its follow-up stands. */
export function NoteCard({ note: n, today, timezone, now, canComplete, completing, onComplete }: { note: CounselingNote; today: string; timezone: string; now: number; canComplete: boolean; completing: boolean; onComplete: () => void }) {
  const late = overdueDays(n, today);
  return (
    <Card as="li" aria-label={`${n.student.name} ${n.date}`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={n.student.name} seed={n.student.enrollmentId} size={36} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-semibold">{n.student.name}</span>
          <span className="flex flex-wrap items-center gap-2 text-small text-tinta-muted">
            <Chip square tone="papan">
              {n.student.className}
            </Chip>
            Sesi {shortDate(n.date)}
            {n.recordedBy ? ` · ${n.recordedBy.name}` : ''}
          </span>
        </div>
      </div>
      <p className="m-0 whitespace-pre-wrap text-isi">{n.note}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex flex-wrap items-center gap-2 text-small text-tinta-muted">
          <Chip tone={n.followUp === 'planned' ? (isOverdue(n, today) ? 'alpa' : 'telat') : n.followUp === 'done' ? 'hadir' : 'neutral'}>{FOLLOW_UP_LABELS[n.followUp]}</Chip>
          {n.followUp === 'planned' && n.followUpOn && (isOverdue(n, today) ? `Lewat ${late} hari (rencana ${dayLabel(n.followUpOn)})` : `Rencana ${dayLabel(n.followUpOn)}`)}
          {n.followUp === 'done' && n.followedUpAt && `Selesai ${momentIn(n.followedUpAt, timezone)} (${ago(n.followedUpAt, now)})`}
        </span>
        {canComplete && n.followUp === 'planned' && (
          <Button variant="secondary" loading={completing} onClick={onComplete}>
            Tandai tindak lanjut selesai
          </Button>
        )}
      </div>
    </Card>
  );
}
