'use client';

import * as RTabs from '@radix-ui/react-tabs';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { cx } from '../cx';

/** Tabs on Radix: arrow keys move between tabs, the panel is tied to its tab by aria. */
export const Tabs = RTabs.Root;

export function TabsList({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <RTabs.List aria-label={label} className={cx('inline-flex max-w-full gap-1 overflow-x-auto p-1', className)}>
      {children}
    </RTabs.List>
  );
}

export function TabsTrigger({ className, ...props }: ComponentPropsWithoutRef<typeof RTabs.Trigger>) {
  return (
    <RTabs.Trigger
      className={cx(
        // No track and no line: the chosen tab is a papan-soft pill with its word heavier and in `papan`.
        'inline-flex min-h-11 cursor-pointer items-center whitespace-nowrap rounded-md border-0 bg-transparent px-4 text-isi font-medium text-tinta-muted transition-colors hover:bg-ubin hover:text-tinta lg:px-3',
        'data-[state=active]:bg-papan-soft data-[state=active]:font-semibold data-[state=active]:text-papan',
        className,
      )}
      {...props}
    />
  );
}

export const TabsContent = RTabs.Content;
