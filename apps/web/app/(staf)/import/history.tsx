'use client';

import type { StudentImportResponse } from '@absah/contracts';
import { Button, Chip, Table, TableBody, TableHead, TableRow, Td, Th, fill, messages, type ChipTone } from '@absah/ui';
import { CircleAlert, CircleCheck, Clock, Eye, type LucideIcon } from 'lucide-react';

const t = messages.studentImport;

const LOOK: Record<StudentImportResponse['status'], { tone: ChipTone; icon: LucideIcon }> = {
  awaiting_upload: { tone: 'neutral', icon: Clock },
  parsing: { tone: 'neutral', icon: Clock },
  ready: { tone: 'telat', icon: Eye },
  failed: { tone: 'alpa', icon: CircleAlert },
  committed: { tone: 'hadir', icon: CircleCheck },
};

/** Earlier uploads. One that was checked but never applied can be taken up again. */
export function ImportHistory({ items, timezone, busy, onResume }: { items: StudentImportResponse[]; timezone: string; busy: boolean; onResume: (id: string) => void }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 text-h2">{t.history}</h2>
      <Table caption={t.historyTable} className="min-w-170" dense>
        <TableHead>
          <TableRow>
            <Th>{t.colFile}</Th>
            <Th>{t.colTime}</Th>
            <Th>{t.colStatus}</Th>
            <Th>{t.colResult}</Th>
            <Th>
              <span className="sr-only">{t.colAction}</span>
            </Th>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((r) => (
            <TableRow key={r.id}>
              <Th scope="row">{r.fileName}</Th>
              <Td className="whitespace-nowrap">{new Date(r.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone })}</Td>
              <Td>
                <Chip tone={LOOK[r.status].tone} icon={LOOK[r.status].icon}>
                  {t.status[r.status]}
                </Chip>
              </Td>
              <Td className="text-tinta-muted">{r.status === 'failed' ? (r.error ?? '–') : r.counts ? fill(t.result, { created: r.counts.created, changed: r.counts.changed }) : '–'}</Td>
              <Td className="text-right">
                {r.status === 'ready' && (
                  <Button type="button" variant="secondary" size="36" disabled={busy} aria-label={fill(t.resumeOf, { file: r.fileName })} onClick={() => onResume(r.id)}>
                    {t.resume}
                  </Button>
                )}
              </Td>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
