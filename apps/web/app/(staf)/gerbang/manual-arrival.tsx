'use client';

import { Arrival, type GateToday } from '@absah/contracts';
import { Banner, Button, Dialog, Field, Input, messages } from '@absah/ui';
import { useState, type FormEvent } from 'react';
import { api, ApiError, fieldError, newIdempotencyKey } from '@/lib/api';
import { COMMON_ARRIVAL_REASONS } from '@/lib/gate';

const t = messages.gatePage;
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));

/** A student who came without the card: piket write why, and the time is now. */
export function ManualArrival({ schoolId, student, onDone, onCancel }: { schoolId: string | null; student: GateToday['notArrived'][number]; onDone: (a: Arrival) => void; onCancel: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // One key per form: a retry after a lost answer does not record twice.
  const [key] = useState(newIdempotencyKey);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onDone(await api('/gate/arrivals', Arrival, { method: 'POST', schoolId, idempotencyKey: key, body: { enrollmentId: student.enrollmentId, reason } }));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const reasonError = fieldError(error, 'reason');
  const message = reasonError ? null : error instanceof ApiError ? error.message : error ? t.saveFailed : null;
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && !busy && onCancel()}
      title={fill(t.dialogTitle, { name: student.name })}
      description={fill(t.dialogBody, { className: student.className })}
      actions={
        <Button type="submit" form="catat-datang" loading={busy}>
          {t.save}
        </Button>
      }
    >
      <form id="catat-datang" className="flex flex-col gap-3" onSubmit={(e) => void submit(e)}>
        {message && <Banner kind="error">{message}</Banner>}
        <Field label={t.reasonLabel} error={reasonError ?? undefined}>
          <Input className="w-full" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t.reasonPlaceholder} maxLength={200} required autoFocus />
        </Field>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t.reasonGroup}>
          {COMMON_ARRIVAL_REASONS.map((r) => (
            <Button key={r} type="button" variant="secondary" aria-pressed={reason === r} className="rounded-full px-3 text-small lg:min-h-8 aria-pressed:border-papan aria-pressed:bg-papan-soft" onClick={() => setReason(r)}>
              {r}
            </Button>
          ))}
        </div>
      </form>
    </Dialog>
  );
}
