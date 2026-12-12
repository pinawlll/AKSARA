# Bukti T22 — Regression integrasi/API

Tanggal: 2026-12-12
Cakupan: regresi Functional Requirements (FR-01–FR-13), role, ownership, validasi, error HTTP 401/403/404/409, kuota penuh/nol, status terminal, duplicate aktif/approval, metadata keputusan, serta konsistensi status turunan.

Metode: memakai kembali hasil terbaru `npm run verify` dari penyelesaian T20 karena tidak ada perubahan kode sejak eksekusi tersebut; T21 hanya review/dokumentasi dan tidak mengubah source. Tidak menjalankan ulang suite agar tidak mengulang pekerjaan tanpa perubahan terkait.

Coverage map:
- FR-01, rate limit, token cacat/expired: `server/tests/integration/auth.test.ts`.
- FR-02, akses role aktual dan ownership: `rbac.test.ts`, `applicationRead.test.ts`, serta role checks di submit/approve/reject/allocations tests.
- FR-03, kapasitas/terpakai/sisa termasuk 0/0 dan penuh: `lecturers.test.ts`.
- FR-04, input submit, dosen hilang, mahasiswa aktif duplikat, penuh tetap PENDING: `applicationSubmit.test.ts`.
- FR-05 dan status-derived/filter/pagination/detail: `applicationRead.test.ts`.
- FR-06/07, create/edit dosen, perubahan kapasitas, konflik kode dan penurunan kuota: `lecturers.test.ts`.
- FR-08/11, daftar/detail review dan daftar allocation: `applicationRead.test.ts`, `allocations.test.ts`.
- FR-09/12/13, approve atomik, metadata approver/waktu, quota full/zero, repeat approve: `applicationApprove.test.ts`.
- FR-10, alasan reject, metadata, pengajuan ulang, status terminal: `applicationReject.test.ts`.
- Invariant DB/status/allocation dan fixture: `applications.test.ts`, `schema.test.ts`, `seed.test.ts`.

Hasil aktual dari eksekusi terbaru `npm run verify`:
- lint, format check, typecheck seluruh workspace lulus.
- Server: 12 file, 70/70 test lulus.
- Client: 3 file, 18/18 test lulus.
- Build server/client lulus (Vite 36 modul).
- `git diff --check` lulus.

Batas verifikasi:
- Coverage map mengacu test yang sudah ada; tidak ada test atau source baru pada T22.
- Uji transaksi simultan terstruktur, race tambahan, dan forced rollback tetap khusus T25–T27; T22 tidak mengklaim membuktikan concurrency tersebut.
- Browser E2E menyeluruh masih T28.
