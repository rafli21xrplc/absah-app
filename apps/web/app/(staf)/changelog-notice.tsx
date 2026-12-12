'use client';

import { Banner, Button, messages } from '@absah/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readSeen, unseenReleases, writeSeen, type Release } from '@/lib/changelog';
import { useWorkspace } from '@/lib/workspace';
import { useReleases } from './changelog-context';

const t = messages.home;

/**
 * "Yang baru di Absah" on the home page (PLT-08): the newest release the person has not seen, as one line with the way to read it
 * (/rilis has every release in full) and "Mengerti". Before, every unseen release was printed out in full, about 1,200 px on a phone,
 * and pushed the shortcuts off the screen (UIX-01 B7). What was seen is remembered per user on this device (localStorage, best
 * effort), so it comes back on another phone.
 */
export function ChangelogNotice() {
  const releases = useReleases();
  const { me } = useWorkspace();
  const userId = me.user.id;
  const [shown, setShown] = useState<Release[]>([]);

  useEffect(() => {
    // After mount only: localStorage exists in the browser alone.
    void Promise.resolve().then(() => setShown(unseenReleases(releases, readSeen(userId))));
  }, [userId, releases]);

  const newest = shown[0];
  if (!newest) return null;
  return (
    <Banner
      kind="info"
      title={t.news}
      action={
        <span className="flex flex-wrap items-center gap-2">
          {/* Both are 44 px tall and wide enough to hit on a phone (R2-5). */}
          <Link href="/rilis" className="inline-flex min-h-11 min-w-11 items-center justify-center text-small font-bold text-papan lg:min-h-9">
            {t.newsSee}
          </Link>
          <Button
            variant="secondary"
            size="40"
            className="max-lg:min-h-11"
            onClick={() => {
              writeSeen(userId, newest.id);
              setShown([]);
            }}
          >
            {t.newsGotIt}
          </Button>
        </span>
      }
    >
      {newest.title}
      {shown.length > 1 ? ` (${t.newsMore.replace('{n}', String(shown.length - 1))})` : ''}
    </Banner>
  );
}
