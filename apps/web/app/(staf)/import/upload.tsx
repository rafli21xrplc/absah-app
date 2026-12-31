'use client';

import { Banner, Button, Card, cx, fill, messages } from '@absah/ui';
import { FileSpreadsheet, UploadCloud } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { fileProblem, fileSize } from '@/lib/import-view';

const t = messages.studentImport;

/** Wording per data.source: Dapodik (schools) or EMIS (madrasah, AKD-09); same flow behind both. */
export const SOURCES = {
  dapodik: { name: 'Dapodik', file: 'Berkas Daftar Peserta Didik (.xlsx)', hint: 'Di Dapodik: menu Peserta Didik, lalu unduh Excel.' },
  emis: { name: 'EMIS', file: 'Berkas data siswa EMIS (.xlsx)', hint: 'Di EMIS: buka menu Siswa, lalu unduh data siswa dalam bentuk Excel.' },
} as const;

type Source = (typeof SOURCES)[keyof typeof SOURCES];

/** Step 1: choose or drop the export, beside how to get it and what applying will do. */
export function UploadStep({ words, busy, onUpload }: { words: Source; busy: boolean; onUpload: (file: File) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const choose = (next: File | undefined) => {
    const why = next ? fileProblem(next) : null;
    setProblem(why ? fill(t[why], { source: words.name }) : null);
    setFile(next && !why ? next : null);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (file) onUpload(file);
    else setProblem((prev) => prev ?? fill(t.noFile, { source: words.name }));
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Card padding="lg">
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <span className="text-body-strong">{words.file}</span>
          {/* The real file input covers the whole box, so a click, a keyboard and a dropped file all reach it. */}
          <div
            className={cx(
              'relative flex min-h-48 flex-col items-center justify-center gap-2 rounded-kartu border-2 border-dashed p-6 text-center focus-within:border-papan',
              over || file ? 'border-papan bg-papan-tipis' : 'border-batas-lembut bg-ubin',
            )}
          >
            <span aria-hidden className="inline-flex size-12 items-center justify-center rounded-full bg-papan-soft text-papan">
              {file ? <FileSpreadsheet strokeWidth={1.75} className="size-6" /> : <UploadCloud strokeWidth={1.75} className="size-6" />}
            </span>
            <span className="max-w-full break-all text-body-strong">{file ? file.name : t.dropTitle}</span>
            <span className="text-small text-tinta-muted">{file ? fill(t.dropReady, { size: fileSize(file.size) }) : t.dropHint}</span>
            <input
              type="file"
              name="file"
              aria-label={words.file}
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={busy}
              className="absolute inset-0 m-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
              onChange={(e) => choose(e.target.files?.[0])}
              onDragEnter={() => setOver(true)}
              onDragLeave={() => setOver(false)}
              onDrop={() => setOver(false)}
            />
          </div>
          {problem && <Banner kind="error">{problem}</Banner>}
          <Button variant="stabilo" type="submit" className="self-start" loading={busy}>
            {t.upload}
          </Button>
        </form>
      </Card>

      <div className="flex flex-col gap-4">
        <Card as="section" aria-labelledby="cara-berkas" className="flex flex-col gap-3">
          <h2 id="cara-berkas" className="m-0 text-h2">
            {t.howTitle}
          </h2>
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {[words.hint, t.howCheck, t.howApply].map((text, i) => (
              <li key={text} className="flex gap-3 text-small">
                <span aria-hidden className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-papan-soft text-mini font-bold text-papan">
                  {i + 1}
                </span>
                {text}
              </li>
            ))}
          </ol>
        </Card>
        <Card tone="muted" className="flex flex-col gap-2">
          <h2 className="m-0 text-body-strong">{t.effectTitle}</h2>
          <ul className="m-0 flex flex-col gap-1 pl-5 text-small text-tinta-muted">
            <li>{t.effectNew}</li>
            <li>{t.effectMissing}</li>
            <li>{t.effectRejected}</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
