# Token v8: nilai usulan, bukti kontras, dan rencana uji (R1, desain sa)

Tanggal: 2026-12-18. Penulis: sa. Status: **usulan**, belum diterapkan; tidak ada kode, `tokens.json`, atau `tokens.css` yang diubah.
Keputusan struktur dan alasannya: ADR `../../../docs/adr/0002-token-v8-tema-dan-tipografi.md` (folder `docs/adr` di induk, di luar repo).
Dasar: keputusan Surya B3, B2, B7 dan rekomendasi pm A1, A2 (`pertanyaan.md`, "Keputusan Surya").

## 1. Rekomendasi singkat

- Nama token tetap (tidak ada alias, tidak ada halaman yang disentuh). Nama brief dipetakan di ADR 0002 bagian 1.
- Empat nilai warna berubah, semuanya ditandai **usulan**: latar terang `kapur`, `latar-app`, `sidebar` → `#F4F8F6` (nilai `bg.app` brief), dan `garis-kuat` gelap → `#798781` (satu-satunya pasangan v7 yang gagal). 55 token warna lain **dipertahankan** dari v7, termasuk semua warna status (tidak ada hex status baru).
- Hasil skrip: **212 LOLOS, 0 GAGAL** dari 212 pasangan (106 per tema). Pasangan yang memang gagal (putih di papan gelap, tinta gelap di stabilo, dan lainnya) dicatat di bagian 5 sebagai pasangan terlarang dengan aturan dan tes yang mencegahnya.
- Huruf Inter, gaya `isian` 16 px untuk kolom isian HP, `motion-masuk` 240 ms, `shadow-popover` baru, `shadow-aksi` emerald.

## 2. Tabel lengkap token warna v8 (terang dan gelap)

Dibuat oleh skrip (`tabel-v8.mjs`), bukan diketik tangan. "dipertahankan" = sama dengan v7.

| Token repo | Nama brief | Terang v8 | Gelap v8 | Keterangan |
|---|---|---|---|---|
| `kapur` | bg.app (halaman tanpa menu) | `#F4F8F6` | `#0F1714` | terang **usulan**, v7 #F5F7F6 |
| `kapur-raised` | bg.card | `#FFFFFF` | `#1A2521` | dipertahankan |
| `garis` | - | `#E2E8E4` | `#2A3632` | dipertahankan |
| `garis-kuat` | border.input | `#7B8680` | `#798781` | gelap **usulan**, v7 #6B7A74 |
| `tinta` | ink | `#111C18` | `#E8ECEA` | dipertahankan |
| `tinta-muted` | ink.muted | `#52605A` | `#9AA7A2` | dipertahankan |
| `papan` | primary | `#0A7655` | `#45C795` | dipertahankan |
| `papan-deep` | primary.deep (hover, tekan) | `#075E44` | `#74DBB4` | dipertahankan |
| `papan-soft` | bg.soft | `#DFF3EA` | `#163D30` | dipertahankan |
| `on-papan` | teks di atas primary | `#FFFFFF` | `#0C2A22` | dipertahankan |
| `stabilo` | accent | `#F5C542` | `#F2C14E` | dipertahankan |
| `on-stabilo` | tinta di atas accent | `#2B2208` | `#2B2208` | dipertahankan |
| `hadir` | status.hadir | `#0A7655` | `#45C795` | dipertahankan |
| `hadir-soft` | - | `#DFF3EA` | `#163D30` | dipertahankan |
| `telat` | status.telat | `#A65800` | `#F0B65A` | dipertahankan |
| `telat-soft` | - | `#FFF1DB` | `#3A2A10` | dipertahankan |
| `izin` | status.izin | `#1F5FD6` | `#93B6FA` | dipertahankan |
| `izin-soft` | - | `#E7EFFE` | `#1C2944` | dipertahankan |
| `sakit` | status.sakit | `#7444D6` | `#C7AAF7` | dipertahankan |
| `sakit-soft` | - | `#F0EAFD` | `#2C2142` | dipertahankan |
| `alpa` | status.alpa | `#C42B2B` | `#F28B8B` | dipertahankan |
| `alpa-soft` | - | `#FDE8E8` | `#3D1C1C` | dipertahankan |
| `papan-tipis` | - | `#F0F8F4` | `#15211D` | dipertahankan |
| `sidebar` | - | `#F4F8F6` | `#0D1412` | terang **usulan**, v7 #F3F6F4 |
| `sidebar-hover` | - | `#E7EDEA` | `#141C19` | dipertahankan |
| `sidebar-aktif` | - | `#FFFFFF` | `#1F2C27` | dipertahankan |
| `sidebar-garis` | - | `#E6ECE9` | `#25302B` | dipertahankan |
| `on-sidebar` | - | `#111C18` | `#E8ECEA` | dipertahankan |
| `sidebar-muted` | - | `#52605A` | `#9AA7A2` | dipertahankan |
| `focus` | fokus (primary) | `#0A7655` | `#45C795` | dipertahankan |
| `latar-app` | bg.app | `#F4F8F6` | `#0D1412` | terang **usulan**, v7 #F3F6F4 |
| `ubin` | - | `#F5F8F6` | `#18221E` | dipertahankan |
| `hairline` | - | `#EBF0ED` | `#26312C` | dipertahankan |
| `track` | - | `#E6ECE8` | `#2A3531` | dipertahankan |
| `batas-lembut` | - | `#D8E0DB` | `#34413B` | dipertahankan |
| `papan-hero` | primary.deep (kartu hero) | `#0A5A42` | `#173B31` | dipertahankan |
| `on-papan-hero` | - | `#FFFFFF` | `#F2F6F4` | dipertahankan |
| `papan-hero-muted` | - | `#C4E6D7` | `#B9D0C6` | dipertahankan |
| `stabilo-soft` | - | `#FFF0C2` | `#3A2F10` | dipertahankan |
| `on-stabilo-soft` | - | `#5F440A` | `#F2D58A` | dipertahankan |
| `grafik-batang` | chart.inactive | `#3E9B7A` | `#4F8F79` | dipertahankan |
| `grafik-target` | - | `#7B8680` | `#7D8C86` | dipertahankan |
| `delta-baik` | - | `#0A7655` | `#74DBB4` | dipertahankan |
| `delta-baik-soft` | - | `#DFF3EA` | `#163D30` | dipertahankan |
| `delta-buruk` | - | `#C42B2B` | `#F28B8B` | dipertahankan |
| `delta-buruk-soft` | - | `#FDE8E8` | `#3D1C1C` | dipertahankan |
| `delta-netral` | - | `#52605A` | `#AAB6B1` | dipertahankan |
| `delta-netral-soft` | - | `#EEF2F0` | `#26312C` | dipertahankan |
| `avatar-1` | - | `#DCF2E8` | `#22362E` | dipertahankan |
| `on-avatar-1` | - | `#1B6249` | `#B5D6C8` | dipertahankan |
| `avatar-2` | - | `#FCEFD4` | `#3A3220` | dipertahankan |
| `on-avatar-2` | - | `#6E4B00` | `#E6D3A6` | dipertahankan |
| `avatar-3` | - | `#E0EBFD` | `#22303F` | dipertahankan |
| `on-avatar-3` | - | `#1F4FA8` | `#B8CCE6` | dipertahankan |
| `avatar-4` | - | `#FDE4E4` | `#3D2626` | dipertahankan |
| `on-avatar-4` | - | `#962C2C` | `#EBC0C0` | dipertahankan |
| `avatar-5` | - | `#ECE6FD` | `#2D2940` | dipertahankan |
| `on-avatar-5` | - | `#5534AE` | `#CEC6EC` | dipertahankan |

### Nilai brief yang tidak diambil, dan alasannya

| Brief | Nilai brief | Nilai v8 | Alasan |
|---|---|---|---|
| `primary` | `#1E5B4B` / `#5FB89A` | `papan` `#0A7655` / `#45C795` dipertahankan | B3. `#1E5B4B` di kartu gelap 1,99:1 (bagian 5) |
| `primary.deep` | `#143F34` / `#7CCBAF` | `papan-deep` `#075E44` / `#74DBB4`, `papan-hero` `#0A5A42` / `#173B31` dipertahankan | Hover dan hero dipisah (ADR 0002 bagian 1); hero gelap harus gelap agar teks terang 11,29:1 |
| `bg.card` gelap | `#16201C` | `kapur-raised` `#1A2521` dipertahankan | Nilai v7 lolos semua (A2: hitungan, bukan selera) |
| `bg.app` gelap | `#0F1613` | `latar-app` `#0D1412` dipertahankan | Idem |
| `bg.soft` | `#E3EFEA` / `#1D3A31` | `papan-soft` `#DFF3EA` / `#163D30` dipertahankan | Dipakai chip Hadir (A1); selisih nyaris tak terlihat; nilai v7 sudah lolos |
| `accent` terang | `#F2C14E` | `stabilo` `#F5C542` dipertahankan (gelap `#F2C14E` sama dengan brief) | Tinta di atasnya 9,70:1; tidak ada alasan hitung untuk mengganti |
| `ink` | `#1B2421` / `#E8F0EC` | `tinta` `#111C18` / `#E8ECEA` dipertahankan | B3; v7 lebih kontras (17,45:1 di kartu) |
| `ink.muted` | "turunkan dari ink" | `tinta-muted` `#52605A` / `#9AA7A2` dipertahankan | Lihat bagian 3: v7 di sisi aman batas turunan |
| `border.input` terang | `#848C84` | `garis-kuat` `#7B8680` dipertahankan | Brief gagal di `papan-soft` (2,99:1); v7 terburuk 3,18:1 |
| `chart.inactive` | `#5F9F89` | `grafik-batang` `#3E9B7A` / `#4F8F79` dipertahankan | Brief gagal di latar v8 (2,88:1) dan ubin (2,89:1); v7 terburuk 3,18:1 |
| `status.alpa` | `#B53434` | `alpa` `#C42B2B` / `#F28B8B` dipertahankan | B7. `#B53434` di kartu gelap 2,63:1 |
| `status.hadir` | "hijau lembut + label" | `hadir` `#0A7655` / `#45C795` di atas `hadir-soft` `#DFF3EA` / `#163D30` dipertahankan | A1: sudah hijau lembut dengan huruf H dan kata; 4,86:1 / 5,65:1 |

### Bagian yang bukan warna

| Token | v7 | v8 | Status |
|---|---|---|---|
| `type.families.sans` | Plus Jakarta Sans, system-ui, -apple-system, Segoe UI, sans-serif | `Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | berubah (B2) |
| `type.families.brand` | - | `"Plus Jakarta Sans", system-ui, sans-serif` | baru; hanya tulisan merek |
| gaya `isian` | - | 16 px / 24 px / 400 | baru (C12); kolom isian di bawah 1024 px |
| gaya lain (`display` 40/700, `h1` 28/700, `h2` 20/600, `body` 15, `isi` 14, `small` 13, `judul-kartu` 16/600, `mini` 12, `sumbu` 11, `angka*` 700 tabular) | | sama | dipertahankan (D2, D3 untuk Surya) |
| `radius-*` (6, 10, 16, 9999, kontrol 12, ubin 14, kartu 20) | | sama | dipertahankan |
| `space-*`, `--spacing` 4 px | | sama | dipertahankan |
| `shadow-kartu` | `0 1px 2px rgba(20, 63, 52, 0.05), 0 10px 28px rgba(20, 63, 52, 0.06)` | sama | dipertahankan |
| `shadow-hero` | `0 14px 34px rgba(20, 63, 52, 0.28)` | sama | dipertahankan |
| `shadow-aksi` | `0 4px 12px rgba(30, 91, 75, 0.25)` (warna papan v4) | `0 4px 12px rgba(10, 118, 85, 0.25)` | **usulan** (warna papan v7) |
| `shadow-popover` | literal di `base.css:371` | `0 12px 28px -10px rgba(0, 0, 0, 0.28), 0 2px 6px -2px rgba(0, 0, 0, 0.12)` | baru, nilai sama dengan literal sekarang |
| `motion-cepat` | 120 ms | 120 ms | dipertahankan |
| `motion-biasa` | 200 ms | 200 ms | dipertahankan |
| `motion-masuk` | 320 ms | 240 ms | **usulan** (brief 120-240 ms; C12) |
| `motion-rayakan` | 600 ms | 600 ms | dipertahankan, satu-satunya pengecualian (centang berhasil, sekali) |
| `ease-masuk`, `ease-keluar` | | sama | dipertahankan |

Bayangan tidak punya nilai per tema (`build-tokens.mjs` tidak mendukungnya); di tema gelap kartu dibedakan oleh warna permukaan (`latar-app`/`kapur-raised` gelap 1,18:1) dan bayangan hampir tak terlihat. Tidak diubah di v8.

## 3. Turunan `ink.muted` dan ruang sisa non-teks

Brief meminta `ink.muted` diturunkan dari `ink`. Skrip mencampur `tinta` ke arah kartu sampai rasio terburuk di semua permukaan teks (kapur, kartu, latar, ubin, `papan-soft`, `papan-tipis`, menu, hover menu) tepat ≥ 4,8 (4,5 + margin 0,3). Nilai v7 sudah berada di sisi aman batas itu, jadi **dipertahankan**:

- terang: batas turunan `#616866` (terburuk 4,81); v7 `#52605A` terburuk 5,57.
- gelap: batas turunan `#9FA5A2` (terburuk 4,80); v7 `#9AA7A2` terburuk 4,83 (di `papan-soft` gelap). Tipis tetapi lolos; tes mengunci pasangan ini.

Ruang sisa terburuk non-teks (≥ 3): `garis-kuat` 3,18 (terang, di hover menu) dan 3,21 (gelap, di `papan-soft`); `grafik-batang` 3,18 (terang, ubin dan latar) dan 4,16 (gelap); cincin fokus 4,86 dan 5,65. Batas tipis ini alasan pasangan-pasangan itu masuk `tokens.test.ts`.

## 4. Perintah dan keluaran

Skrip ada di scratchpad sesi sa (bisa hilang saat dibersihkan; bukti tetap di bawah, dan bagian 6 memindahkan pasangan yang sama ke `tokens.test.ts` sebagai penjaga permanen):

- `/private/tmp/claude-501/s/741465004846/scratchpad/kontras-v8.mjs` (matriks utama; rumus sama dengan `packages/ui/src/contrast.ts` dan skrip R0 qa `r0/skrip/kontras.mjs`). Nilai v8 hanya ditulis di blok `CHANGES`; sisanya dibaca dari `tokens.json` v7.
- `/private/tmp/claude-501/s/741465004846/scratchpad/cari-garis-kuat-gelap.mjs` (pencarian nilai `garis-kuat` gelap).
- `/private/tmp/claude-501/s/741465004846/scratchpad/hero-tint.mjs` (teks di atas pelat tembus pandang kartu hero).
- `/private/tmp/claude-501/s/741465004846/scratchpad/tabel-v8.mjs` (tabel bagian 2).

Blok perubahan di `kontras-v8.mjs`:

```js
const CHANGES = {
  light: { 'kapur': '#F4F8F6', 'latar-app': '#F4F8F6', 'sidebar': '#F4F8F6' },
  dark: { 'garis-kuat': '#798781' }, // v7 #6B7A74 hanya 2,67:1 di papan-soft gelap; nilai dari cari-garis-kuat-gelap.mjs
};
```

### 4.1 Pencarian `garis-kuat` gelap (satu-satunya GAGAL v7, diperbaiki sebelum dimasukkan)

Putaran pertama `kontras-v8.mjs` (dengan `garis-kuat` gelap v7) memberi `211 LOLOS, 1 GAGAL`:
`GAGAL   2.67    3  garis-kuat / papan-soft (non-teks)  #6B7A74 / #163D30  -- batas kolom isian`.
Perbaikan: campur v7 ke putih sesedikit mungkin sampai ≥ 3,2 di semua permukaan gelap tempat kolom isian bisa berada.

```
$ node cari-garis-kuat-gelap.mjs
usulan garis-kuat gelap #798781
  #798781 / kapur #0F1714: 4.85   (v7 #6B7A74: 4.04)
  #798781 / kapur-raised #1A2521: 4.21   (v7 #6B7A74: 3.50)
  #798781 / latar-app #0D1412: 4.97   (v7 #6B7A74: 4.14)
  #798781 / ubin #18221E: 4.35   (v7 #6B7A74: 3.62)
  #798781 / papan-soft #163D30: 3.21   (v7 #6B7A74: 2.67)
  #798781 / papan-tipis #15211D: 4.42   (v7 #6B7A74: 3.68)
  #798781 / sidebar-hover #141C19: 4.62   (v7 #6B7A74: 3.85)
  #798781 / sidebar-aktif #1F2C27: 3.86   (v7 #6B7A74: 3.22)
```

### 4.2 Teks di atas pelat kartu hero (`bg-on-papan-hero/10`, `features/papan/v3.tsx:187,194`)

```
$ node hero-tint.mjs
terang: pelat #236B55; papan-hero-muted #C4E6D7 4.73 (min 4.5); on-papan-hero #FFFFFF 6.35 (min 4.5)
gelap: pelat #2D4E45; papan-hero-muted #B9D0C6 5.64 (min 4.5); on-papan-hero #F2F6F4 8.42 (min 4.5)
```

### 4.3 Matriks utama (keluaran lengkap)

`[v7 x.xx]` = rasio pasangan yang sama dengan nilai v7, hanya dicetak bila salah satu warnanya berubah. Bagian B adalah pasangan terlarang (dicetak huruf kecil karena memang tidak dipakai; lihat bagian 5).

```
$ node kontras-v8.mjs design/ds/absah/tokens.json
# A. TOKEN v8 USULAN (v7 dari /Users/user/projects/absah/absah-app/design/ds/absah/tokens.json, versi 7, + perubahan:
#    light kapur: #F5F7F6 -> #F4F8F6
#    light latar-app: #F3F6F4 -> #F4F8F6
#    light sidebar: #F3F6F4 -> #F4F8F6
#    dark garis-kuat: #6B7A74 -> #798781
#    selain itu semua warna v7 dipertahankan)

## terang / 1 teks
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS  16.29  4.5  tinta / kapur (teks)  #111C18 / #F4F8F6  [v7 16.22]
LOLOS  17.45  4.5  tinta / kapur-raised (teks)  #111C18 / #FFFFFF
LOLOS  16.29  4.5  tinta / latar-app (teks)  #111C18 / #F4F8F6  [v7 16.04]
LOLOS  16.32  4.5  tinta / ubin (teks)  #111C18 / #F5F8F6
LOLOS  15.08  4.5  tinta / papan-soft (teks)  #111C18 / #DFF3EA
LOLOS  16.16  4.5  tinta / papan-tipis (teks)  #111C18 / #F0F8F4
LOLOS   6.17  4.5  tinta-muted / kapur (teks)  #52605A / #F4F8F6  [v7 6.14]
LOLOS   6.60  4.5  tinta-muted / kapur-raised (teks)  #52605A / #FFFFFF
LOLOS   6.17  4.5  tinta-muted / latar-app (teks)  #52605A / #F4F8F6  [v7 6.07]
LOLOS   6.18  4.5  tinta-muted / ubin (teks)  #52605A / #F5F8F6
LOLOS   5.71  4.5  tinta-muted / papan-soft (teks)  #52605A / #DFF3EA
LOLOS   6.11  4.5  tinta-muted / papan-tipis (teks)  #52605A / #F0F8F4
LOLOS  14.04  4.5  tinta / garis (teks)  #111C18 / #E2E8E4  -- titik latar masuk (auth-dots)
LOLOS   5.31  4.5  tinta-muted / garis (teks)  #52605A / #E2E8E4  -- titik latar masuk (auth-dots)

## terang / 2 menu
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS  16.29  4.5  on-sidebar / sidebar (teks)  #111C18 / #F4F8F6  [v7 16.04]
LOLOS  14.71  4.5  on-sidebar / sidebar-hover (teks)  #111C18 / #E7EDEA
LOLOS  17.45  4.5  on-sidebar / sidebar-aktif (teks)  #111C18 / #FFFFFF
LOLOS   6.17  4.5  sidebar-muted / sidebar (teks)  #52605A / #F4F8F6  [v7 6.07]
LOLOS   5.57  4.5  sidebar-muted / sidebar-hover (teks)  #52605A / #E7EDEA
LOLOS   5.62  4.5  papan / sidebar-aktif (teks)  #0A7655 / #FFFFFF  -- teks item aktif
LOLOS   5.25    3  focus / sidebar (non-teks)  #0A7655 / #F4F8F6  [v7 5.17]  -- cincin fokus di menu

## terang / 3 primary
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   5.25  4.5  papan / kapur (teks)  #0A7655 / #F4F8F6  [v7 5.22]  -- tautan, nav aktif
LOLOS   5.62  4.5  papan / kapur-raised (teks)  #0A7655 / #FFFFFF  -- tautan, nav aktif
LOLOS   5.25  4.5  papan / latar-app (teks)  #0A7655 / #F4F8F6  [v7 5.17]  -- tautan, nav aktif
LOLOS   5.26  4.5  papan / ubin (teks)  #0A7655 / #F5F8F6  -- tautan, nav aktif
LOLOS   4.86  4.5  papan / papan-soft (teks)  #0A7655 / #DFF3EA  -- tautan, nav aktif
LOLOS   5.20  4.5  papan / papan-tipis (teks)  #0A7655 / #F0F8F4  -- tautan, nav aktif
LOLOS   5.62  4.5  on-papan / papan (teks)  #FFFFFF / #0A7655  -- tombol utama
LOLOS   7.80  4.5  on-papan / papan-deep (teks)  #FFFFFF / #075E44  -- hover/tekan
LOLOS   7.80  4.5  papan-deep / kapur-raised (teks)  #075E44 / #FFFFFF  -- tautan hover
LOLOS   7.28  4.5  papan-deep / kapur (teks)  #075E44 / #F4F8F6  [v7 7.25]  -- tautan hover

## terang / 4 hero
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   8.22  4.5  on-papan-hero / papan-hero (teks)  #FFFFFF / #0A5A42
LOLOS   6.13  4.5  papan-hero-muted / papan-hero (teks)  #C4E6D7 / #0A5A42
LOLOS   8.22    3  on-papan-hero / papan-hero (besar)  #FFFFFF / #0A5A42  -- angka-hero 40 px

## terang / 5 accent
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   9.70  4.5  on-stabilo / stabilo (teks)  #2B2208 / #F5C542  -- tinta tetap gelap di kedua tema
LOLOS   7.98  4.5  on-stabilo-soft / stabilo-soft (teks)  #5F440A / #FFF0C2  -- lencana hitungan

## terang / 6 non-teks
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   3.52    3  garis-kuat / kapur (non-teks)  #7B8680 / #F4F8F6  [v7 3.51]  -- batas kolom isian
LOLOS   3.77    3  garis-kuat / kapur-raised (non-teks)  #7B8680 / #FFFFFF  -- batas kolom isian
LOLOS   3.52    3  garis-kuat / latar-app (non-teks)  #7B8680 / #F4F8F6  [v7 3.47]  -- batas kolom isian
LOLOS   3.53    3  garis-kuat / ubin (non-teks)  #7B8680 / #F5F8F6  -- batas kolom isian
LOLOS   3.26    3  garis-kuat / papan-soft (non-teks)  #7B8680 / #DFF3EA  -- batas kolom isian
LOLOS   3.49    3  garis-kuat / papan-tipis (non-teks)  #7B8680 / #F0F8F4  -- batas kolom isian
LOLOS   3.18    3  garis-kuat / sidebar-hover (non-teks)  #7B8680 / #E7EDEA  -- batas kolom isian
LOLOS   5.25    3  focus / kapur (non-teks)  #0A7655 / #F4F8F6  [v7 5.22]  -- cincin fokus
LOLOS   5.62    3  focus / kapur-raised (non-teks)  #0A7655 / #FFFFFF  -- cincin fokus
LOLOS   5.25    3  focus / latar-app (non-teks)  #0A7655 / #F4F8F6  [v7 5.17]  -- cincin fokus
LOLOS   5.26    3  focus / ubin (non-teks)  #0A7655 / #F5F8F6  -- cincin fokus
LOLOS   4.86    3  focus / papan-soft (non-teks)  #0A7655 / #DFF3EA  -- cincin fokus
LOLOS   5.62    3  focus / sidebar-aktif (non-teks)  #0A7655 / #FFFFFF  -- cincin fokus
LOLOS   6.60    3  tinta-muted / kapur-raised (non-teks)  #52605A / #FFFFFF  -- ikon fungsional abu
LOLOS   6.18    3  tinta-muted / ubin (non-teks)  #52605A / #F5F8F6  -- ikon fungsional abu
LOLOS   5.71    3  tinta-muted / papan-soft (non-teks)  #52605A / #DFF3EA  -- ikon fungsional abu
LOLOS   5.62    3  papan / kapur-raised (non-teks)  #0A7655 / #FFFFFF  -- ikon fungsional papan, kotak centang
LOLOS   4.86    3  papan / papan-soft (non-teks)  #0A7655 / #DFF3EA  -- ikon fungsional papan, kotak centang

## terang / 7 grafik
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   3.40    3  grafik-batang / kapur-raised (non-teks)  #3E9B7A / #FFFFFF  -- chart.inactive
LOLOS   3.18    3  grafik-batang / ubin (non-teks)  #3E9B7A / #F5F8F6  -- chart.inactive
LOLOS   3.18    3  grafik-batang / latar-app (non-teks)  #3E9B7A / #F4F8F6  [v7 3.13]  -- chart.inactive
LOLOS   3.77    3  grafik-target / kapur-raised (non-teks)  #7B8680 / #FFFFFF  -- garis target
LOLOS   3.53    3  grafik-target / ubin (non-teks)  #7B8680 / #F5F8F6  -- garis target
LOLOS   5.62    3  papan / kapur-raised (non-teks)  #0A7655 / #FFFFFF  -- batang hari ini
LOLOS   4.69    3  papan / track (non-teks)  #0A7655 / #E6ECE8  -- bilah progres

## terang / 8 status
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   4.86  4.5  hadir / hadir-soft (teks)  #0A7655 / #DFF3EA  -- chip
LOLOS   4.69  4.5  telat / telat-soft (teks)  #A65800 / #FFF1DB  -- chip
LOLOS   4.96  4.5  izin / izin-soft (teks)  #1F5FD6 / #E7EFFE  -- chip
LOLOS   5.05  4.5  sakit / sakit-soft (teks)  #7444D6 / #F0EAFD  -- chip
LOLOS   4.80  4.5  alpa / alpa-soft (teks)  #C42B2B / #FDE8E8  -- chip
LOLOS   5.62  4.5  hadir / kapur-raised (teks)  #0A7655 / #FFFFFF  -- teks/ikon status lepas
LOLOS   5.26  4.5  hadir / ubin (teks)  #0A7655 / #F5F8F6  -- teks/ikon status lepas
LOLOS   5.25  4.5  hadir / latar-app (teks)  #0A7655 / #F4F8F6  [v7 5.17]  -- teks/ikon status lepas
LOLOS   5.20  4.5  hadir / papan-tipis (teks)  #0A7655 / #F0F8F4  -- teks/ikon status lepas
LOLOS   4.86  4.5  hadir / papan-soft (teks)  #0A7655 / #DFF3EA  -- teks/ikon status lepas
LOLOS   5.23  4.5  telat / kapur-raised (teks)  #A65800 / #FFFFFF  -- teks/ikon status lepas
LOLOS   4.89  4.5  telat / ubin (teks)  #A65800 / #F5F8F6  -- teks/ikon status lepas
LOLOS   4.88  4.5  telat / latar-app (teks)  #A65800 / #F4F8F6  [v7 4.80]  -- teks/ikon status lepas
LOLOS   4.84  4.5  telat / papan-tipis (teks)  #A65800 / #F0F8F4  -- teks/ikon status lepas
LOLOS   4.52  4.5  telat / papan-soft (teks)  #A65800 / #DFF3EA  -- teks/ikon status lepas
LOLOS   5.73  4.5  izin / kapur-raised (teks)  #1F5FD6 / #FFFFFF  -- teks/ikon status lepas
LOLOS   5.36  4.5  izin / ubin (teks)  #1F5FD6 / #F5F8F6  -- teks/ikon status lepas
LOLOS   5.35  4.5  izin / latar-app (teks)  #1F5FD6 / #F4F8F6  [v7 5.26]  -- teks/ikon status lepas
LOLOS   5.30  4.5  izin / papan-tipis (teks)  #1F5FD6 / #F0F8F4  -- teks/ikon status lepas
LOLOS   4.95  4.5  izin / papan-soft (teks)  #1F5FD6 / #DFF3EA  -- teks/ikon status lepas
LOLOS   5.93  4.5  sakit / kapur-raised (teks)  #7444D6 / #FFFFFF  -- teks/ikon status lepas
LOLOS   5.55  4.5  sakit / ubin (teks)  #7444D6 / #F5F8F6  -- teks/ikon status lepas
LOLOS   5.54  4.5  sakit / latar-app (teks)  #7444D6 / #F4F8F6  [v7 5.45]  -- teks/ikon status lepas
LOLOS   5.49  4.5  sakit / papan-tipis (teks)  #7444D6 / #F0F8F4  -- teks/ikon status lepas
LOLOS   5.13  4.5  sakit / papan-soft (teks)  #7444D6 / #DFF3EA  -- teks/ikon status lepas
LOLOS   5.63  4.5  alpa / kapur-raised (teks)  #C42B2B / #FFFFFF  -- teks/ikon status lepas
LOLOS   5.27  4.5  alpa / ubin (teks)  #C42B2B / #F5F8F6  -- teks/ikon status lepas
LOLOS   5.26  4.5  alpa / latar-app (teks)  #C42B2B / #F4F8F6  [v7 5.18]  -- teks/ikon status lepas
LOLOS   5.21  4.5  alpa / papan-tipis (teks)  #C42B2B / #F0F8F4  -- teks/ikon status lepas
LOLOS   4.87  4.5  alpa / papan-soft (teks)  #C42B2B / #DFF3EA  -- teks/ikon status lepas
LOLOS   5.62  4.5  on-papan / hadir (teks)  #FFFFFF / #0A7655  -- huruf di atas warna status penuh
LOLOS   5.23  4.5  on-papan / telat (teks)  #FFFFFF / #A65800  -- huruf di atas warna status penuh
LOLOS   5.73  4.5  on-papan / izin (teks)  #FFFFFF / #1F5FD6  -- huruf di atas warna status penuh
LOLOS   5.93  4.5  on-papan / sakit (teks)  #FFFFFF / #7444D6  -- huruf di atas warna status penuh
LOLOS   5.63  4.5  on-papan / alpa (teks)  #FFFFFF / #C42B2B  -- huruf di atas warna status penuh
LOLOS   5.26  4.5  alpa / kapur (teks)  #C42B2B / #F4F8F6  [v7 5.24]  -- galat di latar halaman
LOLOS   4.80  4.5  alpa / alpa-soft (teks)  #C42B2B / #FDE8E8  -- banner galat / tombol hapus lembut

## terang / 9 delta
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   4.86  4.5  delta-baik / delta-baik-soft (teks)  #0A7655 / #DFF3EA
LOLOS   4.80  4.5  delta-buruk / delta-buruk-soft (teks)  #C42B2B / #FDE8E8
LOLOS   5.85  4.5  delta-netral / delta-netral-soft (teks)  #52605A / #EEF2F0

## terang / 9 avatar
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   6.20  4.5  on-avatar-1 / avatar-1 (teks)  #1B6249 / #DCF2E8
LOLOS   6.91  4.5  on-avatar-2 / avatar-2 (teks)  #6E4B00 / #FCEFD4
LOLOS   6.37  4.5  on-avatar-3 / avatar-3 (teks)  #1F4FA8 / #E0EBFD
LOLOS   6.46  4.5  on-avatar-4 / avatar-4 (teks)  #962C2C / #FDE4E4
LOLOS   6.95  4.5  on-avatar-5 / avatar-5 (teks)  #5534AE / #ECE6FD

## gelap / 1 teks
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS  15.28  4.5  tinta / kapur (teks)  #E8ECEA / #0F1714
LOLOS  13.24  4.5  tinta / kapur-raised (teks)  #E8ECEA / #1A2521
LOLOS  15.65  4.5  tinta / latar-app (teks)  #E8ECEA / #0D1412
LOLOS  13.70  4.5  tinta / ubin (teks)  #E8ECEA / #18221E
LOLOS  10.10  4.5  tinta / papan-soft (teks)  #E8ECEA / #163D30
LOLOS  13.90  4.5  tinta / papan-tipis (teks)  #E8ECEA / #15211D
LOLOS   7.31  4.5  tinta-muted / kapur (teks)  #9AA7A2 / #0F1714
LOLOS   6.33  4.5  tinta-muted / kapur-raised (teks)  #9AA7A2 / #1A2521
LOLOS   7.48  4.5  tinta-muted / latar-app (teks)  #9AA7A2 / #0D1412
LOLOS   6.55  4.5  tinta-muted / ubin (teks)  #9AA7A2 / #18221E
LOLOS   4.83  4.5  tinta-muted / papan-soft (teks)  #9AA7A2 / #163D30
LOLOS   6.65  4.5  tinta-muted / papan-tipis (teks)  #9AA7A2 / #15211D
LOLOS  10.54  4.5  tinta / garis (teks)  #E8ECEA / #2A3632  -- titik latar masuk (auth-dots)
LOLOS   5.04  4.5  tinta-muted / garis (teks)  #9AA7A2 / #2A3632  -- titik latar masuk (auth-dots)

## gelap / 2 menu
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS  15.65  4.5  on-sidebar / sidebar (teks)  #E8ECEA / #0D1412
LOLOS  14.56  4.5  on-sidebar / sidebar-hover (teks)  #E8ECEA / #141C19
LOLOS  12.17  4.5  on-sidebar / sidebar-aktif (teks)  #E8ECEA / #1F2C27
LOLOS   7.48  4.5  sidebar-muted / sidebar (teks)  #9AA7A2 / #0D1412
LOLOS   6.96  4.5  sidebar-muted / sidebar-hover (teks)  #9AA7A2 / #141C19
LOLOS   6.81  4.5  papan / sidebar-aktif (teks)  #45C795 / #1F2C27  -- teks item aktif
LOLOS   8.75    3  focus / sidebar (non-teks)  #45C795 / #0D1412  -- cincin fokus di menu

## gelap / 3 primary
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   8.55  4.5  papan / kapur (teks)  #45C795 / #0F1714  -- tautan, nav aktif
LOLOS   7.41  4.5  papan / kapur-raised (teks)  #45C795 / #1A2521  -- tautan, nav aktif
LOLOS   8.75  4.5  papan / latar-app (teks)  #45C795 / #0D1412  -- tautan, nav aktif
LOLOS   7.66  4.5  papan / ubin (teks)  #45C795 / #18221E  -- tautan, nav aktif
LOLOS   5.65  4.5  papan / papan-soft (teks)  #45C795 / #163D30  -- tautan, nav aktif
LOLOS   7.78  4.5  papan / papan-tipis (teks)  #45C795 / #15211D  -- tautan, nav aktif
LOLOS   7.19  4.5  on-papan / papan (teks)  #0C2A22 / #45C795  -- tombol utama
LOLOS   9.15  4.5  on-papan / papan-deep (teks)  #0C2A22 / #74DBB4  -- hover/tekan
LOLOS   9.42  4.5  papan-deep / kapur-raised (teks)  #74DBB4 / #1A2521  -- tautan hover
LOLOS  10.87  4.5  papan-deep / kapur (teks)  #74DBB4 / #0F1714  -- tautan hover

## gelap / 4 hero
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS  11.29  4.5  on-papan-hero / papan-hero (teks)  #F2F6F4 / #173B31
LOLOS   7.56  4.5  papan-hero-muted / papan-hero (teks)  #B9D0C6 / #173B31
LOLOS  11.29    3  on-papan-hero / papan-hero (besar)  #F2F6F4 / #173B31  -- angka-hero 40 px

## gelap / 5 accent
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   9.37  4.5  on-stabilo / stabilo (teks)  #2B2208 / #F2C14E  -- tinta tetap gelap di kedua tema
LOLOS   9.20  4.5  on-stabilo-soft / stabilo-soft (teks)  #F2D58A / #3A2F10  -- lencana hitungan

## gelap / 6 non-teks
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   4.85    3  garis-kuat / kapur (non-teks)  #798781 / #0F1714  [v7 4.04]  -- batas kolom isian
LOLOS   4.21    3  garis-kuat / kapur-raised (non-teks)  #798781 / #1A2521  [v7 3.50]  -- batas kolom isian
LOLOS   4.97    3  garis-kuat / latar-app (non-teks)  #798781 / #0D1412  [v7 4.14]  -- batas kolom isian
LOLOS   4.35    3  garis-kuat / ubin (non-teks)  #798781 / #18221E  [v7 3.62]  -- batas kolom isian
LOLOS   3.21    3  garis-kuat / papan-soft (non-teks)  #798781 / #163D30  [v7 2.67]  -- batas kolom isian
LOLOS   4.42    3  garis-kuat / papan-tipis (non-teks)  #798781 / #15211D  [v7 3.68]  -- batas kolom isian
LOLOS   4.62    3  garis-kuat / sidebar-hover (non-teks)  #798781 / #141C19  [v7 3.85]  -- batas kolom isian
LOLOS   8.55    3  focus / kapur (non-teks)  #45C795 / #0F1714  -- cincin fokus
LOLOS   7.41    3  focus / kapur-raised (non-teks)  #45C795 / #1A2521  -- cincin fokus
LOLOS   8.75    3  focus / latar-app (non-teks)  #45C795 / #0D1412  -- cincin fokus
LOLOS   7.66    3  focus / ubin (non-teks)  #45C795 / #18221E  -- cincin fokus
LOLOS   5.65    3  focus / papan-soft (non-teks)  #45C795 / #163D30  -- cincin fokus
LOLOS   6.81    3  focus / sidebar-aktif (non-teks)  #45C795 / #1F2C27  -- cincin fokus
LOLOS   6.33    3  tinta-muted / kapur-raised (non-teks)  #9AA7A2 / #1A2521  -- ikon fungsional abu
LOLOS   6.55    3  tinta-muted / ubin (non-teks)  #9AA7A2 / #18221E  -- ikon fungsional abu
LOLOS   4.83    3  tinta-muted / papan-soft (non-teks)  #9AA7A2 / #163D30  -- ikon fungsional abu
LOLOS   7.41    3  papan / kapur-raised (non-teks)  #45C795 / #1A2521  -- ikon fungsional papan, kotak centang
LOLOS   5.65    3  papan / papan-soft (non-teks)  #45C795 / #163D30  -- ikon fungsional papan, kotak centang

## gelap / 7 grafik
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   4.16    3  grafik-batang / kapur-raised (non-teks)  #4F8F79 / #1A2521  -- chart.inactive
LOLOS   4.30    3  grafik-batang / ubin (non-teks)  #4F8F79 / #18221E  -- chart.inactive
LOLOS   4.92    3  grafik-batang / latar-app (non-teks)  #4F8F79 / #0D1412  -- chart.inactive
LOLOS   4.49    3  grafik-target / kapur-raised (non-teks)  #7D8C86 / #1A2521  -- garis target
LOLOS   4.64    3  grafik-target / ubin (non-teks)  #7D8C86 / #18221E  -- garis target
LOLOS   7.41    3  papan / kapur-raised (non-teks)  #45C795 / #1A2521  -- batang hari ini
LOLOS   5.97    3  papan / track (non-teks)  #45C795 / #2A3531  -- bilah progres

## gelap / 8 status
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   5.65  4.5  hadir / hadir-soft (teks)  #45C795 / #163D30  -- chip
LOLOS   7.60  4.5  telat / telat-soft (teks)  #F0B65A / #3A2A10  -- chip
LOLOS   7.11  4.5  izin / izin-soft (teks)  #93B6FA / #1C2944  -- chip
LOLOS   7.50  4.5  sakit / sakit-soft (teks)  #C7AAF7 / #2C2142  -- chip
LOLOS   6.40  4.5  alpa / alpa-soft (teks)  #F28B8B / #3D1C1C  -- chip
LOLOS   7.41  4.5  hadir / kapur-raised (teks)  #45C795 / #1A2521  -- teks/ikon status lepas
LOLOS   7.66  4.5  hadir / ubin (teks)  #45C795 / #18221E  -- teks/ikon status lepas
LOLOS   8.75  4.5  hadir / latar-app (teks)  #45C795 / #0D1412  -- teks/ikon status lepas
LOLOS   7.78  4.5  hadir / papan-tipis (teks)  #45C795 / #15211D  -- teks/ikon status lepas
LOLOS   5.65  4.5  hadir / papan-soft (teks)  #45C795 / #163D30  -- teks/ikon status lepas
LOLOS   8.68  4.5  telat / kapur-raised (teks)  #F0B65A / #1A2521  -- teks/ikon status lepas
LOLOS   8.97  4.5  telat / ubin (teks)  #F0B65A / #18221E  -- teks/ikon status lepas
LOLOS  10.25  4.5  telat / latar-app (teks)  #F0B65A / #0D1412  -- teks/ikon status lepas
LOLOS   9.11  4.5  telat / papan-tipis (teks)  #F0B65A / #15211D  -- teks/ikon status lepas
LOLOS   6.62  4.5  telat / papan-soft (teks)  #F0B65A / #163D30  -- teks/ikon status lepas
LOLOS   7.75  4.5  izin / kapur-raised (teks)  #93B6FA / #1A2521  -- teks/ikon status lepas
LOLOS   8.02  4.5  izin / ubin (teks)  #93B6FA / #18221E  -- teks/ikon status lepas
LOLOS   9.16  4.5  izin / latar-app (teks)  #93B6FA / #0D1412  -- teks/ikon status lepas
LOLOS   8.14  4.5  izin / papan-tipis (teks)  #93B6FA / #15211D  -- teks/ikon status lepas
LOLOS   5.91  4.5  izin / papan-soft (teks)  #93B6FA / #163D30  -- teks/ikon status lepas
LOLOS   7.91  4.5  sakit / kapur-raised (teks)  #C7AAF7 / #1A2521  -- teks/ikon status lepas
LOLOS   8.18  4.5  sakit / ubin (teks)  #C7AAF7 / #18221E  -- teks/ikon status lepas
LOLOS   9.34  4.5  sakit / latar-app (teks)  #C7AAF7 / #0D1412  -- teks/ikon status lepas
LOLOS   8.30  4.5  sakit / papan-tipis (teks)  #C7AAF7 / #15211D  -- teks/ikon status lepas
LOLOS   6.03  4.5  sakit / papan-soft (teks)  #C7AAF7 / #163D30  -- teks/ikon status lepas
LOLOS   6.65  4.5  alpa / kapur-raised (teks)  #F28B8B / #1A2521  -- teks/ikon status lepas
LOLOS   6.87  4.5  alpa / ubin (teks)  #F28B8B / #18221E  -- teks/ikon status lepas
LOLOS   7.85  4.5  alpa / latar-app (teks)  #F28B8B / #0D1412  -- teks/ikon status lepas
LOLOS   6.98  4.5  alpa / papan-tipis (teks)  #F28B8B / #15211D  -- teks/ikon status lepas
LOLOS   5.07  4.5  alpa / papan-soft (teks)  #F28B8B / #163D30  -- teks/ikon status lepas
LOLOS   7.19  4.5  on-papan / hadir (teks)  #0C2A22 / #45C795  -- huruf di atas warna status penuh
LOLOS   8.43  4.5  on-papan / telat (teks)  #0C2A22 / #F0B65A  -- huruf di atas warna status penuh
LOLOS   7.53  4.5  on-papan / izin (teks)  #0C2A22 / #93B6FA  -- huruf di atas warna status penuh
LOLOS   7.68  4.5  on-papan / sakit (teks)  #0C2A22 / #C7AAF7  -- huruf di atas warna status penuh
LOLOS   6.45  4.5  on-papan / alpa (teks)  #0C2A22 / #F28B8B  -- huruf di atas warna status penuh
LOLOS   7.67  4.5  alpa / kapur (teks)  #F28B8B / #0F1714  -- galat di latar halaman
LOLOS   6.40  4.5  alpa / alpa-soft (teks)  #F28B8B / #3D1C1C  -- banner galat / tombol hapus lembut

## gelap / 9 delta
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   7.19  4.5  delta-baik / delta-baik-soft (teks)  #74DBB4 / #163D30
LOLOS   6.40  4.5  delta-buruk / delta-buruk-soft (teks)  #F28B8B / #3D1C1C
LOLOS   6.44  4.5  delta-netral / delta-netral-soft (teks)  #AAB6B1 / #26312C

## gelap / 9 avatar
hasil  rasio  min  pasangan (fg / bg)  nilai
LOLOS   8.21  4.5  on-avatar-1 / avatar-1 (teks)  #B5D6C8 / #22362E
LOLOS   8.59  4.5  on-avatar-2 / avatar-2 (teks)  #E6D3A6 / #3A3220
LOLOS   8.20  4.5  on-avatar-3 / avatar-3 (teks)  #B8CCE6 / #22303F
LOLOS   8.53  4.5  on-avatar-4 / avatar-4 (teks)  #EBC0C0 / #3D2626
LOLOS   8.59  4.5  on-avatar-5 / avatar-5 (teks)  #CEC6EC / #2D2940

RINGKAS A: 212 LOLOS, 0 GAGAL dari 212 pasangan.

# B. PASANGAN TERLARANG (bukti mengapa aturan ada; tidak boleh dipakai di komponen)
gagal   2.13  4.5  teks putih di atas papan gelap (on-papan terang dipakai di gelap)  #FFFFFF / #45C795
gagal   1.68  4.5  teks putih di atas papan-deep gelap  #FFFFFF / #74DBB4
gagal   1.41  4.5  tinta gelap (#E8ECEA) di atas stabilo gelap (tinta ikut tema)  #E8ECEA / #F2C14E
gagal   2.81  4.5  papan TERANG #0A7655 di atas kartu gelap (lupa varian gelap)  #0A7655 / #1A2521
gagal   3.32  4.5  papan TERANG #0A7655 di atas latar gelap  #0A7655 / #0D1412
gagal   2.80  4.5  alpa TERANG #C42B2B di atas kartu gelap  #C42B2B / #1A2521
gagal   1.99  4.5  brief #1E5B4B di atas kartu gelap (dibatalkan B3)  #1E5B4B / #1A2521
gagal   2.63  4.5  brief #B53434 di atas kartu gelap (dibatalkan B7)  #B53434 / #1A2521
gagal   1.46    3  papan (cincin fokus) langsung di atas papan-hero terang, tanpa jeda kapur  #0A7655 / #0A5A42
lolos   5.78    3  papan (cincin fokus) langsung di atas papan-hero gelap, tanpa jeda kapur  #45C795 / #173B31
lolos   5.25    3  cincin fokus terang di atas jeda kapur (yang sebenarnya digambar)  #0A7655 / #F4F8F6
lolos   8.55    3  cincin fokus gelap di atas jeda kapur (yang sebenarnya digambar)  #45C795 / #0F1714
gagal   1.62    3  stabilo terang sebagai tepi tombol di atas kartu putih (non-teks)  #F5C542 / #FFFFFF
gagal   1.51    3  stabilo terang sebagai tepi tombol di atas latar app  #F5C542 / #F4F8F6

# C. TURUNAN ink.muted: campur tinta ke permukaan paling terang/gelap sampai rasio terburuk >= 4,5 + margin 0,3
terang: batas terang-tergelap yang lolos 4,8 = #616866 (terburuk 4.81); v7 tinta-muted #52605A terburuk 5.57 -> v7 dipertahankan (sudah di sisi aman batas)
gelap : batas terang-tergelap yang lolos 4,8 = #9FA5A2 (terburuk 4.80); v7 tinta-muted #9AA7A2 terburuk 4.83 -> v7 dipertahankan (sudah di sisi aman batas)

# D. RUANG SISA non-teks (rasio terburuk v8 per token di permukaan tempat ia dipakai)
light: garis-kuat terburuk 3.18 | grafik-batang terburuk 3.18 | focus terburuk 4.86
dark: garis-kuat terburuk 3.21 | grafik-batang terburuk 4.16 | focus terburuk 5.65
brief border.input #848C84 di papan-soft terang 2.99, di latar-app v8 3.23
brief chart.inactive #5F9F89 di latar-app v8 2.88, di ubin 2.89, di kartu 3.09

# E. PEMBEDA PERMUKAAN (info, bukan ambang WCAG; kartu dibedakan bayangan)
terang latar-app/kapur-raised: v7 1.088 v8 1.071  (#F4F8F6 / #FFFFFF)   gelap v8 1.182
terang sidebar/sidebar-hover: v7 1.090 v8 1.108  (#F4F8F6 / #E7EDEA)   gelap v8 1.075
terang sidebar-hover/sidebar-aktif: v7 1.186 v8 1.186  (#E7EDEA / #FFFFFF)   gelap v8 1.197
terang latar-app/ubin: v7 1.018 v8 1.002  (#F4F8F6 / #F5F8F6)   gelap v8 1.143
terang kapur-raised/ubin: v7 1.069 v8 1.069  (#FFFFFF / #F5F8F6)   gelap v8 1.034
terang kapur-raised/papan-tipis: v7 1.080 v8 1.080  (#FFFFFF / #F0F8F4)   gelap v8 1.050
```

## 5. Pasangan terlarang dan aturan penggantinya

Tidak ada GAGAL yang dibiarkan: setiap pasangan gagal di bawah bukan nilai token yang dipakai, melainkan salah pakai yang mungkin terjadi. Aturan dan penjaganya:

| Pasangan (rasio) | Aturan | Penjaga |
|---|---|---|
| Putih di `papan` gelap (2,13), di `papan-deep` gelap (1,68) | Teks di atas papan selalu `text-on-papan` | `tokens.test.ts` pasangan `on-papan`/`papan` dua tema (ada); `repo-conventions.test.ts`: kelas `bg-papan` atau `bg-papan-deep` dalam satu `className` wajib bersama `text-on-papan` (baru) |
| `tinta` gelap di `stabilo` (1,41) | Teks di atas stabilo selalu `text-on-stabilo`, nilainya sama di kedua tema | Tes baru: `color['on-stabilo'].light === color['on-stabilo'].dark`; `repo-conventions`: `bg-stabilo` wajib bersama `text-on-stabilo` |
| `papan` terang di kartu gelap (2,81), di latar gelap (3,32); `alpa` terang di kartu gelap (2,80) | Warna hanya lewat variabel token; tidak ada nilai per tema di komponen | Lint larangan hex di `apps/**` (ada); `tema.spec.ts` + axe gelap (ada) |
| `#1E5B4B` (1,99) dan `#B53434` (2,63) di kartu gelap | Nilai brief yang dibatalkan B3 dan B7 tidak masuk `tokens.json` | Tes `statusHex` (ada) + tinjauan PR |
| Cincin `focus` langsung di `papan-hero` terang (1,46) | Kontrol yang bisa difokus di dalam kartu hero memakai `focus-visible:outline-on-papan-hero` (8,22 / 11,29). Sekarang tidak ada kontrol di hero | `tokens.test.ts`: pasangan `on-papan-hero`/`papan-hero` sebagai non-teks 3:1 (baru); tinjauan R2/R4. Axe tidak memeriksa cincin fokus |
| Tepi `stabilo` di kartu putih (1,62) dan latar (1,51) | Tidak wajib menurut WCAG 1.4.11: tombol dikenali dari labelnya (9,70:1). Stabilo tidak pernah menjadi cincin fokus atau satu-satunya penanda | Aturan lama `CLAUDE.md`; tidak diuji sebagai pasangan |

Catatan: cincin fokus yang sebenarnya digambar punya jeda `kapur` 2 px (`base.css:79-83`), jadi pasangan yang dinilai adalah `focus`/`kapur` (5,25 terang, 8,55 gelap).

## 6. Rencana uji untuk frontend dan qa

### 6.1 `packages/ui/src/tokens.test.ts`

Ganti daftar `PAIRS` yang ditulis satu per satu dengan matriks yang sama seperti `kontras-v8.mjs` bagian A (dibangun dengan perulangan, supaya permukaan baru otomatis ikut). Ambang: teks 4,5; teks besar 3; non-teks 3. Semua untuk `light` dan `dark`:

| Grup | fg | bg | Ambang |
|---|---|---|---|
| Teks | `tinta`, `tinta-muted` | `kapur`, `kapur-raised`, `latar-app`, `ubin`, `papan-soft`, `papan-tipis`, `garis` | 4,5 |
| Menu | `on-sidebar` | `sidebar`, `sidebar-hover`, `sidebar-aktif` | 4,5 |
| Menu | `sidebar-muted` | `sidebar`, `sidebar-hover` | 4,5 |
| Menu | `papan` | `sidebar-aktif` | 4,5 |
| Primary | `papan` | `kapur`, `kapur-raised`, `latar-app`, `ubin`, `papan-soft`, `papan-tipis` | 4,5 |
| Primary | `on-papan` | `papan`, `papan-deep` | 4,5 |
| Primary | `papan-deep` | `kapur`, `kapur-raised` | 4,5 |
| Hero | `on-papan-hero`, `papan-hero-muted` | `papan-hero` | 4,5 |
| Hero | `on-papan-hero`, `papan-hero-muted` | pelat hero = `mix(papan-hero, on-papan-hero, 0.1)` (fungsi `mix` kecil di tes) | 4,5 |
| Hero | `on-papan-hero` | `papan-hero` (cincin fokus di hero) | 3 |
| Accent | `on-stabilo` | `stabilo` | 4,5 |
| Accent | `on-stabilo-soft` | `stabilo-soft` | 4,5 |
| Batas isian | `garis-kuat` | `kapur`, `kapur-raised`, `latar-app`, `ubin`, `papan-soft`, `papan-tipis`, `sidebar-hover` | 3 |
| Fokus | `focus` | `kapur`, `kapur-raised`, `latar-app`, `ubin`, `papan-soft`, `sidebar`, `sidebar-aktif` | 3 |
| Ikon | `tinta-muted` | `kapur-raised`, `ubin`, `papan-soft` | 3 |
| Ikon | `papan` | `kapur-raised`, `papan-soft` | 3 |
| Grafik | `grafik-batang` | `kapur-raised`, `ubin`, `latar-app` | 3 |
| Grafik | `grafik-target` | `kapur-raised`, `ubin` | 3 |
| Grafik | `papan` | `kapur-raised`, `track` | 3 |
| Status | `hadir`, `telat`, `izin`, `sakit`, `alpa` | `<status>-soft`, `kapur-raised`, `ubin`, `latar-app`, `papan-tipis`, `papan-soft` | 4,5 |
| Status | `on-papan` | tiap warna status (huruf di atas status penuh) | 4,5 (ada) |
| Galat | `alpa` | `kapur`, `alpa-soft` | 4,5 |
| Delta | `delta-*` | `delta-*-soft` | 4,5 (ada) |
| Avatar | `on-avatar-n` | `avatar-n` | 4,5 (ada) |

Tes tambahan (bukan rasio):
1. `color['on-stabilo'].light === color['on-stabilo'].dark`.
2. `color.focus` sama dengan `color.papan` di kedua tema (cincin fokus hijau papan, bukan stabilo).
3. Gerak: setiap `motion.duration` ≤ 240 ms kecuali nama di `MOTION_EXCEPTIONS = ['motion-rayakan']`; daftar itu tidak boleh bertambah tanpa ADR.
4. Huruf: `tokens.css` memuat `--font-sans: var(--font-inter, Inter),` dan `--font-brand: var(--font-plus-jakarta,`; `build-tokens` melempar galat untuk kunci `families` yang tidak dikenal.
5. Gaya `isian` ada dengan `fontSize` `16px`.
6. `KNOWN_BELOW_LIMIT` tetap kosong. `statusHex` tetap mengunci lima pasang hex status (tidak ada hex status baru).
7. `CONTRAST_TABLE=1 pnpm --filter @absah/ui test` mencetak tabel untuk deskripsi PR; qa membandingkannya dengan bagian 4.3 (angka harus sama).

Bukti penjaga (rencana R1-2): qa mengubah satu nilai sengaja (mis. `garis-kuat` gelap kembali ke `#6B7A74`), memastikan `pnpm --filter @absah/ui test` gagal pada "garis-kuat / papan-soft (dark)", lalu mengembalikannya.

`repo-conventions.test.ts` (baru): dalam satu string `className`, `bg-papan`/`bg-papan-deep` wajib bersama `text-on-papan`, dan `bg-stabilo` wajib bersama `text-on-stabilo` (kecuali elemen tanpa teks, ditandai komentar pengecualian per baris).

### 6.2 E2E yang tetap bisa memverifikasi

- `apps/web/e2e/tema.spec.ts`: membaca `color.kapur` dari `@absah/ui/tokens`, jadi nilai baru `#F4F8F6` langsung dipakai tanpa ubah spec. Masih memverifikasi pilihan tema, muat ulang tanpa kedip, dan axe di Terang/Gelap. Tambahan yang disarankan: satu pemeriksaan huruf setelah `document.fonts.ready`, yaitu ada `FontFace` berstatus `loaded` yang keluarganya dibuat `next/font` untuk Inter (frontend memastikan nama keluarganya; jangan membandingkan string tetap).
- `apps/web/e2e/a11y.spec.ts`: axe WCAG 2.1 AA di 13 halaman admin + 3 halaman publik, terang dan gelap. Tetap berlaku tanpa ubahan. Batas yang perlu diketahui: axe memeriksa kontras teks, **bukan** non-teks 3:1 (batas isian, grafik, cincin fokus); itu hanya dijaga `tokens.test.ts`. Disarankan menambah `/izin/baru` dan `/izin` ke `ADMIN_PAGES` (formulir dan chip status di tema gelap, tempat `garis-kuat` berubah).
- Diukur ulang karena Inter mengubah lebar teks dan `isian` mengubah tinggi kolom HP: `sesi-lebar.spec.ts` (320-1880 px, huruf 130%; syarat B2), `kepadatan.spec`, dan `pnpm --filter @absah/web budget` sebelum/sesudah (huruf bukan JS, angka diharapkan tetap; dilaporkan).
- Storybook `test:a11y` (komponen, dua tema) tetap jalan.

### 6.3 Tangkapan sebelum dan sesudah

Nama dan cara ambil mengikuti `docs/ui-revamp/r0/README.md` (`<halaman>-<lebar>-<tema>.png`, 1440x900 dan 390x844, data demo fiktif, jam dipaku). Tangkapan R0 diambil dari working tree `ui/uix-02` yang kotor, jadi "sebelum" diambil ulang dari dasar kode R1 (setelah C8), lalu "sesudah" dari PR R1 dengan data dan jam yang sama.

| Halaman | Rute | Mengapa |
|---|---|---|
| `dasbor` | `/dasbor` | Latar, kartu, hero, grafik (`grafik-batang`), angka tabular |
| `beranda` | `/` | Menu samping (`sidebar` berubah), pintasan |
| `hari-ini-saya` | `/hari-ini` | Daftar HP, huruf |
| `sesi` | `/sesi/[id]` | Chip status di dua tema, footer HP, `sesi-lebar` |
| `izin` | `/izin` | Daftar datar UIX-02, chip status |
| `rekap` | `/rekap` | KPI, batang komposisi, angka tabular |
| `siswa` | `/siswa` | Tabel, kolom cari (`garis-kuat`) |
| `form-izin-baru` | `/izin/baru` | Kolom isian 16 px di 390, `garis-kuat` gelap, pilihan terpilih (`papan-soft`) |
| `masuk` | `/masuk` | `kapur` berubah, tulisan merek Plus Jakarta, panel |
| `portal` | `/portal` | `kapur` berubah, HP |
| `modal-sheet-status-390` | `/sesi/[id]`, ketuk nama | Pilihan status dan bayangan |
| `modal-palet-cari-1440` | Ctrl+K | `shadow-popover` |

Kios (`apps/kiosk`): satu tangkapan layar pindai sebelum/sesudah bila D4 = ikut Inter.

## 7. Dampak biaya dan keamanan

- Biaya infrastruktur: tidak ada. Satu berkas huruf per perangkat (di-cache); tidak masuk anggaran skrip. Per siswa per bulan: praktis Rp0.
- Keamanan dan UU PDP: huruf dilayani dari aplikasi sendiri (tidak ada permintaan ke Google Fonts yang membawa alamat IP guru, orang tua, atau siswa). Tidak ada perubahan skema, kontrak, endpoint, audit, atau retensi.
