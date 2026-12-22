import { ApiError } from './api';

/**
 * Why a list could not be read, in the three ways a person needs to tell apart (UI-KEADAAN-01):
 * refused (403: this role does not open the page, trying again changes nothing), no answer (no signal: it will work again),
 * and anything else (it broke: try again).
 */
export type LoadFailure = 'noAccess' | 'offline' | 'error';

export function loadFailureOf(err: unknown): LoadFailure {
  if (err instanceof ApiError) return err.status === 403 ? 'noAccess' : 'error';
  // fetch rejects with a TypeError when there was no answer at all.
  return err instanceof TypeError ? 'offline' : 'error';
}
