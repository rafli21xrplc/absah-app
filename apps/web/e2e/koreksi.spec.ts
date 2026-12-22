import { expect, test } from '@playwright/test';
import { createSchool, onboardAdmin } from './helpers';

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const AT = '2026-11-26T07:00:00.000+00:00';

interface Row {
  id: string;
  session: { id: string; schoolDate: string; ownerName: string; subject: string | null; period: number | null };
  student: { enrollmentId: string; name: string; className: string };
  fromStatus: string | null;
  toStatus: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedBy: { id: string; name: string } | null;
  decidedBy: { id: string; name: string } | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
}

test('Koreksi: wakasek menyetujui satu sesi sekaligus, menolak dengan catatan, dan tidak bisa memutuskan pengajuannya sendiri', async ({ page }) => {
  test.slow();
  const { inviteUrl, email } = createSchool('SMP Koreksi E2E', 'smp');
  await onboardAdmin(page, inviteUrl, email);

  // Corrections need a locked lesson, which only the nightly job makes: the list and the decisions are answered here.
  let me = '';
  await page.route('**/api/v1/me/context', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { user: { id: string }; schools: { roles: string[] }[]; active?: { roles: string[] } };
    for (const school of body.schools) school.roles = ['wakasek'];
    if (body.active) body.active.roles = ['wakasek'];
    me = body.user.id;
    await route.fulfill({ response, json: body });
  });
  const guru = { id: uid(901), name: 'Bu Guru' };
  const row = (n: number, student: string, session: number, by: { id: string; name: string }, patch: Partial<Row> = {}): Row => ({
    id: uid(n),
    session: { id: uid(100 + session), schoolDate: '2026-11-26', ownerName: 'VII A', subject: 'Matematika', period: 1 },
    student: { enrollmentId: uid(200 + n), name: student, className: 'VII A' },
    fromStatus: 'A',
    toStatus: 'S',
    reason: `Alasan sesi ${session}`,
    status: 'pending',
    requestedBy: by,
    decidedBy: null,
    decidedAt: null,
    decisionNote: null,
    createdAt: AT,
    ...patch,
  });
  let db: Row[] = [row(1, 'ANISA', 1, guru), row(2, 'BUDI', 1, guru), row(3, 'CITRA', 2, guru), row(4, 'DINDA', 3, { id: 'ME', name: 'Saya' })];
  const decisions: { id: string; approve: boolean; note?: string }[] = [];
  const mine = (r: Row): Row => (r.requestedBy?.id === 'ME' ? { ...r, requestedBy: { id: me, name: 'Saya' } } : r);
  await page.route('**/api/v1/corrections?*', (route) => route.fulfill({ json: { items: db.map(mine) } }));
  await page.route('**/api/v1/corrections/*/decide', async (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    const body = route.request().postDataJSON() as { approve: boolean; note?: string };
    decisions.push({ id, ...body });
    db = db.map((r) => (r.id === id ? { ...r, status: body.approve ? 'approved' : 'rejected', decidedBy: { id: me, name: 'Admin E2E' }, decidedAt: AT, decisionNote: body.note ?? null } : r));
    await route.fulfill({ json: mine(db.find((r) => r.id === id) as Row) });
  });

  await page.goto('/koreksi');
  await expect(page.getByRole('heading', { level: 1, name: 'Koreksi presensi' })).toBeVisible();
  await expect(page.getByText('3 koreksi menunggu keputusan Anda')).toBeVisible();

  // Their own request: no buttons, and it is not counted as waiting for them.
  // A row of the table from 1280 px, a list item below it: only one of the two is in the accessibility tree.
  const own = page.getByRole('row', { name: 'Koreksi DINDA' }).or(page.getByRole('listitem', { name: 'Koreksi DINDA' }));
  await expect(own).toContainText('Diputuskan wakasek atau kepala sekolah lain');
  await expect(page.getByRole('button', { name: 'Setujui koreksi DINDA' })).toHaveCount(0);

  // One lesson's two students are decided together.
  await page.getByRole('button', { name: 'Setujui semua (2)' }).click();
  await expect(page.getByText('2 koreksi disetujui.')).toBeVisible();
  expect(decisions.map((d) => [d.id, d.approve])).toEqual([[uid(1), true], [uid(2), true]]);
  await expect(page.getByText('1 koreksi menunggu keputusan Anda')).toBeVisible();

  // Rejecting asks for an optional note, which the requester gets.
  await page.getByRole('button', { name: 'Tolak koreksi CITRA' }).click();
  const dialog = page.getByRole('dialog', { name: 'Tolak koreksi' });
  await dialog.getByLabel(/Catatan untuk yang mengajukan/).fill('Surat dokter belum diterima.');
  await dialog.getByRole('button', { name: 'Tolak', exact: true }).click();
  await expect(page.getByText('1 koreksi ditolak.')).toBeVisible();
  expect(decisions.at(-1)).toEqual({ id: uid(3), approve: false, note: 'Surat dokter belum diterima.' });

  // Nothing is waiting for them now; the rejected tab keeps the note, and the filter is in the address.
  await expect(page.getByText('Tidak ada yang menunggu keputusan')).toHaveCount(0);
  await page.getByRole('button', { name: /^Ditolak/ }).click();
  await expect(page).toHaveURL(/tampil=rejected/);
  await expect(page.getByRole('row', { name: 'Koreksi CITRA' }).or(page.getByRole('listitem', { name: 'Koreksi CITRA' }))).toContainText('Catatan: “Surat dokter belum diterima.”');
});
