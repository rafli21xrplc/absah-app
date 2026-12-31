'use client';

import { buttonStyles, cx, EmptyState, PageMain, messages } from '@absah/ui';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

/** Date and time of a report or case step, in WIB as the school reads it. */
export const when = (iso: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));

export function TppkOff() {
  return (
    <PageMain>
      <EmptyState kind="empty" title={messages.pengaduan.channelOff}>
        Admin sekolah bisa menyalakannya di pengaturan fitur.
      </EmptyState>
    </PageMain>
  );
}

export function BoardLink() {
  return (
    <Link className={cx(buttonStyles({ variant: 'secondary' }), 'no-underline')} href="/tppk">
      <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" /> {messages.pengaduan.board}
    </Link>
  );
}
