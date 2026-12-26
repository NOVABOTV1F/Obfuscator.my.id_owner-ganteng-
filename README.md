# UNKNOWN OBF SUITE v2

Auto-deobf berlapis (L0-L6) + loop retry 6 putaran + obfuscate balik 99% + clavis 100-karakter one-time.

## Deploy Vercel (recommended)
1. `npx vercel` di folder ini, atau import repo ke Vercel dashboard. Nol build step, nol npm install.
2. Env opsional di dashboard:
   - `UPSTASH_URL` + `UPSTASH_TOKEN` (persistensi key antar-instance; tanpa ini pakai memori per-instance)
   - `SYMBOLUM` (override rahasia owner, default `XILX200-ZIKI-LENA`)
   - `DEVIRT_URL` (endpoint devirtualizer eksternal untuk Fase C Luraph)

## Cloudflare
Pindahkan `api/*` ke `functions/api/*` (Pages Functions), ganti helper store ke KV binding. Front-end `public/` jadi static asset Pages.

## Endpoints
- `GET  /api/fetch?url=` - proxy dengan ikuti loadstring hop (maks 4)
- `POST /api/extract` - pipeline extractWithRetry (input: url | text | keygate{base,key,hwid})
- `POST /api/obf` - obfuscate balik (target 99%)
- `POST /api/clavis` - mint / bind / verify clavis 100-karakter
- `GET|POST /api/owner` - panel owner (header `x-symbolum`)

## UI
Semua status pakai kosakata: belum cocok / perlu lapis berikut / coba ulang / tahap lanjut / melebihi batas.
Tombol jebakan `WHAT YOU OWNER GET KEY` ada di bawah gerigi, klik -> balik menu.
