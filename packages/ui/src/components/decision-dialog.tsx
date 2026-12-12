'use client';

import { useState } from 'react';
import { messages } from '../../messages/id';
import { Banner } from './banner';
import { Button } from './button';
import { Dialog } from './dialog';
import { Field, Textarea } from './field';

export interface DecisionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The question, naming who it is about: "Tolak izin Gilang Ramadhan?". */
  title: string;
  /** What will happen, in plain words. */
  description: string;
  /** The confirming button: a verb phrase ("Ya, tolak"). */
  confirmLabel: string;
  /** The way back ("Tidak jadi"); the dialog's default is "Batal". */
  cancelLabel?: string;
  /**
   * Who or what the question is about (an id). The typed note belongs to it: another subject starts empty. Without it the title
   * tells questions apart, which two people with the same name would not.
   */
  subject?: string | undefined;
  /** With this, the dialog asks for an OPTIONAL note (never a required one: it must not add a step). */
  note?: { label: string; hint?: string; maxLength: number };
  /** Working on it: the confirm button spins and cannot be pressed twice. */
  busy?: boolean;
  /** What went wrong, in words, shown inside the dialog so it is seen. The dialog stays open and the note stays typed. */
  error?: string | null;
  /** Called with the trimmed note ("" when none). The page closes the dialog when the answer is saved. */
  onConfirm: (note: string) => void;
}

/**
 * A question about something that changes data (UIX-01 A6): one tap to confirm, an optional note, no extra step. It says what happens,
 * the confirm button is in the danger colour and the way back comes first. Failing keeps it open with the reason, so the person can try
 * again with the same note (and the page keeps the same Idempotency-Key for that note).
 */
export function DecisionDialog({ open, onOpenChange, title, description, confirmLabel, cancelLabel, subject, note, busy = false, error, onConfirm }: DecisionDialogProps) {
  // The note lives exactly as long as one question: closing it (by Batal or by the page after a save) or asking about someone else
  // empties it, so one person's note is never sent for another. A failure keeps the same question open, so the note stays.
  // Reset during render, not in an effect: the old note is never on screen, not even for a frame.
  const question = open ? (subject ?? title) : null;
  const [draft, setDraft] = useState({ question, text: '' });
  if (draft.question !== question) setDraft({ question, text: '' });
  const text = draft.question === question ? draft.text : '';
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      alert
      title={title}
      description={description}
      {...(cancelLabel ? { cancelLabel } : {})}
      actions={
        <Button variant="danger" loading={busy} onClick={() => onConfirm(text.trim())}>
          {confirmLabel}
        </Button>
      }
    >
      {note && (
        <Field label={note.label} optional {...(note.hint ? { hint: note.hint } : {})}>
          <Textarea rows={3} maxLength={note.maxLength} value={text} onChange={(e) => setDraft({ question, text: e.target.value })} />
        </Field>
      )}
      {error && (
        <Banner kind="error" title={messages.dialog.failed}>
          {error}
        </Banner>
      )}
    </Dialog>
  );
}
