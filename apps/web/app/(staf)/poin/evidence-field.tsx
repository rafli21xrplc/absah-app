'use client';

import { Button, messages } from '@absah/ui';
import { CircleAlert, Paperclip } from 'lucide-react';
import { useId, type Ref } from 'react';
import { fileSizeLabel } from '@/lib/ksw';

/**
 * The photo or PDF that backs an entry. The browser's own file box says "Choose File" in English, so it stays hidden and a
 * button in our words opens it; the chosen name and size are written out, with a way to take it back.
 */
export function EvidenceField({
  inputRef,
  file,
  error,
  onPick,
  accept,
  label = 'Bukti',
}: {
  inputRef: Ref<HTMLInputElement>;
  file: File | null;
  error?: string;
  onPick: (file: File | null, input: HTMLInputElement) => void;
  accept: string;
  label?: string;
}) {
  const id = useId();
  const open = () => document.getElementById(id)?.click();
  return (
    <div className="flex flex-col gap-1">
      <span id={`${id}-label`} className="text-small font-semibold text-tinta">
        {label} <span className="font-medium text-tinta-muted">{messages.field.optional}</span>
      </span>
      {/* Not in the tab order or the reading order: the button next to it is the control. */}
      <input id={id} ref={inputRef} type="file" accept={accept} tabIndex={-1} aria-hidden className="sr-only" onChange={(e) => onPick(e.target.files?.[0] ?? null, e.target)} />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" aria-describedby={`${id}-label ${id}-hint`} onClick={open}>
          <Paperclip aria-hidden strokeWidth={1.75} className="size-4" /> {file ? 'Ganti berkas' : 'Pilih berkas'}
        </Button>
        {file && (
          <>
            <span className="min-w-0 truncate text-small">
              {file.name} · {fileSizeLabel(file.size)}
            </span>
            <Button
              variant="ghost"
              onClick={() => {
                const input = document.getElementById(id) as HTMLInputElement | null;
                if (input) onPick(null, input);
              }}
            >
              Hapus
            </Button>
          </>
        )}
      </div>
      <p id={`${id}-hint`} className="m-0 text-small text-tinta-muted">
        Foto (JPEG, PNG, WebP) atau PDF, maksimal 5 MB.
      </p>
      {error && (
        <p aria-live="polite" className="m-0 flex items-start gap-1 text-small font-semibold text-alpa">
          <CircleAlert aria-hidden strokeWidth={1.75} className="mt-px size-4 shrink-0" />
          <span>
            <span className="sr-only">{messages.field.errorLabel}: </span>
            {error}
          </span>
        </p>
      )}
    </div>
  );
}
