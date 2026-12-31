import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { choose, otpLogin, pickDate, randomDigits } from './helpers';
import { createSchoolWithStudents, DUDI, openingSoon, phoneAt, setStudentPhone } from './pkl-helpers';

// SEC-01 round 3, BUG-1: the reply of a confirmation is lost, then a student moves to another supervisor. The stored answer
// may not be replayed any more (404), so the page has to read the list again and use a new key.
const SHOTS = process.env.DUDI_SHOT_DIR;
const STUDENTS = ['ADITYA PRATAMA', 'BUNGA LESTARI', 'CANDRA KIRANA'];

async function checkIn(browser: Browser, phone: string) {
  const page = await phoneAt(browser, DUDI);
  await otpLogin(page, phone, '/portal/pkl');
  await page.getByRole('button', { name: 'Absen datang sekarang' }).click();
  await expect(page.getByRole('status').filter({ hasText: /^Datang/ })).toBeVisible();
  await page.context().close();
}

async function check(page: Page, name: string) {
  const size = page.viewportSize()!;
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.waitForTimeout(500);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => `${v.id} ${v.nodes[0]?.target.join(' ')}`), `${name} ${scheme}`).toEqual([]);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${width}-${scheme}.png`, fullPage: true });
    }
  }
  await page.emulateMedia({ colorScheme: null, reducedMotion: null });
  await page.setViewportSize(size);
}

test('pembimbing industri: balasan konfirmasi hilang lalu satu siswa dialihkan, sisanya tetap bisa dikonfirmasi', async ({ page, browser }) => {
  test.slow();
  const schoolId = await createSchoolWithStudents(page);
  const phones = STUDENTS.map(() => `0813${randomDigits(8)}`);
  const mentor = `0814${randomDigits(8)}`;
  for (const [i, name] of STUDENTS.entries()) await setStudentPhone(page, name, phones[i]!);

  const opening = openingSoon();
  await page.goto('/pkl');
  await page.getByRole('link', { name: 'Tempat PKL (DUDI)' }).click();
  await page.getByRole('button', { name: 'Tambah DUDI' }).click();
  await page.getByLabel('Nama DUDI').fill('PT Maju Jaya');
  await page.getByLabel('Alamat').fill('Jl. Industri 12, Bekasi');
  await page.getByLabel('Titik lokasi').fill(`${DUDI.latitude}, ${DUDI.longitude}`);
  const today = page.getByRole('checkbox', { name: opening.day, exact: true });
  if (!(await today.isChecked())) await today.check();
  await pickDate(page.getByLabel(`Mulai ${opening.day}`), opening.startsAt);
  await pickDate(page.getByLabel(`Selesai ${opening.day}`), '23:59');
  await page.getByRole('button', { name: 'Simpan DUDI' }).click();
  await expect(page.getByRole('row', { name: /PT Maju Jaya/ })).toBeVisible();

  await page.goto('/pkl/penempatan');
  await choose(page.getByRole('combobox', { name: 'DUDI', exact: true }), { label: 'PT Maju Jaya' });
  for (const name of STUDENTS) {
    await page.getByLabel('Cari siswa').fill(name.split(' ')[0]!);
    await page.getByRole('button', { name: new RegExp(`^\\+ ${name}`) }).click();
  }
  await pickDate(page.getByLabel('Selesai'), new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10));
  await choose(page.getByLabel('Guru pembimbing'), { label: 'Admin E2E' });
  await page.getByLabel('Nama pembimbing industri (boleh nanti)').fill('Pak Hendra');
  await page.getByLabel('Nomor WhatsApp pembimbing industri').fill(mentor);
  await page.getByRole('button', { name: 'Tempatkan 3 siswa' }).click();
  await expect(page).toHaveURL(/\/pkl$/);

  await checkIn(browser, phones[0]!);
  await checkIn(browser, phones[1]!);

  const hendra = await (await browser.newContext()).newPage();
  await otpLogin(hendra, mentor, '/dudi');
  const keys: string[] = [];
  let lost = false;
  await hendra.route('**/api/v1/pkl/checkins/confirm', async (route) => {
    keys.push(route.request().headers()['idempotency-key'] ?? '');
    if (lost) return route.fallback();
    lost = true;
    await route.fetch(); // the server confirms both, the answer never arrives
    await route.abort('connectionreset');
  });
  await hendra.getByRole('button', { name: 'Konfirmasi 2 siswa hadir' }).click();
  await expect(hendra.getByRole('alert').filter({ hasText: 'Belum terkirim' })).toBeVisible();

  // Bunga moves to another supervisor, and Candra checks in.
  const list = await page.request.get('/api/v1/pkl/placements', { headers: { 'x-school-id': schoolId } });
  const bunga = ((await list.json()) as { items: { id: string; student: { name: string } }[] }).items.find((p) => p.student.name === 'BUNGA LESTARI')!;
  const moved = await page.request.patch(`/api/v1/pkl/placements/${bunga.id}`, {
    headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() },
    data: { industryMentor: { name: 'Bu Sari', phoneNumber: `+62815${randomDigits(8)}` } },
  });
  expect(moved.ok()).toBe(true);
  await checkIn(browser, phones[2]!);

  // Same key, because the first result was unknown: the server now refuses to replay it.
  await hendra.getByRole('button', { name: 'Konfirmasi 2 siswa hadir' }).click();
  await expect(hendra.getByText('Daftar siswa bimbingan sudah berubah.')).toBeVisible();
  const students = hendra.getByRole('list', { name: 'Siswa PKL' });
  await expect(students.getByRole('listitem', { name: 'BUNGA LESTARI' })).toHaveCount(0);
  await check(hendra, 'dudi-berubah');
  await hendra.getByRole('button', { name: 'Konfirmasi 1 siswa hadir' }).click();
  await expect(hendra.getByRole('button', { name: /^Konfirmasi/ })).toHaveCount(0);
  await expect(students.getByRole('listitem', { name: 'CANDRA KIRANA' })).toContainText(/Hadir|Terlambat/);
  expect(keys).toHaveLength(3);
  expect(keys[1]).toBe(keys[0]);
  expect(keys[2]).not.toBe(keys[1]);
});
