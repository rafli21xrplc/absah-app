import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { loadFailureOf } from './load-failure';

const refused = (status: number) => new ApiError(status, { code: 'INTERNAL', message: 'x', requestId: '' });

describe('loadFailureOf', () => {
  it('a 403 means this role may not open the list', () => {
    expect(loadFailureOf(refused(403))).toBe('noAccess');
  });

  it('no answer at all is "tanpa sinyal"', () => {
    expect(loadFailureOf(new TypeError('Failed to fetch'))).toBe('offline');
  });

  it('any other answer, or a thrown surprise, is an error to retry', () => {
    expect(loadFailureOf(refused(500))).toBe('error');
    expect(loadFailureOf(refused(404))).toBe('error');
    expect(loadFailureOf(new Error('boom'))).toBe('error');
  });
});
