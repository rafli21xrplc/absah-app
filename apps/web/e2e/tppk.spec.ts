import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { acceptInvite, choose, createSchool, onboardAdmin } from './helpers';

test('Pengaduan: admin menunjuk penerima, laporan anonim hanya untuk anggota, kode lacak mengikuti penanganan', async ({ page, browser }) => {
  const { schoolId, inviteUrl, email } = createSchool('SMP Lapor E2E', 'smp');
  await onboardAdmin(page, inviteUrl, email);

  // Not a recipient yet: even the admin cannot open reports.
  const refused = await page.request.get('/api/v1/tppk/reports', { headers: { 'x-school-id': schoolId } });
  expect(refused.status()).toBe(403);

  // The admin appoints (just themself here: below the minimum is warned, not refused) and prints the poster.
  await page.goto('/tppk/tim');
  await expect(page.getByText('Belum ada penerima pengaduan.')).toBeVisible();
  await expect(page.getByRole('note')).toContainText('belum bisa dibaca siapa pun');
  await page.getByRole('group', { name: 'Pilih penerima pengaduan' }).getByLabel('Admin E2E').check();
  await page.getByRole('button', { name: 'Simpan penerima' }).click();
  await expect(page.getByText('Penerima pengaduan tersimpan.')).toBeVisible();
  // The minimum is the API's (BSAN-01): with 1 nothing is warned any more, above 1 the page says how many.
  const team = await page.request.get('/api/v1/tppk/members', { headers: { 'x-school-id': schoolId } });
  const { minimum } = (await team.json()) as { minimum: number };
  if (minimum > 1) await expect(page.getByRole('note')).toContainText(`minimal ${minimum} orang. Saat ini 1.`);
  else await expect(page.getByRole('note')).toHaveCount(0);
  // With one recipient and no warning, a second one is only suggested (KM-3).
  await expect(page.getByText('Sebaiknya ada 2 penerima, agar ada pengganti.')).toHaveCount(minimum > 1 ? 0 : 1);
  await expect(page.getByRole('img', { name: 'QR kanal pengaduan' })).toBeVisible();
  const posterLink = ((await page.getByTestId('report-link').textContent()) ?? '').trim();
  expect(posterLink).toContain(`/lapor?s=${schoolId}`);

  // A student on a phone, not signed in, from the poster.
  const context = await browser.newContext();
  const student = await context.newPage();
  await student.goto(posterLink);
  await expect(student.getByRole('heading', { name: 'Sampaikan pengaduan' })).toBeVisible();
  await expect(student.getByText('SMP Lapor E2E')).toBeVisible();
  await expect(student.getByText('Bila yang dilaporkan kepala sekolah')).toBeVisible();
  await expect(student.getByText('Anda juga boleh mengadu langsung ke Pokja.')).toBeVisible();
  await student.getByRole('button', { name: 'Kirim laporan' }).click();
  await expect(student.getByText('Pilih jenis kejadian.')).toBeVisible();
  await student.getByLabel('Perundungan').check();
  await student.getByLabel('Ceritakan kejadiannya').fill('Saya diejek terus di grup kelas dan tidak diajak bermain sejak awal semester.');
  await choose(student.getByLabel('Saya adalah'), { label: 'Siswa' });
  await expect(student.getByLabel('Kirim tanpa nama')).toBeChecked();
  await student.getByRole('button', { name: 'Kirim laporan' }).click();
  await expect(student.getByRole('heading', { name: 'Laporan Anda sudah diterima' })).toBeVisible();
  const code = ((await student.getByTestId('tracking-code').textContent()) ?? '').trim();
  expect(code).toMatch(/^[0-9A-Z]{5}-[0-9A-Z]{5}$/);

  await student.getByRole('link', { name: 'Lacak laporan' }).click();
  await student.getByLabel('Kode lacak').fill('ZZZZZ-ZZZZZ');
  await student.getByRole('button', { name: 'Lihat status' }).click();
  await expect(student.getByText('Kode lacak tidak ditemukan.')).toBeVisible();
  const track = async () => {
    await student.getByLabel('Kode lacak').fill(code.toLowerCase());
    await student.getByRole('button', { name: 'Lihat status' }).click();
    return student.getByRole('status', { name: 'Status laporan' });
  };
  await expect(await track()).toContainText('Diterima');

  // The team member reads it, opens a case, records a step and closes it.
  await page.goto('/tppk');
  await page.getByRole('link', { name: 'Perundungan' }).click();
  await expect(page.getByText('diejek terus di grup kelas')).toBeVisible();
  await expect(page.getByText('Anonim. Identitas pelapor tidak disimpan.')).toBeVisible();
  await page.getByLabel('Ringkasan kasus').fill('Perundungan di grup kelas 8');
  await page.getByRole('button', { name: 'Buat kasus' }).click();
  await expect(page.getByRole('heading', { name: 'Perundungan di grup kelas 8' })).toBeVisible();
  await expect(await track()).toContainText('Sedang ditangani');

  await page.getByLabel('Isi').fill('Memanggil siswa yang dilaporkan bersama wali kelas.');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByRole('list', { name: 'Riwayat penanganan' })).toContainText('Memanggil siswa yang dilaporkan');
  await choose(page.getByLabel('Jenis'), { label: 'Tutup kasus' });
  await page.getByLabel('Hasil penanganan').fill('Mediasi selesai, grup kelas diawasi wali kelas.');
  await page.getByRole('button', { name: 'Tutup kasus' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Ya, tutup kasus' }).click();
  await expect(page.getByRole('button', { name: 'Buka kembali' })).toBeVisible();
  await expect(await track()).toContainText('Selesai');

  // A wrong school id in a poster link says the channel is not available.
  await student.goto('/lapor?s=bukan-sekolah');
  await expect(student.getByRole('heading', { name: 'Kanal lapor tidak tersedia' })).toBeVisible();
  await context.close();
});

test('Pengaduan: penerima yang akunnya tidak aktif tidak menghalangi admin menyimpan pengganti', async ({ page }) => {
  const { schoolId, inviteUrl, email } = createSchool('SMP Penerima E2E', 'smp');
  await onboardAdmin(page, inviteUrl, email);
  const headers = () => ({ 'x-school-id': schoolId, 'idempotency-key': randomUUID() });

  // A teacher accepts an invitation, is appointed, and is then switched off.
  const guruEmail = `e2e-${randomUUID()}@test.local`;
  const invited = await page.request.post('/api/v1/school/invitations', { headers: headers(), data: { name: 'Bu Guru Lama', email: guruEmail, role: 'guru' } });
  expect(invited.ok()).toBe(true);
  const context = await page.context().browser()!.newContext();
  await acceptInvite(await context.newPage(), ((await invited.json()) as { inviteUrl: string }).inviteUrl, guruEmail);
  await context.close();
  const members = (await (await page.request.get('/api/v1/school/members', { headers: headers() })).json()) as { items: { membershipId: string; userId: string; name: string }[] };
  const guru = members.items.find((m) => m.name === 'Bu Guru Lama')!;
  expect((await page.request.put('/api/v1/tppk/members', { headers: headers(), data: { userIds: [guru.userId] } })).ok()).toBe(true);
  expect((await page.request.patch(`/api/v1/school/members/${guru.membershipId}`, { headers: headers(), data: { status: 'suspended' } })).ok()).toBe(true);

  await page.goto('/tppk/tim');
  const inactive = page.getByRole('list', { name: 'Akun tidak aktif, tidak dihitung' });
  await expect(inactive).toContainText('Bu Guru Lama');
  await expect(inactive).not.toContainText('WhatsApp');
  await expect(page.getByText('Belum ada penerima pengaduan.')).toBeVisible();
  await page.getByRole('group', { name: 'Pilih penerima pengaduan' }).getByLabel('Admin E2E').check();
  await page.getByRole('button', { name: 'Simpan penerima' }).click();
  await expect(page.getByText('Penerima pengaduan tersimpan.')).toBeVisible();
  await expect(inactive).toHaveCount(0);
});
