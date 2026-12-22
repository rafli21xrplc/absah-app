'use client';

import { Banner, Button, ChildTabs, messages } from '@absah/ui';
import { usePathname } from 'next/navigation';
import { childLabel, type PortalChild } from '@/lib/portal-children';

/**
 * "Pilih anak" at the top of every portal page. Shown only when there is more than one child to choose
 * from; one child needs no picker. The school is named only for parents with children at several schools.
 */
export function ChildPicker({ items, selected, onSelect, partial, onRetry }: { items: readonly PortalChild[]; selected: PortalChild | null; onSelect: (child: PortalChild) => void; partial: boolean; onRetry: () => void }) {
  const onHome = usePathname() === '/portal';
  const schoolCount = new Set(items.map((c) => c.schoolId)).size;
  // With no child at all, /portal says so itself, with its own "Coba lagi".
  if (items.length < 2 && (!partial || (onHome && items.length === 0))) return null;
  return (
    <div className="flex flex-col gap-2 px-4 pt-4">
      {items.length > 0 && <p className="m-0 text-small font-bold text-tinta-muted">{messages.portal.pickChild}</p>}
      <ChildTabs
        items={items.map((c) => ({ key: c.key, label: childLabel(c, schoolCount) }))}
        selectedKey={selected?.key ?? null}
        onSelect={(key) => {
          const next = items.find((c) => c.key === key);
          if (next) onSelect(next);
        }}
      />
      {partial && (
        <Banner
          kind="warning"
          className="mt-1"
          action={
            <Button variant="secondary" onClick={onRetry}>
              {messages.portal.retry}
            </Button>
          }
        >
          {messages.portal.partial}
        </Banner>
      )}
    </div>
  );
}
