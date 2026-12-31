import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { WEB_URL } from './env';
import { acceptInvite, createSchool, onboardAdmin, queueTwoSessions } from './helpers';

// L9: the presensi queue banner sits above the staff frame and must never make the page wider than the screen. The queue is
// written straight into the phone's store (one session waiting, one refused, so every banner with a button shows); the send
// gets no answer. A guru, not an admin: admin pages are covered under 500 px. With L9_SHOT_DIR set, each size is also saved.
const WIDTHS = [320, 390, 1024, 1440];

test('L9: banner antrean presensi tidak membuat halaman bergeser mendatar', async ({ page, browser }) => {
  const { schoolId, inviteUrl, email } = createSchool('SD Negeri Antrean E2E', 'sd');
  await onboardAdmin(page, inviteUrl, email);
  const guruEmail = `e2e-guru-${randomUUID()}@test.local`;
  const invited = await page.request.post('/api/v1/school/invitations', {
    headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() },
    data: { name: 'Pak Guru Antrean', email: guruEmail, role: 'guru' },
  });
  expect(invited.ok()).toBe(true);

  const context = await browser.newContext({ baseURL: WEB_URL, locale: 'id-ID' });
  const guru = await context.newPage();
  await acceptInvite(guru, ((await invited.json()) as { inviteUrl: string }).inviteUrl, guruEmail);
  await guru.route('**/api/v1/sessions/*/sync', (route) => route.abort('internetdisconnected'));
  await guru.goto('/hari-ini');
  await expect(guru.getByRole('heading', { level: 1 })).toBeVisible();
  await queueTwoSessions(guru, schoolId);

  const banner = guru.getByRole('complementary', { name: 'Menunggu dikirim' });
  await expect(banner.getByRole('button', { name: 'Kirim sekarang' })).toBeVisible();
  await expect(banner.getByRole('button', { name: 'Coba lagi' })).toBeVisible();
  for (const scheme of ['light', 'dark'] as const) {
    await guru.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    for (const width of WIDTHS) {
      await guru.setViewportSize({ width, height: 844 });
      // Colours ease between themes and the frame changes with the width: let both settle.
      await guru.waitForTimeout(400);
      const { page: scrolled, edge } = await banner.evaluate((el) => ({
        page: document.documentElement.scrollWidth,
        edge: Math.max(el.getBoundingClientRect().right, ...[...el.querySelectorAll('button')].map((b) => b.getBoundingClientRect().right)),
      }));
      expect.soft(scrolled, `lebar halaman pada ${width} (${scheme})`).toBeLessThanOrEqual(width);
      expect.soft(edge, `tepi kanan banner pada ${width} (${scheme})`).toBeLessThanOrEqual(width);
      if (process.env.L9_SHOT_DIR) await guru.screenshot({ path: `${process.env.L9_SHOT_DIR}/l9-${width}-${scheme}.png` });
    }
  }
  await context.close();
});
