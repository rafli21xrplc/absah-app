'use client';

import type { ImportPreviewItem, StudentImportResponse } from '@absah/contracts';
import { Button, Card, Chip, EmptyState, Input, Table, TableBody, TableHead, TableRow, Td, Th, buttonStyles, cx, fill, messages } from '@absah/ui';
import { CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { matching } from '@/lib/import-view';

const t = messages.studentImport;
const PAGE = 25;

type Kind = ImportPreviewItem['kind'];
type Filter = Kind | 'warnings';

/** What needs a decision comes first, the long list of new students last. */
const ORDER: Kind[] = ['rejected', 'missing', 'changed', 'created'];
/** What each kind means: before applying it says what will happen, afterwards what did. */
const NOTE: Record<Kind, [before: string, after: string]> = {
  created: [t.createdNote, t.done_createdNote],
  changed: [t.changedNote, t.done_changedNote],
  missing: [t.missingNote, t.done_missingNote],
  rejected: [t.rejectedNote, t.done_rejectedNote],
};
const TILES = ['created', 'changed', 'missing', 'rejected', 'warnings', 'unchanged'] as const;
const TILE_TONE: Record<(typeof TILES)[number], string> = { created: 'text-papan', changed: 'text-izin', missing: 'text-telat', rejected: 'text-alpa', warnings: 'text-telat', unchanged: 'text-tinta-muted' };

/** One kind of row in its own card; a long list shows its first rows until asked for all. */
function Block<Row>({ title, note, rows, head, render }: { title: string; note: string; rows: Row[]; head: ReactNode; render: (row: Row, index: number) => ReactNode }) {
  const [all, setAll] = useState(false);
  if (rows.length === 0) return null;
  return (
    <Card padding="none" className="flex flex-col overflow-hidden">
      <div className="flex flex-col gap-1 px-4 pb-2 pt-4">
        <h2 className="m-0 text-h2">
          {title} ({rows.length})
        </h2>
        <p className="m-0 text-small text-tinta-muted">{note}</p>
      </div>
      <Table caption={title} className="min-w-170" bare dense>
        <TableHead>
          <TableRow>{head}</TableRow>
        </TableHead>
        <TableBody>{(all ? rows : rows.slice(0, PAGE)).map(render)}</TableBody>
      </Table>
      {!all && rows.length > PAGE && (
        <div className="border-t border-hairline p-3 text-center">
          <Button type="button" variant="secondary" onClick={() => setAll(true)}>
            {fill(t.showMore, { n: rows.length })}
          </Button>
        </div>
      )}
    </Card>
  );
}

function Changes({ item }: { item: ImportPreviewItem }) {
  return (
    <div className="flex flex-col gap-1">
      {item.changes.map((c) => (
        <span key={c.field}>
          {t.fields[c.field] ?? c.field}: <span className="text-tinta-muted">{c.from ?? '–'}</span> → <strong>{c.to ?? '–'}</strong>
        </span>
      ))}
      {item.matchedBy && <span className="text-mini text-tinta-muted">{fill(t.matchedBy, { how: t.matches[item.matchedBy] ?? item.matchedBy })}</span>}
    </div>
  );
}

function Students({ kind, items, committed }: { kind: Kind; items: ImportPreviewItem[]; committed: boolean }) {
  const row = kind !== 'missing'; // a missing student has no row in the file
  const last = kind === 'changed' ? t.colChange : kind === 'created' ? null : t.colNote;
  return (
    <Block
      title={t[kind]}
      note={NOTE[kind][committed ? 1 : 0]}
      rows={items}
      head={
        <>
          {row && <Th className="w-20">{t.colRow}</Th>}
          <Th>{t.colName}</Th>
          <Th>{t.colClass}</Th>
          {last && <Th>{last}</Th>}
        </>
      }
      render={(i) => (
        <TableRow key={`${i.row ?? i.name}-${i.nisn ?? ''}`}>
          {row && <Td className="tabular-nums text-tinta-muted">{i.row ?? '–'}</Td>}
          <Td>
            <span className="flex flex-col">
              <span className="font-semibold">{i.name}</span>
              <span className="text-mini tabular-nums text-tinta-muted">{i.nisn ? `NISN ${i.nisn}` : t.noNisn}</span>
            </span>
          </Td>
          <Td>{i.className ? <Chip square tone="papan">{i.className}</Chip> : <span className="text-tinta-muted">–</span>}</Td>
          {last && <Td className={kind === 'rejected' ? 'font-semibold text-alpa' : kind === 'missing' ? 'text-tinta-muted' : undefined}>{kind === 'changed' ? <Changes item={i} /> : i.message}</Td>}
        </TableRow>
      )}
    />
  );
}

/** Steps 2 and 3: the counts (each one also a filter), then every kind of change, and the apply button always in reach. */
export function ImportPreview({
  imp,
  committing,
  notice,
  onCommit,
  onCancel,
}: {
  imp: StudentImportResponse;
  committing: boolean;
  /** What went wrong with applying, shown right above the button that did it. */
  notice?: ReactNode;
  onCommit: () => void;
  onCancel: () => void;
}) {
  const [only, setOnly] = useState<Filter | null>(null);
  const [query, setQuery] = useState('');
  const counts = imp.counts;
  const applies = (counts?.created ?? 0) + (counts?.changed ?? 0) + (counts?.missing ?? 0);
  const committed = imp.status === 'committed';
  const found = matching(imp.items, query);
  const needle = query.trim().toLocaleLowerCase('id');
  const issues = needle ? imp.issues.filter((i) => `${i.row} ${i.message}`.toLocaleLowerCase('id').includes(needle)) : imp.issues;
  const kinds = ORDER.filter((k) => !only || only === k);
  const showIssues = !only || only === 'warnings';
  const empty = kinds.every((k) => !found.some((i) => i.kind === k)) && !(showIssues && issues.length > 0);
  const parts = (
    [
      [counts?.created, t.partCreated],
      [counts?.changed, t.partChanged],
      [counts?.missing, t.partMissing],
    ] as const
  ).flatMap(([n, text]) => (n ? [fill(text, { n })] : []));

  return (
    <div className="flex flex-col gap-4">
      {committed ? (
        <Card padding="lg" className="flex flex-wrap items-center gap-4">
          <span aria-hidden className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-hadir-soft text-hadir">
            <CircleCheck strokeWidth={1.75} className="size-6" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <p role="status" className="m-0 text-h2">
              {fill(t.done, { year: imp.academicYear ?? '' })}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link className={cx(buttonStyles({ variant: 'stabilo' }), 'no-underline')} href="/siswa">
                {t.seeStudents}
              </Link>
              {(counts?.missing ?? 0) > 0 && (
                <Link className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')} href="/siswa?status=missing">
                  {fill(t.followMissing, { n: counts?.missing ?? 0 })}
                </Link>
              )}
              <Link className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')} href="/jadwal?tab=homeroom">
                {t.nextSchedule}
              </Link>
              <Button type="button" variant="secondary" onClick={onCancel}>
                {t.another}
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-1">
          <h2 className="m-0 break-all text-h2">{fill(t.previewOf, { file: imp.fileName })}</h2>
          <p className="m-0 text-small text-tinta-muted">{fill(t.previewYear, { year: imp.academicYear ?? '' })}</p>
        </div>
      )}

      {counts && (
        <div role="group" aria-label={t.countsLabel} data-testid="import-counts" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {TILES.map((k) => (
            <button
              key={k}
              type="button"
              // "Tetap" has no rows to show.
              disabled={k === 'unchanged' || counts[k] === 0}
              aria-pressed={only === k}
              onClick={() => k !== 'unchanged' && setOnly((prev) => (prev === k ? null : k))}
              className={cx(
                'card-surface flex cursor-pointer flex-col items-start gap-1 rounded-kartu border-2 bg-kapur-raised px-4 py-3 text-left font-[inherit] text-tinta disabled:cursor-default',
                only === k ? 'border-papan' : 'border-transparent hover:border-batas-lembut',
              )}
            >
              <strong className={cx('text-h1 tabular-nums', counts[k] === 0 ? 'text-tinta-muted' : TILE_TONE[k])}>{counts[k]}</strong>
              <span className="text-small font-semibold text-tinta-muted">{t[k]}</span>
            </button>
          ))}
        </div>
      )}

      {(imp.items.length > 0 || imp.issues.length > 0) && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-72 max-w-full">
            <Input type="search" className="w-full" aria-label={t.search} placeholder={t.search} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {only && (
            <Button type="button" variant="secondary" onClick={() => setOnly(null)}>
              {t.showAll}
            </Button>
          )}
        </div>
      )}

      {kinds.map((k) => (
        // Another search starts again from the first rows.
        <Students key={`${k}-${needle}`} kind={k} items={found.filter((i) => i.kind === k)} committed={committed} />
      ))}
      {showIssues && (
        <Block
          key={`issues-${needle}`}
          title={t.warnings}
          note={committed ? t.done_warningsNote : t.warningsNote}
          rows={issues}
          head={
            <>
              <Th className="w-20">{t.colRow}</Th>
              <Th>{t.colMessage}</Th>
            </>
          }
          render={(i, index) => (
            <TableRow key={`${i.row}-${i.field ?? ''}-${index}`}>
              <Td className="tabular-nums text-tinta-muted">{i.row}</Td>
              <Td>{i.message}</Td>
            </TableRow>
          )}
        />
      )}
      {empty && needle && <EmptyState kind="search" title={t.noMatch} />}

      {!committed && (
        <>
          {notice}
          <div className="card-surface sticky bottom-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-kartu border border-hairline bg-kapur-raised px-4 py-3">
            <span className="text-small font-semibold">{applies === 0 ? t.nothingToApply : fill(t.willApply, { n: applies, parts: parts.join(', ') })}</span>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" disabled={committing} onClick={onCancel}>
                {t.cancel}
              </Button>
              <Button variant="stabilo" type="button" loading={committing} disabled={applies === 0} onClick={onCommit}>
                {applies === 0 ? t.applyNone : fill(t.apply, { n: applies })}
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
