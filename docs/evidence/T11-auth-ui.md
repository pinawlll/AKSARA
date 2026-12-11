# Bukti T11 — UI autentikasi dan guard peran

**Tanggal:** 2026-12-12

**Cakupan:** auth state di memori, login dua role, guard rute, logout, perilaku refresh, status loading/error, dan tidak menyimpan token di browser storage.

## Implementasi

- `client/src/features/auth/AuthContext.tsx`: sesi (`user`, `token`) hanya di state React.
- `client/src/app/routes.tsx`, `RequireAuth.tsx`, `RequireRole.tsx`: redirect login dan pembatasan dashboard berdasarkan role.
- `client/src/pages/LoginPage.tsx`: form login, loading, error dan redirect sesuai role.
- `client/src/components/AppLayout.tsx`: identitas, dashboard role, logout yang menghapus sesi.
- `client/tests/auth-ui.test.tsx`: skenario UI dengan fetch mock.

## Verifikasi aktual

Perintah:

```text
npm test --workspace client
npm run verify
npm run build
```

Hasil:

- Client test: 1 file, 10/10 lulus. Meliputi login STUDENT dan KAPRODI, kredensial salah, loading, redirect tanpa sesi, larangan akses silang role, logout, refresh dengan remount provider, dan pemeriksaan localStorage/sessionStorage/cookie kosong.
- `npm run verify`: ESLint lulus; Prettier lulus; typecheck server dan client lulus; test server 6 file/40 lulus; test client 1 file/10 lulus.
- `npm run build`: build server TypeScript dan client Vite lulus; Vite mentransformasi 36 modul.
- Percobaan `npm run verify` pertama berhenti pada `format:check` karena delapan file UI/test belum mengikuti Prettier. Delapan file tersebut diformat, lalu seluruh `verify` dan build dijalankan ulang dan lulus.

## Batas verifikasi

Test UI memakai respons login fetch mock agar menguji alur React secara terisolasi. Test API PostgreSQL nyata tetap lulus pada suite server (40 test; autentikasi API dua role juga tercatat di `docs/evidence/T09-auth.md`). Browser E2E terhadap API live belum dilakukan; cakupannya direncanakan pada T28.
