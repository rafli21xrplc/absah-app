import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DAPODIK_FIXTURES } from './env';
import { acceptInvite, choose, createSchool, generateSessions, onboardAdmin } from './helpers';

// BUG-SESI-01: the status button sat on top of the student's name (narrow laptops and narrow phones), so a teacher could mark
// the wrong one. Every row: at least 8 px between name and status, the status inside its card and next to the initials, nothing
// scrolls sideways; also with bigger text. No ordinary word (15 letters or fewer) is cut in two. A row keeps its height when marked.
const SCREENS = [
  [1024, 768],
  [1108, 692],
  [1279, 720],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1600, 900],
  [1880, 1000],
] as const;
const PHONES = [320, 360, 390, 412] as const;
const MODES = ['huruf 100%', 'huruf 130%', 'ukuran akar 130%', 'zoom 130%'] as const;
type Mode = (typeof MODES)[number];

const LONG = 'MUHAMMAD FAIZAL RAMADHANI KUSUMAWARDHANA PRAWIRANEGARA PUTRA'; // 60 characters
const NAMES = [LONG, 'NURHALIZAKUSUMAWARDHANI', 'ADITYA PRATAMA', 'BUNGA FIRMANSYAH KUSUMA', 'DINDA WIBOWO', 'KEVIN FIRMANSYAH WIJAYA'];

/** The real session answer, with a full class of awkward names in it. */
async function crowdedClass(page: Page, locked = false) {
  await page.route('**/api/v1/sessions/*', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const res = await route.fetch();
    const body = (await res.json()) as { students: Record<string, unknown>[] };
    const base = body.students[0]!;
    body.students = Array.from({ length: 36 }, (_, i) => ({
      ...base,
      enrollmentId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      name: NAMES[i % NAMES.length],
      // One row an official source filled: it has a second line and no button.
      ...(i === 2 ? { status: 'I', source: 'leave', fixed: true } : { status: locked ? 'H' : null, source: locked ? 'teacher' : null, fixed: false }),
    }));
    if (locked) Object.assign(body, { status: 'locked' });
    await route.fulfill({ response: res, json: body });
  });
}

/** The text tokens are px, so "130% text" enlarges them; a bigger root size alone only moves the rem thresholds. */
const TEXT_TOKENS = ['body', 'body-strong', 'small', 'isi', 'isi-strong', 'mini', 'h2'];
async function setText(page: Page, mode: Mode) {
  await page.evaluate(
    ({ mode, tokens }) => {
      const root = document.documentElement;
      root.removeAttribute('style');
      if (mode === 'ukuran akar 130%') root.style.fontSize = '130%';
      if (mode !== 'huruf 130%') return;
      const now = getComputedStyle(root);
      const bigger = tokens.flatMap((t) => [`--text-${t}`, `--text-${t}--line-height`]).map((v) => [v, `${parseFloat(now.getPropertyValue(v)) * 1.3}px`] as const);
      for (const [name, value] of bigger) root.style.setProperty(name, value);
    },
    { mode, tokens: TEXT_TOKENS },
  );
}

/** What is wrong with the rows as they are on screen now; empty when all is well. */
const problems = (page: Page, wholeWords: boolean) =>
  page.evaluate((wholeWords) => {
    const out: string[] = [];
    const rows = [...document.querySelectorAll('main li')].filter((li) => li.querySelector('.text-body-strong'));
    if (rows.length !== 36) out.push(`baris: ${rows.length}`);
    for (const [i, li] of rows.entries()) {
      const box = li.firstElementChild!;
      const card = box.getBoundingClientRect();
      const name = box.querySelector<HTMLElement>('.text-body-strong')!;
      const status = box.lastElementChild!.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(name);
      for (const r of range.getClientRects()) {
        // The distance between two boxes: the larger of the horizontal and the vertical separation (negative = they overlap).
        const gap = Math.max(status.left - r.right, r.left - status.right, status.top - r.bottom, r.top - status.bottom);
        if (gap < 8) out.push(`baris ${i}: jarak nama ke status ${Math.round(gap)} px`);
        if (r.right > card.right + 0.5 || r.left < card.left - 0.5) out.push(`baris ${i}: nama keluar dari kartu`);
      }
      // A word of a real name stays in one piece (only the made-up 23 letter one may break, when it is wider than a whole line).
      const text = name.firstChild!;
      for (const word of text.textContent!.matchAll(/\S+/g)) {
        if (!wholeWords || word[0].length > 15) continue;
        const part = document.createRange();
        part.setStart(text, word.index);
        part.setEnd(text, word.index + word[0].length);
        if (part.getClientRects().length > 1) out.push(`baris ${i}: kata "${word[0]}" terpotong`);
      }
      const initials = box.firstElementChild!.getBoundingClientRect();
      const column = name.parentElement!.getBoundingClientRect();
      if (initials.bottom <= column.top || initials.top >= column.bottom) out.push(`baris ${i}: inisial terpisah dari nama`);
      if (status.right > card.right + 0.5) out.push(`baris ${i}: status keluar dari kartu`);
      if (name.scrollWidth > name.clientWidth + 1 && getComputedStyle(name).overflow !== 'visible') out.push(`baris ${i}: nama terpotong`);
    }
    const list = rows[0]?.closest('[class*="overflow-y-auto"]');
    if (list && list.scrollWidth > list.clientWidth) out.push(`daftar bergeser ${list.scrollWidth - list.clientWidth} px`);
    if (document.documentElement.scrollWidth > innerWidth) out.push(`halaman bergeser ${document.documentElement.scrollWidth - innerWidth} px`);
    return [...new Set(out.map((o) => o.replace(/^baris \d+: /, '')))];
  }, wholeWords);

const rowHeights = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('main li')].filter((li) => li.querySelector('.text-body-strong')).map((li) => Math.round(li.getBoundingClientRect().height)));

/**
 * Every phone width in every text mode. Zoom is what a browser does: the same page in a viewport 1.3 times narrower.
 * A word of up to 15 letters stays whole everywhere, except at 320 with zoom (a 246 px screen: no phone is that narrow, and a
 * 14 letter word plus the initials is wider than the line). Overlap and sideways scrolling are still checked there.
 */
async function eachPhone(page: Page, check: (label: string, wholeWords: boolean) => Promise<void>) {
  const name = page.locator('main li .text-body-strong').first();
  for (const mode of MODES) {
    await setText(page, mode);
    // The bigger text really is bigger on the phone too (a bare root size would leave the 15 px names as they are).
    if (mode !== 'zoom 130%') await expect(name).toHaveCSS('font-size', mode === 'huruf 130%' ? '19.5px' : '15px');
    for (const width of PHONES) {
      await page.setViewportSize({ width: mode === 'zoom 130%' ? Math.round(width / 1.3) : width, height: 800 });
      await check(`HP ${width} ${mode}`, !(mode === 'zoom 130%' && width <= 320));
    }
  }
  await setText(page, 'huruf 100%');
}

test('isi presensi: nama tidak pernah tertutup tombol status, di laptop dan di HP', async ({ page, browser, isMobile }, info) => {
  test.skip(isMobile, 'admin diblokir di bawah 500 px; HP diperiksa di sini sebagai wali kelas');
  const { schoolId, inviteUrl, email } = createSchool('SD Lebar Sesi E2E', 'sd');
  await onboardAdmin(page, inviteUrl, email);
  await page.goto('/import');
  await page.getByLabel('Berkas Daftar Peserta Didik (.xlsx)').setInputFiles(path.join(DAPODIK_FIXTURES, 'daftar-pd-awal.xlsx'));
  await page.getByRole('button', { name: 'Unggah dan periksa' }).click();
  await page.getByRole('button', { name: 'Terapkan 10 perubahan' }).click({ timeout: 60_000 });
  await expect(page.getByText(/Data siswa sudah masuk ke tahun ajaran/)).toBeVisible();
  // VII A is the admin's (the laptop part), VII B belongs to a teacher who opens it on a phone.
  const wali = `e2e-wali-${randomUUID()}@test.local`;
  const invited = await page.request.post('/api/v1/school/invitations', {
    headers: { 'x-school-id': schoolId, 'idempotency-key': randomUUID() },
    data: { name: 'Bu Wali', email: wali, role: 'wali_kelas' },
  });
  expect(invited.ok()).toBe(true);
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  const phone = await context.newPage();
  await acceptInvite(phone, ((await invited.json()) as { inviteUrl: string }).inviteUrl, wali);
  await page.goto('/jadwal');
  for (const [rombel, teacher] of [['VII A', 'Admin E2E'], ['VII B', 'Bu Wali']] as const) {
    await choose(page.getByLabel(`Wali kelas ${rombel}`), { label: teacher });
    await expect(page.getByText(`Wali kelas ${rombel}: ${teacher}.`)).toBeVisible();
  }
  generateSessions(schoolId);

  await crowdedClass(page);
  await page.goto('/hari-ini');
  await page.getByRole('link', { name: /VII A/ }).click();
  await expect(page.getByRole('button', { name: new RegExp(`^${LONG}`) }).first()).toBeVisible();

  const found: Record<string, string[]> = {};
  const name = page.locator('main li .text-body-strong').first();
  for (const mode of ['huruf 100%', 'huruf 130%', 'ukuran akar 130%'] as const) {
    await setText(page, mode);
    // The bigger text really is bigger (15 px names become 19.5 px).
    await expect(name).toHaveCSS('font-size', mode === 'huruf 130%' ? '19.5px' : '15px');
    for (const [width, height] of SCREENS) {
      await page.setViewportSize({ width, height });
      const wrong = await problems(page, true);
      if (wrong.length) found[`${width}x${height} ${mode}`] = wrong;
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/sesi-${width}-${mode.replace(/\W+/g, '-')}-${info.project.name}.png` });
    }
  }

  await crowdedClass(phone);
  await phone.goto('/hari-ini');
  await phone.getByRole('link', { name: /VII B/ }).click();
  await expect(phone.getByRole('button', { name: new RegExp(`^${LONG}`) }).first()).toBeVisible();
  const report = async (label: string, wholeWords: boolean) => {
    const wrong = await problems(phone, wholeWords);
    if (wrong.length) found[label] = wrong;
  };
  const before: Record<string, number[]> = {};
  await eachPhone(phone, async (label, wholeWords) => {
    await report(label, wholeWords);
    before[label] = await rowHeights(phone);
  });
  // Marking everyone changes every status; no row may change height (the next tap must land where the teacher aimed).
  await phone.getByRole('button', { name: /^Semua hadir/ }).click();
  await eachPhone(phone, async (label) => {
    const after = await rowHeights(phone);
    if (after.join() !== before[label]!.join()) found[`${label}, sesudah Semua hadir`] = ['tinggi baris berubah'];
  });

  // A locked session (plain rows) and its correction mode (rows that can be tapped again) are the same list.
  await phone.unrouteAll();
  await crowdedClass(phone, true);
  await phone.reload();
  await expect(phone.getByRole('button', { name: 'Ajukan koreksi' })).toBeVisible();
  await eachPhone(phone, (label, wholeWords) => report(`terkunci, ${label}`, wholeWords));
  await phone.getByRole('button', { name: 'Ajukan koreksi' }).click();
  await expect(phone.getByRole('button', { name: new RegExp(`^${LONG}`) }).first()).toBeVisible();
  await eachPhone(phone, (label, wholeWords) => report(`koreksi, ${label}`, wholeWords));
  await context.close();
  expect(found).toEqual({});
});
