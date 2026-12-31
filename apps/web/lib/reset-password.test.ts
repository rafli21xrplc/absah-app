import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetPassword } from './auth';

const answer = (status: number, body: unknown) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

describe('resetPassword (AKUN-01)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the token and the new password in the body only', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"status":true}', { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    await expect(resetPassword('rahasia', 'sandi-baru-123')).resolves.toBe('saved');
    expect(fetch).toHaveBeenCalledWith('/api/auth/reset-password', expect.objectContaining({ method: 'POST', body: JSON.stringify({ token: 'rahasia', newPassword: 'sandi-baru-123' }) }));
  });

  it('tells a dead link and a password of the wrong length apart', async () => {
    answer(400, { code: 'INVALID_TOKEN' });
    await expect(resetPassword('t', 'sandi-baru-123')).resolves.toBe('dead');
    answer(400, { code: 'PASSWORD_TOO_SHORT' });
    await expect(resetPassword('t', 'x')).resolves.toBe('short');
    answer(400, { code: 'PASSWORD_TOO_LONG' });
    await expect(resetPassword('t', 'x')).resolves.toBe('long');
  });

  it('throws for no answer and for any other refusal', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(resetPassword('t', 'sandi-baru-123')).rejects.toMatchObject({ kind: 'unreachable' });
    answer(429, {});
    await expect(resetPassword('t', 'sandi-baru-123')).rejects.toMatchObject({ kind: 'locked' });
    answer(500, {});
    await expect(resetPassword('t', 'sandi-baru-123')).rejects.toMatchObject({ kind: 'unknown' });
  });
});
