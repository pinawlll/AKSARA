# Bukti T09 — Autentikasi login/JWT

**Tanggal:** 2026-12-12  
**Agent:** OpenCode (`oc/deepseek-v4.1-flash-free`)  
**Database:** PostgreSQL 17.12 lokal (`aksara_test`, `aksara_dev`)

## Implementasi

| Komponen | File |
|---|---|
| Env JWT (secret/issuer/audience/TTL) | `server/src/config/env.ts`, `.env.example` |
| Pool runtime (test/dev terpisah) | `server/src/db/pool.ts` |
| Query pengguna terparameterisasi | `server/src/repositories/userRepository.ts` |
| Login + sign/verify JWT | `server/src/services/authService.ts` |
| Middleware bearer token | `server/src/middleware/authenticate.ts` |
| Controller login/me | `server/src/controllers/authController.ts` |
| Route + rate limit login | `server/src/routes/auth.ts` |

Kontrak:
- `POST /api/v1/auth/login` → `200 {data:{accessToken, expiresIn, user}}`; salah → `401 INVALID_CREDENTIALS`; body invalid → `400 VALIDATION_ERROR`.
- `GET /api/v1/auth/me` → `200 {data:{id, identifier, name, role}}`; tanpa/invalid/expired token → `401 UNAUTHORIZED`.
- JWT HS256, TTL 900 detik, issuer `aksara`, audience `aksara-web`.
- Role diambil ulang dari database pada setiap request `/auth/me`.

## Perintah dan hasil

### 1. `npm run typecheck --workspace server` dan `npm run lint`

```text
tsc --noEmit: exit 0
eslint .: exit 0
```

### 2. `npm test --workspace server`

```text
 Test Files  4 passed (4)
      Tests  33 passed (33)
```

Test baru `server/tests/integration/auth.test.ts` (10 kasus):

| Kasus | Hasil |
|---|---|
| login Kaprodi valid | 200, `expiresIn=900`, token 3 bagian, role `KAPRODI` |
| login Mahasiswa valid | 200, role `STUDENT`, id sesuai fixture |
| password salah | 401 `INVALID_CREDENTIALS` |
| identifier tidak ada | 401 dengan pesan sama (tanpa enumerasi akun) |
| body tanpa identifier/password | 400 `VALIDATION_ERROR` |
| `/auth/me` dengan token valid | 200 identitas + role benar |
| `/auth/me` tanpa token | 401 `UNAUTHORIZED` |
| token cacat / signature salah / audience salah | 401 |
| token kedaluwarsa (`exp` lampau) | 401 |
| 12 percobaan login gagal | berakhir 429 `RATE_LIMITED` |
| response login/me tidak memuat password/hash | PASS |

### 3. Uji server hasil build (HTTP nyata)

```text
npm run build --workspace server  -> exit 0
node server/dist/index.js
health: HTTP 200
login: user=kaprodi role=KAPRODI expiresIn=900
me: kaprodi role=KAPRODI
login salah: HTTP 401
token palsu: HTTP 401
```

Token tidak dicetak pada bukti ini.

### 4. `npm run verify`

```text
lint: exit 0
format:check: All matched files use Prettier code style!
typecheck: server dan client lulus
test: 33 passed
```

## Catatan keamanan dan keterbatasan

- `JWT_SECRET` hanya ada di `.env` lokal (di-ignore git); `.env.example` berisi placeholder.
- Password disimpan sebagai bcrypt cost 12. Login memakai `bcrypt.compare`; identifier
  tidak ditemukan tetap menjalankan compare terhadap hash dummy agar waktu respons
  tidak membocorkan keberadaan akun.
- Token hanya dikembalikan ke klien; belum ada UI yang menyimpannya (T11 akan memakai
  memory, bukan localStorage).
- Belum ada endpoint logout/revocation pada MVP; token valid sampai expiry (900 detik).
- Rate limit disimpan di memory proses; pada multi-instance perlu store bersama
  (di luar scope MVP, dicatat sebagai keterbatasan).
- RBAC/ownership guard belum ada (T10); `/auth/me` hanya membuktikan autentikasi.
