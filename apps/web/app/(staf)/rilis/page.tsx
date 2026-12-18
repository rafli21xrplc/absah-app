'use client';

import { Badge, Card, cx, DataHeader, EmptyState, PageMain } from '@absah/ui';
import { Sparkles } from 'lucide-react';
import { useReleases } from '../changelog-context';
import { ReleaseNotes } from '../release-notes';

/** Every release note, newest first, for reading again after the notice on the home page was dismissed. */
export default function RilisPage() {
  const releases = useReleases();
  return (
    <PageMain width="lg">
      <DataHeader title="Yang baru di Absah" subtitle="Catatan setiap pembaruan, yang terbaru di atas." />
      {releases.length === 0 && <EmptyState kind="empty" title="Belum ada pembaruan." />}
      {releases.length > 0 && (
        <ol aria-label="Daftar pembaruan" className="m-0 flex list-none flex-col p-0">
          {releases.map((release, i) => (
            <li key={release.id} className="relative flex gap-4 pb-6 last:pb-0">
              {i < releases.length - 1 && <span aria-hidden className="absolute bottom-0 left-4 top-10 w-px bg-garis" />}
              <span aria-hidden className={cx('relative mt-4 inline-flex size-8 shrink-0 items-center justify-center rounded-full', i === 0 ? 'bg-papan text-on-papan' : 'bg-kapur text-tinta-muted')}>
                <Sparkles strokeWidth={1.75} className="size-4" />
              </span>
              <Card className="flex min-w-0 flex-1 flex-col gap-2">
                {i === 0 && (
                  <span>
                    <Badge tone="papan">Terbaru</Badge>
                  </span>
                )}
                <ReleaseNotes release={release} />
              </Card>
            </li>
          ))}
        </ol>
      )}
    </PageMain>
  );
}
