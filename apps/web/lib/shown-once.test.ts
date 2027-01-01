import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { isShownOnce } from './shown-once';

const error = (status: number, details?: unknown) => new ApiError(status, { code: 'CONFLICT', message: 'x', requestId: '', ...(details === undefined ? {} : { details }) });

describe('isShownOnce (ADR 0006)', () => {
  it('is only the 409 that says the secret was already shown', () => {
    expect(isShownOnce(error(409, { reason: 'shown_once' }))).toBe(true);
    expect(isShownOnce(error(409, { reason: 'other' }))).toBe(false);
    expect(isShownOnce(error(409))).toBe(false);
    expect(isShownOnce(error(403, { reason: 'shown_once' }))).toBe(false);
    expect(isShownOnce(new TypeError('Failed to fetch'))).toBe(false);
  });
});
