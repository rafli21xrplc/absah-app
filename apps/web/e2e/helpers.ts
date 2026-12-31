import { expect, type Locator, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { API_ENV, API_SERVER_DIR } from './env';

/** Creates a school with an admin invitation through absah-api's ops CLI (school:create). */
export function createSchool(name: string, level?: 'sd' | 'smp' | 'sma' | 'smk'): { schoolId: string; inviteUrl: string; email: string } {
  return createSchoolFor(name, `e2e-${randomUUID()}@test.local`, level);
}

/** A school whose first admin is this email, which may already have an account elsewhere. */
export function createSchoolFor(name: string, email: string, level?: 'sd' | 'smp' | 'sma' | 'smk'): { schoolId: string; inviteUrl: string; email: string } {
  const out = execFileSync(
    'pnpm',
    ['-s', 'school:create', '--name', name, '--admin-name', 'Admin E2E', '--admin-email', email, '--json', ...(level ? ['--level', level] : [])],
    { cwd: API_SERVER_DIR, env: { ...process.env, ...API_ENV }, encoding: 'utf8' },
  );
  const result = JSON.parse(out.trim().split('\n').at(-1) ?? '{}') as { schoolId: string; inviteUrl: string };
  return { ...result, email };
}

/** Today's attendance sessions now, instead of waiting for the 05.00 job (forced: works on weekends). */
export function generateSessions(schoolId: string): void {
  execFileSync('pnpm', ['-s', 'attendance:generate', '--school', schoolId, '--force', '--json'], {
    cwd: API_SERVER_DIR,
    env: { ...process.env, ...API_ENV },
    encoding: 'utf8',
  });
}

/** Opens a release flag for one school, as the Absah team does (absah-api `release:flag`). */
export function releaseFlag(schoolId: string, flag: string): void {
  execFileSync('pnpm', ['-s', 'release:flag', '--flag', flag, '--school', schoolId], {
    cwd: API_SERVER_DIR,
    env: { ...process.env, ...API_ENV },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}

/** Issues one month's Absah invoice now (absah-api `billing:issue`, instead of waiting for the 1st). */
export function issueInvoice(schoolId: string, month: string): void {
  execFileSync('pnpm', ['-s', 'billing:issue', '--school', schoolId, '--month', month], {
    cwd: API_SERVER_DIR,
    env: { ...process.env, ...API_ENV },
    encoding: 'utf8',
  });
}

/**
 * What the fake gateway posts when the money of a payment arrives: absah-api FakePaymentProvider
 * (charge ref "fake-<payment id>", x-absah-signature = sha256 HMAC of the raw body).
 */
export function fakeGatewayPaid(paymentId: string, amount: number): { body: string; headers: Record<string, string> } {
  const body = JSON.stringify({ events: [{ providerRef: `fake-${paymentId}`, providerTxnId: `e2e-${paymentId}`, status: 'paid', amount, at: new Date().toISOString() }] });
  const signature = `sha256=${createHmac('sha256', API_ENV.PAYMENT_WEBHOOK_SECRET ?? '').update(body).digest('hex')}`;
  return { body, headers: { 'content-type': 'application/json', 'x-absah-signature': signature } };
}

function base32Decode(input: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const char of input.replace(/=+$/, '').toUpperCase()) {
    const value = alphabet.indexOf(char);
    if (value === -1) throw new Error('invalid base32');
    bits += value.toString(2).padStart(5, '0');
  }
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((b) => parseInt(b, 2)));
}

/** RFC 6238 TOTP (SHA-1, 30 s, 6 digits), what an authenticator app computes from the shown key. */
export function totp(secret: string, now = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const hmac = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0xf;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, '0');
}

export const randomDigits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');

export const PASSWORD = 'kata-sandi-e2e-123';

/** Invitation -> password -> sign in -> TOTP enrollment -> lands in the wizard. */
/** Accepts an email invitation and signs in (staff without TOTP land in their workspace). */
export async function acceptInvite(page: Page, inviteUrl: string, email: string) {
  await page.goto(inviteUrl);
  await page.getByLabel('Buat kata sandi').fill(PASSWORD);
  await page.getByRole('button', { name: 'Terima undangan' }).click();
  await page.getByRole('link', { name: 'Masuk sekarang' }).click();

  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Kata sandi').fill(PASSWORD);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  // Signed in once the app leaves /masuk (a page opened earlier would race the session cookie).
  await page.waitForURL((url) => !url.pathname.startsWith('/masuk'));
}

export async function onboardAdmin(page: Page, inviteUrl: string, email: string) {
  await acceptInvite(page, inviteUrl, email);

  // Admins must enroll TOTP before acting in a school.
  await expect(page).toHaveURL(/\/keamanan\/dua-langkah$/);
  await page.getByLabel('Kata sandi Anda').fill(PASSWORD);
  await page.getByRole('button', { name: 'Lanjut' }).click();
  const secret = (await page.getByTestId('totp-secret').textContent())?.trim() ?? '';
  await page.getByLabel('Kode 6 angka dari aplikasi').fill(totp(secret));
  await page.getByRole('button', { name: 'Aktifkan' }).click();

  await expect(page).toHaveURL(/\/setup$/);
  return secret;
}


export interface GateFixture {
  timezone: string;
  schoolDate: string;
  cards: { cardId: string; deviceId: string; deviceKey: string; studentId: string }[];
}

/**
 * Bound test phones for every active student (absah-api `gate:load-fixture`, dev only), with today's
 * device keys: what a real phone receives when its holder activates the card.
 */
export function gateFixture(schoolId: string): GateFixture {
  const out = execFileSync('pnpm', ['-s', 'gate:load-fixture', '--school', schoolId], {
    cwd: API_SERVER_DIR,
    env: { ...process.env, ...API_ENV },
    encoding: 'utf8',
  });
  return JSON.parse(out.trim().split('\n').at(-1) ?? '{}') as GateFixture;
}

const uuidBytes = (uuid: string) => Buffer.from(uuid.replace(/-/g, ''), 'hex');

/** The QR text of a card at `ms`, as the phone makes it (@absah/contracts gate/card-token.ts, format A1). */
export function cardToken(card: GateFixture['cards'][number], ms: number): string {
  const window = Math.floor(ms / 1000 / 30);
  const mac = createHmac('sha256', Buffer.from(card.deviceKey, 'base64url')).update(`${card.cardId}:${window}`).digest().subarray(0, 16);
  return ['A1', Buffer.concat([uuidBytes(card.cardId), uuidBytes(card.deviceId)]).toString('base64url'), window.toString(36), mac.toString('base64url')].join('.');
}

/**
 * The action link of the school's newest WhatsApp message (absah-api `notify:last-link`, dev only):
 * what the parent would tap. The fake sender keeps messages inside the worker process.
 */
export function lastActionLink(schoolId: string): string | null {
  const out = execFileSync('pnpm', ['-s', 'notify:last-link', '--school', schoolId], {
    cwd: API_SERVER_DIR,
    env: { ...process.env, ...API_ENV },
    encoding: 'utf8',
  });
  const result = JSON.parse(out.trim().split('\n').at(-1) ?? 'null') as { link: string | null } | null;
  return result?.link ?? null;
}

/** The school's newest WhatsApp message (template and action link), like lastActionLink. */
export function lastMessage(schoolId: string): { templateCode: string; link: string | null } | null {
  const out = execFileSync('pnpm', ['-s', 'notify:last-link', '--school', schoolId], {
    cwd: API_SERVER_DIR,
    env: { ...process.env, ...API_ENV },
    encoding: 'utf8',
  });
  return JSON.parse(out.trim().split('\n').at(-1) ?? 'null') as { templateCode: string; link: string | null } | null;
}

/** The newest WhatsApp login code for a number (absah-api `auth:last-otp`, dev only). */
export function lastOtp(phoneE164: string): string | null {
  const out = execFileSync('pnpm', ['-s', 'auth:last-otp', '--phone', phoneE164], {
    cwd: API_SERVER_DIR,
    env: { ...process.env, ...API_ENV },
    encoding: 'utf8',
  });
  return (JSON.parse(out.trim().split('\n').at(-1) ?? '{}') as { code: string | null }).code;
}

/** A parent or student logs in with WhatsApp OTP (number as typed, 08...) and lands on `next`. */
export async function otpLogin(page: Page, localPhone: string, next: string) {
  await page.goto(`/masuk/hp?lanjut=${encodeURIComponent(next)}`);
  await page.getByLabel('Nomor WhatsApp').fill(localPhone);
  await page.getByRole('button', { name: 'Kirim kode' }).click();
  await expect(page.getByLabel('Kode dari WhatsApp')).toBeVisible();
  const code = lastOtp(`+62${localPhone.replace(/^0/, '')}`);
  if (!code) throw new Error('no login code');
  // The six boxes send themselves on the last digit: there is no button to press.
  await page.getByLabel('Kode dari WhatsApp').fill(code);
  await page.waitForURL((url) => url.pathname === next);
}

/** A 1x1 PNG: a photo for file inputs (the web turns it into a JPEG before upload). */
export const TINY_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

export type AbsentStatus = 'Telat' | 'Izin' | 'Sakit' | 'Alpa';
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Opens a student's choice sheet and taps one reason: two taps, as a teacher does. */
export async function pickStatus(page: Page, name: string, status: AbsentStatus | 'Hadir'): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${escapeRe(name)}: `) }).click();
  const sheet = page.getByRole('dialog', { name: `Pilih kehadiran untuk ${name}` });
  await sheet.getByRole('button', { name: new RegExp(`^${status}:`) }).click();
  await sheet.waitFor({ state: 'hidden' });
}

/** "Semua hadir" (or "Sisanya hadir") when there is anyone left to mark, then the named exceptions. Nothing is sent. */
export async function markStudents(page: Page, exceptions: { name: string; status: AbsentStatus }[] = []): Promise<void> {
  const rest = page.getByRole('button', { name: /^(Semua hadir|Sisanya hadir)/ });
  await page.getByRole('button', { name: /: (Belum diisi|Hadir|Telat|Izin|Sakit|Alpa)\. Ketuk untuk mengubah\.$/ }).first().waitFor();
  if (await rest.count()) await rest.click();
  for (const e of exceptions) await pickStatus(page, e.name, e.status);
}

/**
 * From a complete screen: "Periksa dan kirim", then "Kirim presensi" in the check sheet. Without signal the same two taps are
 * "Simpan presensi di HP" and "Simpan di HP" (U5). Does not wait for the answer.
 */
export async function sendReview(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^(Periksa dan kirim|Simpan presensi di HP)$/ }).click();
  await page.getByRole('dialog', { name: 'Periksa sebelum kirim' }).getByRole('button', { name: /^(Kirim presensi|Simpan di HP)$/ }).click();
}

/** Fills the open session the way a teacher does, sends it, and waits for "Presensi X terkirim". */
export async function fillSession(page: Page, exceptions: { name: string; status: AbsentStatus }[] = []): Promise<void> {
  await markStudents(page, exceptions);
  await sendReview(page);
  await page.getByRole('heading', { name: /^Presensi .+ terkirim$/ }).waitFor();
}

/**
 * Picks an option in a dropdown. A phone shows the browser's <select>; a laptop shows a popover button (role combobox) with the
 * real <select> kept beside it as the form control. Either way the pick goes through that <select>, so one call serves both.
 * The popover itself is clicked by hand in popover.spec.ts.
 */
export async function choose(control: Locator, option: string | { label?: string; index?: number; value?: string }) {
  // Resolved at action time: on a laptop the native select is swapped for the popover button a moment after the page loads.
  await control.locator('xpath=self::select | preceding-sibling::select | following-sibling::select').first().selectOption(option);
}

/**
 * Fills a date, month or time box (DateInput). A phone shows the browser's <input>; a laptop shows a button that opens a
 * calendar in a popover, with the real <input> kept beside it as the form control. Either way the value goes through that
 * <input>, so one call serves both. The calendar itself is clicked in packages/ui date-input.test.tsx.
 */
export async function pickDate(control: Locator, value: string) {
  await dateField(control).fill(value);
}

/** The real <input> behind a DateInput (itself on a phone), for reading its value. */
export function dateField(control: Locator): Locator {
  return control.locator('xpath=self::input | following-sibling::input').first();
}

/**
 * One izin on /izin. The page draws a table from 1280 px up and a list of cards under it, both named "Izin <siswa>", so a spec
 * on a laptop and one on a phone read the same record.
 */
export function izinEntry(page: Page, student: string): Locator {
  return page.getByRole('row', { name: `Izin ${student}` }).or(page.getByRole('listitem', { name: `Izin ${student}` }));
}

/**
 * One rombel on /rekap: a table row from 1024 px up, a card of the "Rekap per rombel" list under it. The card's link is named
 * "Rekap <rombel>", which the table's link (the rombel's name) contains, so `getByRole('link', { name: rombel })` opens either.
 */
export function rekapRombel(page: Page, rombel: string): Locator {
  const card = page
    .getByRole('list', { name: 'Rekap per rombel' })
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: `Rekap ${rombel}` }) });
  return page.getByRole('row', { name: new RegExp(`^${rombel}`) }).or(card);
}

/**
 * v4: at most one yellow (stabilo) thing shows on a screen, buttons and markers alike: anything visible filled with the
 * `stabilo` token counts. A soft expect, so one run lists every screen that breaks it.
 */
export async function expectOneYellow(page: Page, screen: string) {
  const yellow = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.background = 'var(--stabilo)';
    const stabilo = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible' && getComputedStyle(el).backgroundColor === stabilo)
      .map((el) => el.textContent?.trim().slice(0, 30) || el.tagName);
  });
  expect.soft(yellow.length, `kuning di ${screen}: ${yellow.join(' | ')}`).toBeLessThanOrEqual(1);
}

/**
 * Puts one waiting and one refused presensi straight into the phone's queue (IndexedDB) of the signed-in user, as if filled
 * without signal. Block the sync route first, or the send is tried at once.
 */
export async function queueTwoSessions(page: Page, schoolId: string) {
  await page.evaluate(async (school) => {
    const me = (await (await fetch('/api/v1/me/context')).json()) as { user: { id: string } };
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('absah-staff-offline');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction('queue', 'readwrite');
    const item = (sessionId: string, title: string) => ({
      id: `${me.user.id}:${sessionId}`,
      userId: me.user.id,
      schoolId: school,
      sessionId,
      title,
      exceptions: [],
      capturedAt: new Date().toISOString(),
      idempotencyKey: crypto.randomUUID(),
    });
    tx.objectStore('queue').put(item(crypto.randomUUID(), 'VII A'));
    tx.objectStore('queue').put({ ...item(crypto.randomUUID(), 'VII B'), rejected: { message: 'Waktu perubahan sudah lewat.', at: new Date().toISOString() } });
    await new Promise((resolve) => (tx.oncomplete = resolve));
    window.dispatchEvent(new Event('absah:queue-changed'));
  }, schoolId);
}
