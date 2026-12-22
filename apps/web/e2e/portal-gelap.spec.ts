import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { createSchool, onboardAdmin } from './helpers';

// P9 (UIX-02-verifikasi): the parent portal read badly in the dark theme on a phone, because its own CSS used colour names that
// do not exist and fell back to white and grey. Here the admin of a real school is given the orang_tua role in /me/context and
// the portal's own data is answered, so the pages draw as a parent sees them; axe measures the contrast, dark and light.
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const STUDENT = uid(1);
const PAGES = [
  { path: '/portal/preferensi', heading: 'Pesan WhatsApp' },
  { path: '/portal/penjemput', heading: 'Penjemput anak' },
] as const;

for (const scheme of ['dark', 'light'] as const) {
  test(`portal orang tua di HP 390 px terbaca (${scheme}): axe color-contrast 0 di preferensi dan penjemput`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme });
    const { inviteUrl, email } = createSchool(`SMP Portal ${scheme} E2E`, 'smp');
    await onboardAdmin(page, inviteUrl, email);

    await page.route('**/api/v1/me/context', async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as { schools: { roles: string[] }[]; active?: { roles: string[]; capabilities: Record<string, unknown> } };
      for (const school of body.schools) school.roles = ['orang_tua'];
      if (body.active) {
        body.active.roles = ['orang_tua'];
        body.active.capabilities['gate.pickup'] = true;
      }
      await route.fulfill({ response, json: body });
    });
    const child = {
      studentId: STUDENT,
      enrollmentId: uid(2),
      name: 'Aditya',
      className: 'VII A',
      today: { date: '2026-12-19', status: 'H', arrivedAt: null },
      days: [],
      counts: { H: 1, S: 0, I: 0, A: 0, T: 0 },
    };
    await page.route(/\/api\/v1\/portal\/attendance/, (route) => route.fulfill({ json: { items: [child] } }));
    await page.route('**/api/v1/portal/notification-preferences', (route) => route.fulfill({ json: { phone: '+62812****7890', mutedTypes: [], noLateMessages: false } }));
    await page.route(`**/api/v1/students/${STUDENT}/pickup-guardians`, (route) =>
      route.fulfill({
        json: {
          items: [
            {
              id: uid(3),
              studentId: STUDENT,
              studentName: 'Aditya',
              className: 'VII A',
              name: 'Pak Budi',
              relation: 'paman',
              phone: '+62812****1111',
              status: 'pending',
              validUntil: null,
              hasPhoto: true,
              registeredAt: '2026-12-18T07:00:00.000+00:00',
              decidedAt: null,
            },
          ],
        },
      }),
    );

    await page.setViewportSize({ width: 390, height: 844 });
    const report: Record<string, string[]> = {};
    for (const { path, heading } of PAGES) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await expect(page.getByText(path.endsWith('preferensi') ? 'Pesan yang ingin saya terima' : 'Pak Budi').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      if (process.env.M2_SHOT_DIR) await page.screenshot({ path: `${process.env.M2_SHOT_DIR}/${path.split('/').at(-1)}-hp-${scheme}.png` });
      const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      const found = violations.map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(' | ')} (${v.nodes.length})`);
      if (found.length > 0) report[path] = found;
    }
    expect(report).toEqual({});
  });
}
