import { expect, test, type Page } from '@playwright/test';

/**
 * E2E dua peran terhadap API dan PostgreSQL nyata (database test).
 *
 * Alur bersifat serial karena skenario saling bergantung: pengajuan baru hanya
 * bisa dikirim setelah pengajuan lama ditolak. Fixture direset oleh
 * `e2e/global-setup.ts` sebelum suite berjalan.
 */

const KAPRODI_ACCOUNT = { identifier: 'kaprodi', password: 'Kaprodi#2026' };
const STUDENT_ACCOUNT = { identifier: '2210101', password: 'Mahasiswa#2026' };

const LECTURER_A_ID = '00000000-0000-4000-8000-000000001001';

const PENDING_2201_TITLE =
  'Pengembangan Chatbot Layanan Akademik Berbasis Natural Language Processing';
const PENDING_2202_TITLE = 'Sistem Monitoring Kualitas Air Sungai Berbasis Internet of Things';
const PENDING_2203_TITLE = 'Visualisasi Data Kemiskinan untuk Perencanaan Kebijakan Daerah';

const NEW_TITLE = 'E2E Pengajuan Baru: Analisis Ketersediaan Slot Bimbingan';
const NEW_SUMMARY =
  'Pengajuan ini dibuat oleh uji E2E untuk memverifikasi alur submit, review, dan alokasi pada dua peran.';

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  // Aksi approve/reject memakai window.confirm; E2E selalu menyetujuinya.
  page.on('dialog', (dialog) => void dialog.accept());
});

async function login(
  page: Page,
  account: { readonly identifier: string; readonly password: string },
): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Identifier').fill(account.identifier);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Masuk' }).click();
}

/**
 * Navigasi di dalam SPA tanpa reload. Sesi Aksara sengaja hanya di memori, jadi
 * `page.goto()` akan logout lebih dulu dan tidak menguji guard peran.
 */
async function navigateInApp(page: Page, path: string): Promise<void> {
  await page.evaluate((target) => {
    window.history.pushState({}, '', target);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

test('rute terlindungi mengarah ke login saat belum masuk', async ({ page }) => {
  await page.goto('/mahasiswa');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('status')).toContainText('Silakan masuk terlebih dahulu');
});

test('mahasiswa: login, guard peran, responsif, dan logout', async ({ page }) => {
  await login(page, STUDENT_ACCOUNT);
  await expect(page).toHaveURL(/\/mahasiswa$/);
  await expect(page.getByRole('heading', { name: 'Dashboard Mahasiswa' })).toBeVisible();

  const historyItem = page.getByRole('listitem').filter({ hasText: PENDING_2201_TITLE });
  await expect(historyItem).toBeVisible();
  await expect(historyItem).toContainText('PENDING');

  // Guard peran: mahasiswa tidak dapat membuka dashboard Kaprodi.
  await navigateInApp(page, '/kaprodi');
  await expect(page).toHaveURL(/\/mahasiswa$/);
  await expect(page.getByRole('heading', { name: 'Dashboard Mahasiswa' })).toBeVisible();

  // Responsivitas: tidak ada overflow horizontal dan kontrol utama tetap terlihat.
  await page.setViewportSize({ width: 390, height: 844 });
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth + 1);
  await expect(page.getByRole('button', { name: 'Kirim Pengajuan' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Keluar' })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });

  // Logout menghapus sesi dan kembali ke halaman login.
  await page.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Masuk ke Aksara' })).toBeVisible();
});

test('kaprodi: menolak pengajuan dan daftar langsung diperbarui', async ({ page }) => {
  await login(page, KAPRODI_ACCOUNT);
  await expect(page).toHaveURL(/\/kaprodi$/);
  await expect(page.getByRole('heading', { name: 'Dashboard Kaprodi' })).toBeVisible();

  // Dashboard Kaprodi juga harus responsif pada lebar ponsel.
  await page.setViewportSize({ width: 390, height: 844 });
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth + 1);
  await expect(page.getByRole('heading', { name: 'Ringkasan' })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });

  const item = page.getByRole('listitem').filter({ hasText: PENDING_2201_TITLE });
  await expect(item).toContainText('PENDING');

  await item.getByRole('button', { name: 'Tolak' }).click();
  await item.getByLabel(/Alasan penolakan/).fill('Topik perlu diperbaiki (uji E2E).');
  await item.getByRole('button', { name: 'Konfirmasi Penolakan' }).click();

  await expect(page.getByText('Pengajuan berhasil ditolak.')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: PENDING_2201_TITLE })).toHaveCount(0);

  await page.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('mahasiswa: submit pengajuan baru dan riwayat diperbarui', async ({ page }) => {
  await login(page, STUDENT_ACCOUNT);
  await expect(page).toHaveURL(/\/mahasiswa$/);

  await page.getByLabel('Judul Tugas Akhir').fill(NEW_TITLE);
  await page.getByLabel('Ringkasan Proposal').fill(NEW_SUMMARY);
  await page.getByLabel('Dosen Pembimbing').selectOption(LECTURER_A_ID);
  await page.getByRole('button', { name: 'Kirim Pengajuan' }).click();

  await expect(page.getByText('Pengajuan berhasil dikirim dengan status PENDING.')).toBeVisible();
  const historyItem = page.getByRole('listitem').filter({ hasText: NEW_TITLE });
  await expect(historyItem).toBeVisible();
  await expect(historyItem).toContainText('PENDING');

  await page.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('kaprodi: approve, konflik kuota penuh 409, reject, dan logout', async ({ page }) => {
  await login(page, KAPRODI_ACCOUNT);
  await expect(page).toHaveURL(/\/kaprodi$/);

  // Approve pengajuan baru: slot 5 terisi dan daftar alokasi bertambah.
  const newItem = page.getByRole('listitem').filter({ hasText: NEW_TITLE });
  await expect(newItem).toContainText('PENDING');
  const [approveResponse] = await Promise.all([
    page.waitForResponse(
      (response) => response.url().endsWith('/approve') && response.request().method() === 'POST',
    ),
    newItem.getByRole('button', { name: 'Setujui' }).click(),
  ]);
  expect(approveResponse.status()).toBe(200);
  await expect(page.getByText('Pengajuan berhasil disetujui.')).toBeVisible();
  const allocatedItem = page.getByRole('listitem').filter({ hasText: NEW_TITLE });
  await expect(allocatedItem).toHaveCount(1);
  await expect(allocatedItem).toContainText('Slot 5');

  // Kuota dosen A kini penuh (5/5): approve berikutnya harus 409 dan tetap PENDING.
  const fullItem = page.getByRole('listitem').filter({ hasText: PENDING_2202_TITLE });
  await expect(fullItem).toContainText('PENDING');
  const [conflictResponse] = await Promise.all([
    page.waitForResponse(
      (response) => response.url().endsWith('/approve') && response.request().method() === 'POST',
    ),
    fullItem.getByRole('button', { name: 'Setujui' }).click(),
  ]);
  expect(conflictResponse.status()).toBe(409);
  await expect(page.getByText('Kuota dosen sudah penuh.')).toBeVisible();
  await expect(fullItem).toContainText('PENDING');

  // Reject pengajuan terakhir dan pastikan hilang dari daftar menunggu.
  const rejectItem = page.getByRole('listitem').filter({ hasText: PENDING_2203_TITLE });
  await rejectItem.getByRole('button', { name: 'Tolak' }).click();
  await rejectItem.getByLabel(/Alasan penolakan/).fill('Tidak sesuai bidang penelitian (uji E2E).');
  await rejectItem.getByRole('button', { name: 'Konfirmasi Penolakan' }).click();
  await expect(page.getByText('Pengajuan berhasil ditolak.')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: PENDING_2203_TITLE })).toHaveCount(0);

  await page.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
