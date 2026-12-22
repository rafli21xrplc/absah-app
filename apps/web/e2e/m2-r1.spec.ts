import { expect, test, type Page } from '@playwright/test';
import { createSchool, onboardAdmin } from './helpers';

/**
 * Putaran perbaikan 1 atas laporan QA M2 (B1 sampai B7): /koreksi dan /gerbang di 1280, 1440 dan 390 px.
 * Jawaban API dibuat dari data demo rekaan (tanpa data siswa nyata); peran diganti wakasek lewat /me/context.
 */
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LONG = ['ADI SAPUTRA SANTOSO WIJAYA KUSUMA', 'ILHAM PURNAMA NUGRAHA PRATAMA PUTRA', 'Eka Putri Wulandari Maharani Safitri', 'Bunga Lestari'];
const CLASSES = ['X TJKT 1', 'X TJKT 2', 'XI AKL 1', 'XII OTKP 1'];

/** 36 permintaan: 34 satu siswa, satu dua siswa, satu 28 siswa = 64 koreksi (angka dari laporan QA). */
function corrections(me: string, now: number) {
  const sizes = [...Array.from({ length: 34 }, () => 1), 2, 28];
  const items: unknown[] = [];
  let n = 0;
  sizes.forEach((size, r) => {
    for (let k = 0; k < size; k += 1) {
      n += 1;
      items.push({
        id: uid(1000 + n),
        session: { id: uid(100 + r), schoolDate: '2026-11-28', ownerName: CLASSES[r % CLASSES.length], subject: 'Matematika', period: 1 + (r % 8) },
        student: { enrollmentId: uid(2000 + n), name: `${LONG[n % LONG.length]}${n > LONG.length ? ` ${n}` : ''}`, className: CLASSES[r % CLASSES.length] },
        fromStatus: 'A',
        toStatus: 'S',
        reason: r % 7 === 3 ? 'Surat dokter baru diserahkan siswa setelah libur panjang karena sakit tipus dan dirawat inap di rumah sakit' : 'Surat dokter baru diserahkan siswa',
        status: 'pending',
        requestedBy: { id: r === 0 ? me : uid(900 + (r % 5)), name: 'Bu Guru' },
        decidedBy: null,
        decidedAt: null,
        decisionNote: null,
        createdAt: new Date(now - (r + 1) * 3_600_000).toISOString().replace('Z', '+00:00'),
      });
    }
  });
  return { items };
}

function gateToday() {
  const late = Array.from({ length: 14 }, (_, i) => ({
    enrollmentId: uid(3000 + i),
    name: `${LONG[i % LONG.length]} ${i}`,
    className: CLASSES[i % CLASSES.length],
    arrivedAt: `2026-12-19T07:${String(20 + i).padStart(2, '0')}:00+07:00`,
    outcome: 'late',
    method: 'qr',
    reason: null,
  }));
  const notArrived = Array.from({ length: 119 }, (_, i) => ({
    enrollmentId: uid(4000 + i),
    name: `Siswa Contoh ${i}`,
    className: CLASSES[Math.floor(i / 30) % CLASSES.length],
    leave: i % 12 === 0 ? 'S' : null,
  }));
  return { schoolDate: '2026-12-19', lateAfter: '07:15', counts: { students: 420, arrived: 301, late: 14, notArrived: 119 }, late, notArrived };
}

async function mock(page: Page) {
  let me = '';
  await page.route('**/api/v1/me/context', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { user: { id: string }; schools: { roles: string[] }[]; active?: { roles: string[]; capabilities: Record<string, unknown> } };
    for (const school of body.schools) school.roles = ['wakasek'];
    if (body.active) {
      body.active.roles = ['wakasek'];
      body.active.capabilities['gate.enabled'] = true;
    }
    me = body.user.id;
    await route.fulfill({ response, json: body });
  });
  await page.route('**/api/v1/corrections?*', (route) => route.fulfill({ json: corrections(me, Date.now()) }));
  await page.route('**/api/v1/gate/today', (route) => route.fulfill({ json: gateToday() }));
}

test.beforeEach(({}, testInfo) => {
  // It sets its own viewports (1280 to 390 px); the 500 px phone project would add nothing.
  test.skip(testInfo.project.name === 'hp', 'ukuran layar diatur sendiri di laptop');
});

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('M2 putaran 1: /koreksi dan /gerbang menjawab B1 sampai B7', async ({ page }) => {
  test.setTimeout(240_000);
  const { inviteUrl, email } = createSchool('SMK Contoh Lokal R1', 'smk');
  await onboardAdmin(page, inviteUrl, email);
  await mock(page);

  for (const width of [1280, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 });

    await page.goto('/koreksi');
    await expect(page.getByRole('heading', { level: 1, name: 'Koreksi presensi' })).toBeVisible();
    const rows = page.locator('table tbody tr[aria-label^="Koreksi "]');
    await expect(rows.first()).toBeVisible();

    // B1: a cell that cuts the name carries the whole name as its title.
    const cutWithoutTitle = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('table tbody th[scope="row"] .truncate')].filter((el) => el.scrollWidth > el.clientWidth && !el.title).length,
    );
    expect.soft(cutWithoutTitle, `nama terpotong tanpa title di ${width}`).toBe(0);

    // B9: the reason keeps room to be read (about two lines of it), and the row is as high as the rule says.
    const reasonWidth = await page.evaluate(() => Math.round(document.querySelectorAll('table thead th')[3]?.getBoundingClientRect().width ?? 0));
    console.log(`[m2-r1] ${width}: kolom Alasan ${reasonWidth} px`);
    expect.soft(reasonWidth, `kolom Alasan ${reasonWidth} px di ${width}`).toBeGreaterThanOrEqual(200);

    // B11: a row is 44 px, not 45.
    const rowHeight = await rows.evaluateAll((els) => Math.max(...els.map((el) => Math.round(el.getBoundingClientRect().height))));
    expect.soft(rowHeight, `tinggi baris tertinggi ${rowHeight} px di ${width}`).toBeLessThanOrEqual(44);
    // The reason is not cut inside a word: its two lines hold whole words (no word is wider than the cell).
    const wordCut = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('table tbody tr td .line-clamp-2')].filter((el) => el.scrollWidth > el.clientWidth).length);
    expect.soft(wordCut, `alasan melebihi kolomnya di ${width}`).toBe(0);

    // B2: the date of the lesson is on the row itself, not only in a tooltip.
    await expect.soft(rows.first()).toContainText('28 Nov 2026');
    if (process.env.M2_SHOTS) await page.screenshot({ path: `${process.env.M2_SHOTS}/koreksi-${width}.png` });

    // B3: the footer counts koreksi like the toolbar, and every koreksi is reachable.
    const footer = page.getByRole('navigation', { name: 'Halaman tabel' });
    await expect.soft(page.getByText('64 dari 64 koreksi', { exact: true })).toBeVisible();
    let seen = 0;
    for (let guard = 0; guard < 6; guard += 1) {
      const text = (await footer.getByText(/^Menampilkan/).textContent()) ?? '';
      const [, from, to, total, unit] = /Menampilkan (\d+)–(\d+) dari (\d+) (\w+)/.exec(text) ?? [];
      expect.soft(unit, `satuan di kaki: "${text}"`).toBe('koreksi');
      expect.soft(Number(total)).toBe(64);
      const onPage = await rows.count();
      expect.soft(onPage).toBe(Number(to) - Number(from) + 1);
      seen += onPage;
      const next = footer.getByRole('button', { name: 'Halaman berikutnya' });
      if (!(await next.isEnabled())) break;
      await next.click();
    }
    expect.soft(seen).toBe(64);

    // B4: the late students stay near the top, beside the list, with no sideways scroll.
    await page.goto('/gerbang');
    await expect(page.getByRole('heading', { level: 1, name: 'Kedatangan siswa' })).toBeVisible();
    const late = page.getByRole('heading', { name: 'Siswa terlambat' });
    await expect(late).toBeVisible();
    const top = await late.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    expect.soft(top, `judul "Siswa terlambat" di y${top} (${width})`).toBeLessThan(500);
    expect(await noSideScroll(page)).toBe(true);
    // The table beside it fits its own box: nothing inside it scrolls sideways either.
    const tableScrolls = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('main .overflow-x-auto')].filter((el) => el.offsetParent !== null && el.scrollWidth > el.clientWidth).length);
    expect.soft(tableScrolls, `tabel menggulir ke samping di ${width}`).toBe(0);
    if (process.env.M2_SHOTS) await page.screenshot({ path: `${process.env.M2_SHOTS}/gerbang-${width}.png` });

    // B6: no letter under 12 px in the table (initials included).
    const smallest = await page.evaluate(() => Math.min(...[...document.querySelectorAll<HTMLElement>('main *')].filter((el) => el.childNodes.length && [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent?.trim())).map((el) => parseFloat(getComputedStyle(el).fontSize))));
    expect.soft(smallest).toBeGreaterThanOrEqual(12);
  }

  // Phone: the date is still there, the buttons are 44 px, nothing scrolls sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/koreksi');
  const phoneRow = page.locator('li[aria-label^="Koreksi "]').first();
  await expect(phoneRow).toBeVisible();
  await expect.soft(page.getByText(/Sabtu, 28 November 2026/).first()).toBeVisible();
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main button, main a[href]')].filter((el) => el.offsetParent !== null && el.getBoundingClientRect().height > 0 && /^(Setujui|Tolak)/.test(el.textContent?.trim() ?? '') && el.getBoundingClientRect().height < 44).length,
  );
  expect.soft(small, 'tombol Setujui/Tolak di bawah 44 px').toBe(0);
  expect(await noSideScroll(page)).toBe(true);
  await page.goto('/gerbang');
  await expect(page.getByRole('heading', { level: 1, name: 'Kedatangan siswa' })).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
});

test('M2 putaran 1: tanpa sinyal dan tanpa data, tidak ada kontrol yang tampak aktif (B7)', async ({ page }) => {
  test.setTimeout(120_000);
  const { inviteUrl, email } = createSchool('SMK Contoh Lokal R1 offline', 'smk');
  await onboardAdmin(page, inviteUrl, email);
  await mock(page);
  await page.unroute('**/api/v1/corrections?*');
  await page.unroute('**/api/v1/gate/today');
  await page.route('**/api/v1/corrections?*', (route) => route.abort('internetdisconnected'));
  await page.route('**/api/v1/gate/today', (route) => route.abort('internetdisconnected'));
  for (const [path, heading, box] of [
    ['/koreksi', 'Koreksi presensi', 'Cari siswa, rombel, atau guru'],
    ['/gerbang', 'Kedatangan siswa', 'Cari nama atau rombel'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.getByText('Tanpa sinyal')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Coba lagi' })).toBeVisible();
    await expect(page.getByPlaceholder(box)).toHaveCount(0);
  }
});
