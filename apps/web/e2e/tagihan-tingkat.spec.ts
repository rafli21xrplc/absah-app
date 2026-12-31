import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { DAPODIK_FIXTURES } from './env';
import { createSchool, issueInvoice, onboardAdmin } from './helpers';

// HARGA-02: the invoice shows the tariff by tier; an invoice issued at one price keeps its own formula.
const SHOTS = process.env.TAGIHAN_SHOT_DIR;
const thisMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit' }).format(new Date());

/** Screenshots at the narrowest admin width and laptop width, and axe in both themes. */
async function check(page: Page, name: string) {
  const size = page.viewportSize()!;
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => v.id), `${name} ${scheme}`).toEqual([]);
    // 500: below it the admin area is closed (a standing decision for pm), so 390 would only show that notice.
    for (const width of [500, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} ${width}`).toBeLessThanOrEqual(0);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${width}-${scheme}.png`, fullPage: true });
    }
  }
  await page.emulateMedia({ colorScheme: null, reducedMotion: null });
  await page.setViewportSize(size);
}

/** Answers the invoice detail with the real one plus these fields (a size of school e2e cannot import). */
async function answerWith(page: Page, id: string, fields: object) {
  await page.route(`**/api/v1/billing/invoices/${id}`, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...((await response.json()) as object), ...fields } });
  });
  await page.reload();
}

test('rincian tagihan: tabel tingkat, hari libur, dan faktur lama dengan rumusnya sendiri', async ({ page }) => {
  test.slow();
  const { schoolId, inviteUrl, email } = createSchool('SMP Tarif E2E', 'smp');
  await onboardAdmin(page, inviteUrl, email);
  await page.goto('/import');
  await page.getByLabel('Berkas Daftar Peserta Didik (.xlsx)').setInputFiles(path.join(DAPODIK_FIXTURES, 'daftar-pd-awal.xlsx'));
  await page.getByRole('button', { name: 'Unggah dan periksa' }).click();
  await page.getByRole('button', { name: 'Terapkan 10 perubahan' }).click({ timeout: 60_000 });
  await expect(page.getByText(/Data siswa sudah masuk ke tahun ajaran/)).toBeVisible();
  issueInvoice(schoolId, thisMonth());

  await page.goto('/tagihan');
  await expect(page.getByText('Rp2.500 per siswa per bulan untuk siswa ke-1 sampai 300, Rp2.000 untuk ke-301 sampai 600, Rp1.500 di atas 600.')).toBeVisible();
  await expect(page.getByText(/Rp5\.000/)).toHaveCount(0);
  await check(page, 'daftar');

  // From the list, one tap to the calculation.
  await page.getByRole('row').filter({ hasText: 'Belum dibayar' }).getByRole('link').click();
  const tiers = page.getByRole('table', { name: 'Rincian per tingkat' });
  await expect(tiers.getByRole('row').filter({ hasText: 'Siswa 1–300' })).toContainText('Rp2.500');
  await expect(tiers.getByRole('row')).toHaveCount(2);
  await expect(page.getByText('Dibulatkan di total.', { exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Porsi' })).toBeVisible();
  await check(page, 'satu-tingkat');

  const id = page.url().split('/').at(-1)!;
  await answerWith(page, id, {
    total: 987_097,
    daysInMonth: 31,
    exemptDays: 14,
    studentCount: 900,
    billedDays: 15_300,
    tiers: [
      { from: 1, upTo: 300, price: 2500, students: '300.0000', amount: '750000.0000' },
      { from: 301, upTo: 600, price: 2000, students: '300.0000', amount: '600000.0000' },
      { from: 601, upTo: null, price: 1500, students: '300.0000', amount: '450000.0000' },
    ],
  });
  await expect(tiers.getByRole('row')).toHaveCount(4);
  await expect(tiers.getByRole('row').filter({ hasText: 'Siswa 601 ke atas' })).toContainText('Rp450.000');
  await expect(page.getByText('Dikali 17/31 hari karena 14 hari libur akhir tahun tidak ditagih. Dibulatkan di total.')).toBeVisible();
  await check(page, 'tiga-tingkat');

  await page.unroute(`**/api/v1/billing/invoices/${id}`);
  await answerWith(page, id, { tiers: null, unitPrice: 5000, total: 50_000, billedDays: 310, daysInMonth: 31, exemptDays: 0 });
  await expect(page.getByText('Rp5.000 × 310 hari-siswa ÷ 31 hari. Dibulatkan di total.')).toBeVisible();
  await expect(tiers).toHaveCount(0);
  await check(page, 'faktur-lama');
});
