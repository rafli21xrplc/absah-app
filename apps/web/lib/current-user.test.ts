import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentUser } from './current-user';

describe('currentUser: who is signed in (SEC-04: not GET /api/auth/get-session, which the API closes)', () => {
  const user = { id: '0196a000-0000-7000-8000-000000000001', name: 'Guru', email: 'guru@contoh.sch.id', phoneNumber: null, twoFactorEnabled: false };
  const reply = (status: number, body: unknown) => vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  afterEach(() => vi.unstubAllGlobals());

  it('asks /api/v1/me/context without a school', async () => {
    const fetch = reply(200, { user, schools: [], active: null });
    vi.stubGlobal('fetch', fetch);
    expect(await currentUser()).toEqual({ id: user.id, email: user.email });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/v1/me/context']);
    expect(fetch.mock.calls[0]?.[1]?.headers).not.toHaveProperty('x-school-id');
  });

  it('is null without a session, and when the server cannot be asked', async () => {
    vi.stubGlobal('fetch', reply(401, { code: 'UNAUTHENTICATED', message: 'Silakan masuk.', requestId: '' }));
    expect(await currentUser()).toBeNull();
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')));
    expect(await currentUser()).toBeNull();
  });
});
