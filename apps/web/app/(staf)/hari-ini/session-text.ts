import type { SessionSummary } from '@absah/contracts';
import { messages } from '@absah/ui';

const t = messages.today;

/** "08:30" -> "08.30", as the design writes lesson times. */
export const dotted = (hhmm: string) => hhmm.replace(':', '.');
export const timeOf = (s: SessionSummary) => (s.period ? `${dotted(s.period.startsAt)}–${dotted(s.period.endsAt)}` : undefined);

/** The mode only changes the title of a card, never the layout: a lesson names its subject, a day or an activity says what it is. */
export const titleOf = (s: SessionSummary) => (s.subject ? `${s.owner.name} · ${s.subject.name}` : s.mode === 'daily' ? `${s.owner.name} · Presensi harian` : s.owner.name);

/**
 * What a card says under the title (UIX-01 D1-D4): who, when, how many, how many were not there, and the topic when the teacher
 * wrote one. Numbers are the API's own: the screen never works out a status itself. The per-status split ("Hadir 24 · Izin 1")
 * needs a field the API does not send yet (TODO(api) A1, docs/fitur/UIX-01-compact-detail.md).
 */
export function metaOf(s: SessionSummary, showTeacher: boolean): string {
  const parts: string[] = [];
  if (s.status === 'open' || s.status === 'missed') {
    if (s.period) parts.push(`Jam ke-${s.period.number}`);
    if (showTeacher) parts.push(s.teacher?.name ?? t.noTeacher);
    parts.push(`${s.counts.students} siswa`);
  } else {
    parts.push(t.sent, `${s.counts.students} siswa`);
    if (s.counts.absent > 0) parts.push(`${s.counts.absent} tidak hadir`);
    if (showTeacher) parts.push(s.teacher?.name ?? t.noTeacher);
  }
  if (s.topic) parts.push(t.topicLine.replace('{topic}', s.topic.length > 48 ? `${s.topic.slice(0, 47)}…` : s.topic));
  return parts.join(' · ');
}
