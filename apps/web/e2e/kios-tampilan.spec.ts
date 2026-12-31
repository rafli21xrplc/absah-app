import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { KIOSK_URL } from './env';
import { TINY_PNG } from './helpers';

// Layout of the kiosk (V4-F1 QA-1, QA-2): no two lines of text on top of each other, the header (school, connection status)
// never under a button, and every text at least 4.5:1 against what is behind it, light and dark. The API is answered here, so every state can be reached with long names and no database.
// KIOS_BUKTI=<folder> also saves a screenshot of every state.
test.use({ permissions: ['camera'], serviceWorkers: 'block' });

const SIZES = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 600 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
] as const;
const LONG_NAME = 'MUHAMMAD RIZKY KUSUMAWARDHANA';
const MORNING = Date.parse('2026-12-22T06:30:00+07:00');

const dayKey = randomBytes(32);
const card = () => ({ cardId: randomUUID(), deviceId: randomUUID(), firstName: LONG_NAME, className: 'XII TKRO 1' });
const cards = [card(), card(), card(), card(), card(), card(), card()] as const;
/** Approved penjemput per card: one, except the two cards that show a row of two and of four. */
const guardiansOf = (index: number) => (index === 5 ? 2 : index === 6 ? 4 : 1);

/** The QR text of a card at `ms` (helpers.cardToken, with the device key derived from this file's day key). */
function token(c: { cardId: string; deviceId: string }, ms: number, key: Buffer = dayKey): string {
  const window = Math.floor(ms / 1000 / 30);
  const deviceKey = createHmac('sha256', key).update(`device:${c.deviceId}`).digest();
  const mac = createHmac('sha256', deviceKey).update(`${c.cardId}:${window}`).digest().subarray(0, 16);
  const ids = Buffer.from(`${c.cardId}${c.deviceId}`.replace(/-/g, ''), 'hex');
  return ['A1', ids.toString('base64url'), window.toString(36), mac.toString('base64url')].join('.');
}

async function fakeApi(context: BrowserContext, net: { down: boolean }) {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await context.route('**/api/v1/kiosk/**', async (route: Route) => {
    if (net.down) return route.abort('internetdisconnected');
    const url = new URL(route.request().url());
    const name = url.pathname.split('/api/v1/kiosk/')[1] ?? '';
    const json = (body: unknown) => route.fulfill({ json: body, headers: cors });
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (name === 'pair') return json({ deviceToken: 'alat-uji', kiosk: { id: randomUUID(), name: 'Gerbang depan' }, school: { id: randomUUID(), name: 'SMK Contoh Lokal Nusantara Jaya', timezone: 'Asia/Jakarta' } });
    if (name === 'day')
      return json({
        schoolDate: '2026-12-22',
        timezone: 'Asia/Jakarta',
        lateAfter: '07:00',
        keys: [{ schoolDate: '2026-12-22', key: dayKey.toString('base64url') }],
        cards,
        pickup: cards.map((c, i) => ({
          cardId: c.cardId,
          guardians: Array.from({ length: guardiansOf(i) }, () => ({ id: randomUUID(), name: 'Bambang Kusumawardhana Hadiningrat', relation: 'sopir', photoUrl: `${url.origin}/api/v1/kiosk/foto.png` })),
        })),
      });
    if (name === 'foto.png' || name === 'berkas') return route.fulfill({ body: TINY_PNG, contentType: 'image/png', headers: cors });
    if (name === 'heartbeat') return json({ serverTime: '2026-12-22T06:30:00+07:00' });
    if (name === 'visitor-hosts') return json({ items: [{ id: randomUUID(), name: 'Ibu Siti Aminah' }] });
    if (name === 'pickup-photos') return json({ photoId: randomUUID(), upload: { url: `${url.origin}/api/v1/kiosk/berkas`, method: 'PUT', headers: {}, expiresAt: '2026-12-22T16:00:00Z' } });
    if (name.startsWith('unlisted-pickups')) return json({ id: '0b0e4c52-6f0f-4a53-9a57-2f0d5f3d1a11', status: 'held', firstName: LONG_NAME, pickupName: 'Bambang Kusumawardhana', decidedVia: null });
    return route.abort(); // uploads of queued scans stay queued: the header shows its longest text
  });
}

/** Every line of text on screen; reports lines that cross, lines outside the screen, and header text under something else. */
function problems(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    document.getAnimations().forEach((a) => a.finish()); // colours after the 120 ms background fade, not during it
    const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
    /** The colour as painted on screen, whatever notation the style uses. */
    const paint = (...colours: string[]) => {
      for (const colour of colours) {
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
      }
      return [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const contrast = (el: Element) => {
      const behind: string[] = [];
      for (let at: Element | null = el; at; at = at.parentElement) behind.unshift(getComputedStyle(at).backgroundColor);
      const background = paint('white', ...behind);
      const text = paint('white', ...behind, getComputedStyle(el).color);
      const [low, high] = [luminance(background), luminance(text)].sort((a, b) => a - b);
      return (high! + 0.05) / (low! + 0.05);
    };
    const lines: { text: string; box: DOMRect; node: Element }[] = [];
    const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!;
      if (!node.textContent?.trim() || parent.closest('option, select')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const box of range.getClientRects()) if (box.width > 1) lines.push({ text: node.textContent.trim().slice(0, 30), box, node: parent });
    }
    lines.forEach((a, i) => {
      const ratio = contrast(a.node);
      if (ratio < 4.5) found.push(`kontras ${ratio.toFixed(2)}: "${a.text}"`);
      if (a.box.left < -1 || a.box.right > document.documentElement.clientWidth + 1) found.push(`keluar layar: "${a.text}"`);
      for (const b of lines.slice(i + 1)) {
        const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (x > 1 && y > 1) found.push(`bertumpuk ${Math.round(y)}px: "${a.text}" / "${b.text}"`);
      }
    });
    scrollTo(0, 0);
    for (const line of lines.filter((l) => l.node.closest('header'))) {
      const range = line.box;
      for (const x of [range.left + 1, range.left + range.width / 2, range.right - 1]) {
        const top = document.elementFromPoint(x, range.top + range.height / 2);
        if (!top?.closest('header')) {
          found.push(`kepala tertutup: "${line.text}" oleh ${top?.textContent?.trim().slice(0, 20)}`);
          break;
        }
      }
    }
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth) found.push('geser mendatar');
    return found;
  });
}

/**
 * Text at 130%, the way an Android text size setting enlarges it: every computed size times 1.3. Set through a style
 * sheet, not inline, so the app's own `style` attributes stay as they are.
 */
const enlarge = (page: Page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>('main, main *')];
    const rules = all.map((el, i) => {
      el.dataset.zoom = String(i);
      return `[data-zoom="${i}"] { font-size: ${parseFloat(getComputedStyle(el).fontSize) * 1.3}px !important }`;
    });
    const sheet = document.createElement('style');
    sheet.id = 'zoom';
    sheet.textContent = rules.join('\n');
    document.head.append(sheet);
  });

/**
 * `action` is the screen's main button: at normal text size it shows without scrolling (not asked of the 600 px high
 * screen, where the photo never left room for it).
 */
async function check(page: Page, state: string, action?: string) {
  const dir = process.env.KIOS_BUKTI;
  if (dir) mkdirSync(dir, { recursive: true });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    for (const scale of [100, 130]) {
      if (scale === 130) await enlarge(page);
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        const at = `${state} ${size.width}x${size.height} ${scale}% ${colorScheme}`;
        expect.soft(await problems(page), at).toEqual([]);
        if (action && scale === 100 && size.height > 600) await expect.soft(page.getByRole('button', { name: action }), at).toBeInViewport({ ratio: 1 });
        if (dir) await page.screenshot({ path: path.join(dir, `${at.replace(/[ %]+/g, '-')}.png`), animations: 'disabled' });
      }
      if (scale === 130) await page.evaluate(() => document.getElementById('zoom')!.remove());
    }
  }
}

test('Kios: teks tidak saling menimpa dan status sambungan tidak tertutup di semua layar', async ({ page, context }) => {
  test.setTimeout(300_000);
  const net = { down: false };
  await fakeApi(context, net);
  await page.clock.install({ time: MORNING - 60_000 });
  await page.goto(KIOSK_URL);
  await page.clock.pauseAt(MORNING);
  await page.getByLabel('Kode sambung').fill('123456');
  await page.getByLabel('Nama alat (contoh: Gerbang depan)').fill('Gerbang depan');
  await page.getByRole('button', { name: 'Hubungkan', exact: true }).click();
  const feedback = page.getByTestId('kiosk-feedback');
  const status = page.getByTestId('kiosk-status');
  await expect(status).toHaveText('Tersambung');
  await expect(page.getByRole('button', { name: 'Tamu' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pulang' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  const now = () => page.evaluate(() => Date.now());
  // The kiosk listens to the scanner only while it waits for a card: typing earlier loses the first characters.
  const waiting = page.getByText(/Tunjukkan kartu Absah ke kamera|Pulang: tunjukkan kartu siswa/);
  const type = async (text: string) => {
    await expect(waiting).toBeVisible();
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
  };
  const scan = async (text: string, shows: string) => {
    await type(text);
    await expect(feedback).toContainText(shows);
  };
  /** Runs the paused clock until the answer is gone (its timer may be set a moment after the answer shows). */
  const idle = () =>
    expect(async () => {
      await page.clock.runFor(3_500);
      await expect(waiting).toBeVisible({ timeout: 500 });
    }).toPass();

  await check(page, 'diam');
  await scan(token(cards[0], await now()), 'Hadir');
  await check(page, 'hadir');
  await idle();
  await check(page, 'diam-sesudah-pindai');
  await page.clock.setSystemTime(MORNING + 3_600_000);
  await scan(token(cards[1], await now()), 'Terlambat');
  await check(page, 'terlambat');
  await idle();
  await scan(token(cards[2], await now(), randomBytes(32)), 'Kartu ditolak');
  await check(page, 'ditolak');
  await idle();

  net.down = true;
  await scan(token(cards[3], await now()), 'Terlambat');
  await expect(status).toContainText('Tanpa internet');
  await check(page, 'offline-hasil');
  await idle();
  await check(page, 'offline-diam');

  await page.getByRole('button', { name: 'Pulang' }).click();
  await check(page, 'pulang-diam');
  const penjemput = page.getByRole('button', { name: /Bambang/ });
  /** The pick screen has no feedback box: wait for its photos. */
  const pick = async (index: number) => {
    await type(token(cards[index]!, await now()));
    await expect(penjemput).toHaveCount(guardiansOf(index));
    await check(page, `pulang-pilih-${guardiansOf(index)}`);
  };
  for (const index of [5, 6]) {
    await pick(index);
    await page.getByRole('button', { name: 'Batal' }).click();
  }
  await pick(4);
  await penjemput.click();
  await check(page, 'pulang-konfirmasi', 'Konfirmasi');
  await page.getByRole('button', { name: 'Konfirmasi' }).click();
  await expect(feedback).toContainText('Hati-hati di jalan');
  await check(page, 'pulang-selesai');
  await idle();
  await check(page, 'pulang-diam-sesudah-pindai');

  net.down = false;
  await page.clock.runFor(6_000); // past the five seconds in which the same code is ignored
  await type(token(cards[0], await now()));
  await page.getByRole('button', { name: 'Penjemput tidak terdaftar' }).click();
  await check(page, 'pulang-tak-terdaftar');
  await page.getByLabel('Nama penjemput').fill('Bambang Kusumawardhana');
  await page.getByRole('button', { name: 'Ambil foto penjemput' }).click();
  // This spec is about layout, and the fake camera sometimes never sends a frame: give the video a size so the shot is taken.
  await page.evaluate(() => {
    Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { get: () => 640 });
    Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { get: () => 480 });
  });
  await page.getByRole('button', { name: 'Ambil foto', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Foto penjemput' })).toBeVisible();
  await page.getByRole('button', { name: 'Minta persetujuan' }).click();
  await expect(feedback).toContainText('Menunggu persetujuan');
  await check(page, 'pulang-menunggu');
  await page.getByRole('button', { name: 'Tutup' }).click();

  await page.getByRole('button', { name: 'Datang' }).click();
  await page.getByRole('button', { name: 'Tamu' }).click();
  await check(page, 'tamu');
});
