import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { DAPODIK_FIXTURES, KIOSK_URL } from './env';
import { cardToken, createSchool, gateFixture, onboardAdmin, type GateFixture } from './helpers';

/** Late after 07.00 (no jam pelajaran in this school), by the Jakarta clock. */
const arrivalLabel = (ms: number) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms) <= '07:00' ? 'Hadir' : 'Terlambat';

/** A USB scanner types the QR text and Enter; the kiosk makes no difference with the camera. */
async function scan(kiosk: Page, card: GateFixture['cards'][number]) {
  const now = await kiosk.evaluate(() => Date.now());
  await kiosk.keyboard.type(cardToken(card, now));
  await kiosk.keyboard.press('Enter');
  return now;
}

test('Kios offline satu jam lalu online: setiap scan tercatat tepat sekali; piket mencatat manual', async ({ page, browser }) => {
  const { schoolId, inviteUrl, email } = createSchool('SMP Gerbang E2E', 'smp');
  await onboardAdmin(page, inviteUrl, email);
  await page.goto('/import');
  await page.getByLabel('Berkas Daftar Peserta Didik (.xlsx)').setInputFiles(path.join(DAPODIK_FIXTURES, 'daftar-pd-awal.xlsx'));
  await page.getByRole('button', { name: 'Unggah dan periksa' }).click();
  await page.getByRole('button', { name: 'Terapkan 10 perubahan' }).click({ timeout: 60_000 });
  await expect(page.getByText(/Data siswa sudah masuk ke tahun ajaran/)).toBeVisible();
  const enabled = await page.request.put('/api/v1/school/capabilities', {
    headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() },
    data: { values: { 'gate.enabled': true } },
  });
  expect(enabled.ok()).toBe(true);
  // Students activate their cards on their phones (test phones with today's device keys).
  const { cards } = gateFixture(schoolId);
  const [first, second, third] = cards;
  if (!first || !second || !third) throw new Error('fixture has too few cards');

  // The admin makes a one-time pairing code; the gate tablet uses it.
  await page.goto('/gerbang');
  await page.getByRole('link', { name: 'Atur alat scan' }).click();
  await page.getByRole('button', { name: 'Buat kode sambung' }).click();
  await expect(page.getByRole('img', { name: 'QR kode sambung alat scan' })).toBeVisible();
  const pairingCode = (await page.getByTestId('pairing-code').textContent())?.trim() ?? '';

  // Service workers blocked so page.route sees the kiosk's API calls.
  const kioskContext = await browser.newContext({ serviceWorkers: 'block' });
  const kiosk = await kioskContext.newPage();
  await kiosk.clock.install();
  await kiosk.goto(KIOSK_URL);
  await kiosk.getByLabel('Kode sambung').fill(pairingCode);
  await kiosk.getByLabel('Nama alat (contoh: Gerbang depan)').fill('Gerbang depan');
  // The admin's list knows the kiosk only from its heartbeat: let the first one land before the network drops.
  const heartbeat = kiosk.waitForResponse((r) => r.url().endsWith('/kiosk/heartbeat') && r.request().method() === 'POST');
  await kiosk.getByRole('button', { name: 'Hubungkan', exact: true }).click();
  const status = kiosk.getByTestId('kiosk-status');
  await expect(status).toHaveText('Tersambung');
  await heartbeat;

  // The network drops. The kiosk still answers every scan from its morning download.
  await kioskContext.setOffline(true);
  const feedback = kiosk.getByTestId('kiosk-feedback');
  for (const card of [first, second, third]) {
    const at = await scan(kiosk, card);
    await expect(feedback).toContainText(arrivalLabel(at));
  }
  await kiosk.clock.fastForward(6_000);
  await scan(kiosk, first);
  await expect(feedback).toContainText('Sudah tercatat');
  await expect(status).toHaveText('Tanpa internet · 4 belum terkirim');

  // An hour without network: the queue waits.
  await kiosk.clock.fastForward('01:00:00');
  await expect(status).toContainText('4 belum terkirim');

  // Back online. The first answer is lost after the server stored the batch; the resend must not double.
  let lost = false;
  await kiosk.route('**/api/v1/kiosk/scans', async (route) => {
    if (lost) return route.continue();
    lost = true;
    await route.fetch();
    await route.abort('connectionreset');
  });
  // The resend comes on the next sync tick, which is skipped while this one is still running: wait until it has failed.
  const dropped = kiosk.waitForEvent('requestfailed', (r) => r.url().endsWith('/kiosk/scans'));
  await kioskContext.setOffline(false);
  await expect.poll(() => lost).toBe(true);
  await dropped;
  await kiosk.clock.fastForward(16_000);
  await expect(status).toHaveText('Tersambung');

  await page.goto('/gerbang');
  const summary = page.getByRole('list', { name: 'Ringkasan' });
  await expect(summary.getByRole('region', { name: 'Sudah datang' })).toContainText(/Sudah datang\s*3\s*dari/);
  await expect(summary.getByRole('region', { name: 'Belum datang' })).toContainText(new RegExp(`Belum datang\\s*${cards.length - 3}\\s*siswa`));

  // A student without a phone: piket records the arrival with a reason.
  // A table row from 1280 px, a list item below it: only one of the two is in the accessibility tree.
  const someone = page.getByRole('row', { name: /^Belum datang / }).or(page.getByRole('listitem', { name: /^Belum datang / })).first();
  await someone.getByRole('button', { name: 'Catat datang' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Alasan tanpa kartu').fill('HP orang tua tertinggal');
  await dialog.getByRole('button', { name: 'Simpan kedatangan' }).click();
  await expect(page.getByText(/tercatat datang pukul/)).toBeVisible();
  await expect(summary.getByRole('region', { name: 'Sudah datang' })).toContainText(/Sudah datang\s*4\s*dari/);

  // The admin sees the kiosk online with an empty queue, then revokes it: the kiosk asks for pairing.
  await page.goto('/gerbang/kios');
  const row = page.getByRole('listitem', { name: 'Alat scan Gerbang depan' });
  await expect(row).toContainText('Tersambung');
  await expect(row).not.toContainText('belum terkirim');
  await row.getByRole('button', { name: 'Putuskan' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Ya, putuskan' }).click();
  // The notice comes with the server's answer. The row alone proves nothing: the open dialog hides the whole page from
  // the accessibility tree, so the row is "gone" before the kiosk is revoked, and the heartbeat below would still be let in.
  await expect(page.getByText('Alat scan "Gerbang depan" diputus.')).toBeVisible();
  await expect(row).toHaveCount(0);
  // An idle kiosk hears of it at its next heartbeat, once a minute.
  await kiosk.clock.fastForward(61_000);
  await expect(kiosk.getByRole('heading', { name: 'Hubungkan alat scan' })).toBeVisible();
  await expect(kiosk.getByText('Sambungan alat ini diputus oleh admin.')).toBeVisible();
  await kioskContext.close();
});
