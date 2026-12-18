'use client';

import { useState } from 'react';
import { useWorkspace } from '@/lib/workspace';

/** One teacher's month as Excel (PRS-09). The file comes as bytes, so it is saved through a temporary link. */
export function useJournalDownload(month: string) {
  const { schoolId } = useWorkspace();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function download(teacherId: string) {
    setDownloading(teacherId);
    setFailed(false);
    try {
      const res = await fetch(`/api/v1/teaching-journal/export.xlsx?month=${month}&teacherId=${teacherId}`, {
        headers: { 'x-school-id': schoolId ?? '' },
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('download failed');
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `jurnal-mengajar-${month}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setFailed(true);
    } finally {
      setDownloading(null);
    }
  }

  return { download: (teacherId: string) => void download(teacherId), downloading, failed };
}
