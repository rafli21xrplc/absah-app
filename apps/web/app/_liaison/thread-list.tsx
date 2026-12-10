'use client';

import { LiaisonThreadList } from '@absah/contracts';
import { Avatar, Banner, Chip, cx, EmptyState, LoadingState } from '@absah/ui';
import { ChevronRight, MessagesSquare } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { messageTime } from '@/lib/liaison';

export type LiaisonThreadItem = LiaisonThreadList['items'][number];

/** The user's threads: unread first, then the latest message first. */
export function useLiaisonThreads(schoolId: string) {
  const [list, setList] = useState<LiaisonThreadItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api('/liaison/threads', LiaisonThreadList, { schoolId })
      .then((l) =>
        setList(
          [...l.items].sort((a, b) => Number(b.unread > 0) - Number(a.unread > 0) || (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? '') || a.studentName.localeCompare(b.studentName)),
        ),
      )
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Tidak bisa memuat buku penghubung.'));
  }, [schoolId]);
  return { list, error };
}

/** One row per thread; `base` is where one opens (/penghubung or /portal/penghubung). */
export function LiaisonThreadItems({ items, timezone, base }: { items: LiaisonThreadItem[]; timezone: string; base: string }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Buku penghubung">
      {items.map((t) => (
        <li key={t.studentId}>
          <Link
            href={`${base}/${t.studentId}`}
            className={cx(
              'card-surface flex min-h-16 items-center gap-3 rounded-kartu border px-4 py-3 text-tinta no-underline hover:bg-papan-tipis',
              t.unread > 0 ? 'border-papan' : 'border-transparent',
            )}
          >
            <Avatar name={t.studentName} seed={t.studentId} size={40} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{t.studentName}</span>
                {t.className && (
                  <Chip square tone="papan">
                    {t.className}
                  </Chip>
                )}
              </span>
              <span className="text-small text-tinta-muted">{t.lastMessageAt ? `Pesan terakhir ${messageTime(timezone, t.lastMessageAt)}` : 'Belum ada pesan'}</span>
            </span>
            {t.unread > 0 && <Chip tone="stabilo">{t.unread} belum dibaca</Chip>}
            <ChevronRight aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-tinta-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Threads with their own loading, error and empty states (the portal list). */
export function LiaisonThreads({ schoolId, timezone, base, empty }: { schoolId: string; timezone: string; base: string; empty: string }) {
  const { list, error } = useLiaisonThreads(schoolId);
  if (error) return <Banner kind="error">{error}</Banner>;
  if (!list) return <LoadingState variant="rows" label="Memuat buku penghubung" />;
  if (list.length === 0) return <EmptyState kind="empty" icon={MessagesSquare} title={empty} />;
  return <LiaisonThreadItems items={list} timezone={timezone} base={base} />;
}
