import { messages } from '@absah/ui/messages';
import { WORKSPACE_EXPORT_RETENTION_DAYS, type WorkspaceExport } from '@absah/contracts';
import { ApiError } from './api';

export const EXPORT_STATUS_LABELS: Record<WorkspaceExport['status'], string> = {
  queued: 'Sedang dibuat',
  done: 'Siap diunduh',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
};

/** While one is being built the list is polled; the admin cannot ask for another one then (the API says 409). */
export const hasQueued = (items: readonly WorkspaceExport[]) => items.some((i) => i.status === 'queued');
export const EXPORT_POLL_MS = 3_000;

/** "12,4 MB", "830 KB": the archive is shown in the unit people expect. */
export function sizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const fmt = (n: number) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n);
  if (bytes < 1024 * 1024) return `${fmt(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${fmt(bytes / (1024 * 1024))} MB`;
  return `${fmt(bytes / (1024 * 1024 * 1024))} GB`;
}

/** The last day a finished file can be downloaded (finished + retention), as an ISO instant. */
export const availableUntil = (finishedAt: string): string => new Date(new Date(finishedAt).getTime() + WORKSPACE_EXPORT_RETENTION_DAYS * 86_400_000).toISOString();

/** One plain line about a row: what is inside, or why there is nothing. */
export function exportSummary(e: WorkspaceExport): string {
  if (e.status === 'queued') return 'Berkas sedang disiapkan. Biasanya beberapa menit.';
  if (e.status === 'failed') return e.error ?? 'Berkas gagal dibuat. Coba siapkan lagi.';
  if (e.status === 'expired') return 'Berkas sudah dihapus. Siapkan berkas baru bila masih perlu.';
  const parts = [`${e.tables ?? 0} tabel`];
  if (e.includeFiles) parts.push(`${e.files ?? 0} berkas`);
  if (e.includesTppk) parts.push(messages.pengaduan.exportIncluded);
  if (e.sizeBytes !== null) parts.push(sizeLabel(e.sizeBytes));
  return parts.join(' · ');
}

/** Why a download did not happen. `outdated`: the API will never hand out this file again (made before a security update). */
export interface DownloadFailure {
  text: string;
  outdated: boolean;
}

export function downloadFailure(err: unknown): DownloadFailure {
  if (!(err instanceof ApiError)) return { text: messages.dataExport.openFailed, outdated: false };
  const reason = (err.body.details as { reason?: unknown } | undefined)?.reason;
  return { text: err.message, outdated: reason === 'outdated' };
}
