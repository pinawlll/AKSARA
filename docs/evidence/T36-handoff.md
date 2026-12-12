# Bukti T36 — Handoff final

Tanggal: 2026-12-13
Commit acuan: `b2a30fb` (HEAD == `origin/main` sebelum T36).
Cakupan: menutup proyek dengan dokumen handoff, status tes akhir, cara menjalankan, langkah demo, keterbatasan, dan hitung ulang progres.

## 1. Deliverable

| File | Isi |
| --- | --- |
| `docs/HANDOFF.md` (baru) | Status 36/36, ringkasan fitur, cara menjalankan, langkah demo 30%, status tes, struktur repo, keamanan, 11 keterbatasan, checklist serah terima |
| `README.md` | Status 36/36 + tautan `docs/HANDOFF.md` |
| `docs/TRACEABILITY.md` | Indeks bukti T36 + verifikasi terakhir |
| `docs/evidence/T36-handoff.md` | Dokumen bukti ini |
| `TASKS.md` | T36 `[x]`, progres 36/36 (100%), Log 29 |

Tidak ada perubahan kode produksi pada T36.

## 2. Verifikasi akhir yang dijalankan ulang

| Perintah | Hasil |
| --- | --- |
| `npm run db:ping --workspace server` | **4/4 OK** (dev/test, app/migration) |
| `npm run verify` | **LULUS** — lint, format check, typecheck; server 14 file/**82 test**, client 3 file/**18 test** (exit 0) |
| `npm run db:reset:test --workspace server` | Seed bersih: 8 pengguna, 3 dosen, 8 slot, 7 pengajuan, 4 alokasi |
| `git status` | Bersih setelah commit T35; hanya dokumen T36 yang belum di-commit |

Hasil build, E2E 5/5, concurrency 20/20, demo ekstrem, dan audit 0 vulnerability **dikutip dari T34** pada commit yang sama (`ed3734c` → `234cea0`); T35/T36 hanya menambah dokumen dan tidak mengubah kode. Tanggal dan tautan bukti dicantumkan eksplisit di `HANDOFF.md` agar tidak ada klaim seolah dijalankan ulang.

## 3. Hitung ulang progres

| Indikator | Nilai |
| --- | --- |
| Checkbox `[x]` di `TASKS.md` | **36/36** |
| Gate manusia | T30 dan T35 disetujui dan tercatat |
| Evidence | 40 file di `docs/evidence/` |
| Dokumen root | 4/4 + README + `docs/HANDOFF.md` |
| Secret nyata pada file tracked | Tidak ada (hanya placeholder `.env.example`) |

## 4. Pemeriksaan higiene T36

| Pemeriksaan | Hasil |
| --- | --- |
| Path konkret `docs/TRACEABILITY.md` | Semua resolve |
| Cakupan indeks evidence | Seluruh file `docs/evidence/` terdaftar |
| Tautan lokal README | Semua resolve |
| Code fence Markdown | Genap |
| `npm run format:check` | Lulus |
| `git diff --check` | Tidak ada whitespace error |

## 5. Batas handoff

- Status 100% berarti seluruh task dan gate selesai, **bukan** jaminan bebas bug.
- Keterbatasan pada `HANDOFF.md` bagian 7 tetap berlaku.
- Handoff tidak memuat secret; akun demo yang tercantum bersifat fiktif dan sudah publik di README/seed.
- Push final dilakukan hanya setelah pemilik proyek memberi izin.
