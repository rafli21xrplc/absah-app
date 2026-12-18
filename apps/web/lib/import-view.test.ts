import { IMPORT_MAX_BYTES, type ImportPreviewItem } from '@absah/contracts';
import { describe, expect, it } from 'vitest';
import { fileProblem, fileSize, matching } from './import-view';

const item = (name: string, nisn: string | null, className: string): ImportPreviewItem => ({ kind: 'created', row: 1, name, nisn, className, matchedBy: null, changes: [], message: null });

describe('import view', () => {
  it('says at once why a file cannot be sent', () => {
    expect(fileProblem({ name: 'daftar.XLSX', size: 10 })).toBeNull();
    expect(fileProblem({ name: 'daftar.xls', size: 10 })).toBe('notExcel');
    expect(fileProblem({ name: 'daftar.xlsx', size: 0 })).toBe('noFile');
    expect(fileProblem({ name: 'daftar.xlsx', size: IMPORT_MAX_BYTES + 1 })).toBe('tooBig');
    expect(fileSize(300)).toBe('1 KB');
    expect(fileSize(2.5 * 1024 * 1024)).toBe('2,5 MB');
  });

  it('searches name, NISN and rombel', () => {
    const items = [item('ADITYA', '0081', 'VII A'), item('BUNGA', null, 'VII B')];
    expect(matching(items, ' bun ')).toEqual([items[1]]);
    expect(matching(items, '0081')).toEqual([items[0]]);
    expect(matching(items, 'vii')).toHaveLength(2);
    expect(matching(items, '')).toBe(items);
  });
});
