import { IMPORT_MAX_BYTES, type ImportPreviewItem } from '@absah/contracts';

/** Pure helpers of the student import page. */

/** Why a chosen file cannot be sent, as soon as it is chosen; the API stays the judge of its contents. */
export function fileProblem(file: { name: string; size: number }): 'noFile' | 'notExcel' | 'tooBig' | null {
  if (file.size === 0) return 'noFile';
  if (!file.name.toLowerCase().endsWith('.xlsx')) return 'notExcel';
  return file.size > IMPORT_MAX_BYTES ? 'tooBig' : null;
}

export function fileSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
}

/** Rows whose name, NISN or rombel holds the words; an empty search keeps all. */
export function matching(items: ImportPreviewItem[], query: string): ImportPreviewItem[] {
  const needle = query.trim().toLocaleLowerCase('id');
  if (!needle) return items;
  return items.filter((i) => `${i.name} ${i.nisn ?? ''} ${i.className ?? ''}`.toLocaleLowerCase('id').includes(needle));
}
