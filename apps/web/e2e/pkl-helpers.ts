import { expect, type Browser, type Page } from '@playwright/test';
import path from 'node:path';
import { DAPODIK_FIXTURES } from './env';
import { createSchool, onboardAdmin } from './helpers';

export const DUDI = { latitude: -6.2383, longitude: 106.9756 };
// About 900 m north of the DUDI gate: outside the 150 m radius.
export const FAR = { latitude: -6.2302, longitude: 106.9756 };

/** The student's own login number, as staff type it on /siswa/kontak. */
export async function setStudentPhone(page: Page, student: string, phone: string) {
  await page.goto('/siswa');
  await page.getByRole('link', { name: `Kontak WhatsApp ${student}` }).click();
  await page.getByRole('textbox', { name: /^WhatsApp siswa/ }).fill(phone);
  await page.getByRole('button', { name: 'Simpan kontak' }).click();
  await expect(page.getByText('Kontak tersimpan.')).toBeVisible();
}

/** A phone at a given place: geolocation granted, the browser reports that point. */
export async function phoneAt(browser: Browser, point: { latitude: number; longitude: number }): Promise<Page> {
  const context = await browser.newContext({ geolocation: { ...point, accuracy: 15 }, permissions: ['geolocation'] });
  return context.newPage();
}

/** Today's opening time so that a check-in now is on time: half an hour from now (school clock). */
export function openingSoon(): { day: string; startsAt: string; late: boolean } {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(Date.now() + 30 * 60_000));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const day = { Mon: 'Sen', Tue: 'Sel', Wed: 'Rab', Thu: 'Kam', Fri: 'Jum', Sat: 'Sab', Sun: 'Min' }[get('weekday')] ?? 'Sen';
  const startsAt = `${get('hour')}:${get('minute')}`;
  // Past 23.29 the opening would wrap to tomorrow: open at midnight instead, so the check-in is late (T).
  return startsAt < '00:30' ? { day, startsAt: '00:00', late: true } : { day, startsAt, late: false };
}

/** A new SMK with the demo students imported; `page` is left signed in as its admin. Returns the school's id. */
export async function createSchoolWithStudents(page: Page) {
  const { schoolId, inviteUrl, email } = createSchool('SMK Golden E2E', 'smk');
  await onboardAdmin(page, inviteUrl, email);
  await page.goto('/import');
  await page.getByLabel('Berkas Daftar Peserta Didik (.xlsx)').setInputFiles(path.join(DAPODIK_FIXTURES, 'daftar-pd-awal.xlsx'));
  await page.getByRole('button', { name: 'Unggah dan periksa' }).click();
  await page.getByRole('button', { name: 'Terapkan 10 perubahan' }).click({ timeout: 60_000 });
  await expect(page.getByText(/Data siswa sudah masuk ke tahun ajaran/)).toBeVisible();
  return schoolId;
}
