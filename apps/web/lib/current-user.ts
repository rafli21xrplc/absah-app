// Apart from lib/auth.ts on purpose: the sign-in pages import that one, and the contracts would be added to their first load.
import { MeContextResponse } from '@absah/contracts';
import { api } from './api';

export interface CurrentUser {
  id: string;
  email: string;
}

/** Who is signed in on this browser, or null (also when the server cannot be asked). */
export async function currentUser(): Promise<CurrentUser | null> {
  // Not Better Auth's get-session: the API only opens the sign-in addresses that are used (SEC-04).
  const user = (await api('/me/context', MeContextResponse).catch(() => null))?.user;
  return user?.email ? { id: user.id, email: user.email } : null;
}
