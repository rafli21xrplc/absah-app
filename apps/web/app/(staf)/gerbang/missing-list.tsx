'use client';

import type { GateToday } from '@absah/contracts';
import { Avatar, Button, Chip, messages, Pagination, Table, TableBody, TableHead, TableRow, Td, Th, usePaged } from '@absah/ui';
import { fill } from './manual-arrival';

const t = messages.gatePage;
type Student = GateToday['notArrived'][number];
const PAGE = 25;
const KIND = { S: t.kindS, I: t.kindI } as const;

interface Group {
  className: string;
  students: Student[];
}

/** The students on this page, grouped by rombel in natural order: piket read the page class by class. */
function groupByClass(rows: Student[], slice: Student[]): { groups: Group[]; total: (className: string) => number } {
  const groups: Group[] = [];
  for (const s of slice) {
    const last = groups.at(-1);
    if (last?.className === s.className) last.students.push(s);
    else groups.push({ className: s.className, students: [s] });
  }
  return { groups, total: (className) => rows.filter((r) => r.className === className).length };
}

/** What a row says in the status place: an approved izin or sakit, or that nobody has recorded the student yet. */
function Status({ s }: { s: Student }) {
  return s.leave ? <Chip tone={s.leave === 'S' ? 'sakit' : 'izin'}>{fill(t.leaveApproved, { kind: KIND[s.leave] })}</Chip> : <span className="text-small text-tinta-muted">{t.statusChase}</span>;
}

/** "Catat datang" only for someone who may record it and only for a student with no approved izin. */
function Record({ s, recorder, onRecord }: { s: Student; recorder: boolean; onRecord: (s: Student) => void }) {
  if (s.leave || !recorder) return null;
  return (
    <Button variant="outline" size="40" className="lg:min-h-8" aria-label={fill(t.recordName, { name: s.name })} onClick={() => onRecord(s)}>
      {t.record}
    </Button>
  );
}

/** From 1280 px a table (a heading row per rombel, then a 44 px row per student); below it a lined list. 25 per page. */
export function MissingList({ rows, recorder, onRecord }: { rows: Student[]; recorder: boolean; onRecord: (s: Student) => void }) {
  const sorted = [...rows].sort((a, b) => a.className.localeCompare(b.className, 'id', { numeric: true }));
  const paged = usePaged(sorted, PAGE);
  const { groups, total } = groupByClass(rows, paged.slice);
  const heading = (g: Group) => (
    <span className="flex items-center gap-2 text-small font-semibold text-tinta-muted">
      <Chip square tone="papan">
        {g.className}
      </Chip>
      {fill(t.groupCount, { n: total(g.className) })}
    </span>
  );
  return (
    <>
      <div className="hidden xl:block">
        <Table flat caption={t.table} className="w-full table-fixed min-w-160">
          <TableHead>
            <TableRow>
              <Th>{t.colStudent}</Th>
              <Th className="w-64">{t.colStatus}</Th>
              <Th className="w-40">
                <span className="sr-only">{t.colAction}</span>
              </Th>
            </TableRow>
          </TableHead>
          <TableBody>
            {groups.map((g) => (
              <GroupRows key={g.className} heading={heading(g)} students={g.students} recorder={recorder} onRecord={onRecord} />
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="xl:hidden">
        {groups.map((g) => (
          <section key={g.className} aria-label={g.className}>
            <h3 className="m-0 bg-ubin px-4 py-2 lg:px-6">{heading(g)}</h3>
            <ul className="m-0 flex list-none flex-col p-0">
              {g.students.map((s) => (
                <li key={s.enrollmentId} aria-label={fill(t.rowLabel, { name: s.name })} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-hairline px-4 py-2 lg:px-6">
                  <Avatar name={s.name} seed={s.enrollmentId} size={30} />
                  <span className="min-w-0 flex-1 basis-40 truncate font-semibold" title={s.name}>
                    {s.name}
                  </span>
                  <Status s={s} />
                  <Record s={s} recorder={recorder} onRecord={onRecord} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <Pagination page={paged.page} pageCount={paged.pageCount} total={paged.total} size={PAGE} unit={t.students} onPage={paged.setPage} className="px-4 py-3 lg:px-6" />
    </>
  );
}

function GroupRows({ heading, students, recorder, onRecord }: { heading: React.ReactNode; students: Student[]; recorder: boolean; onRecord: (s: Student) => void }) {
  return (
    <>
      <TableRow>
        <Td colSpan={3} className="bg-ubin !py-1">
          {heading}
        </Td>
      </TableRow>
      {students.map((s) => (
        <TableRow key={s.enrollmentId} aria-label={fill(t.rowLabel, { name: s.name })}>
          <Th scope="row" className="!py-0 font-normal">
            <span className="flex min-w-0 items-center gap-2">
              <Avatar name={s.name} seed={s.enrollmentId} size={30} />
              <span className="truncate text-isi-strong" title={s.name}>
                {s.name}
              </span>
            </span>
          </Th>
          <Td className="!py-0">
            <Status s={s} />
          </Td>
          <Td className="!py-0">
            <Record s={s} recorder={recorder} onRecord={onRecord} />
          </Td>
        </TableRow>
      ))}
    </>
  );
}
