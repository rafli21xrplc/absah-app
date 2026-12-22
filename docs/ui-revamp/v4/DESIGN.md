# Spesifikasi desain Absah v4 "lembut" untuk absah-app

Sumber: prototipe klik penuh (`prototype/`, 22 Desember 2026). Gambar jadinya di `acuan/`. Disusun terhadap `main` pada `8c427e6` (PR #110). Semua nama, sekolah, dan angka di prototipe karangan.

**Rasa yang dituju:** tenang dan menyatu. Menu, strip atas, dan isi duduk di satu latar hangat. Yang berisi informasi menjadi kartu putih dengan bayangan sangat halus. Pemisah dibuat dengan jarak, bukan garis. Satu kuning per layar menunjukkan langkah berikutnya.

## 1. Keputusan yang mengalahkan aturan lama

Aturan lama tercatat di `CLAUDE.md`, UIX-02, atau `docs/ui-revamp/pertanyaan.md`. Kolom kanan yang berlaku.

| Hal | Aturan lama | Berlaku sekarang | Dibereskan di |
|---|---|---|---|
| Palet (B3) | Emerald `#0A7655`; `#1E5B4B` tidak dipakai | Papan `#1E5B4B` | F1 |
| Netral | "Jangan kembali ke netral hangat" | Latar `#F6F8F4`, hangat tipis; teks tidak ikut menguning | F1 |
| Huruf (B2) | Plus Jakarta Sans, lalu Inter | Figtree untuk semua, termasuk tulisan merek | F1 |
| Warna status (B7) | Nilai v7 tetap | Nilai Bab 2 (Alpa `#AD3734`) | F1 |
| Tombol utama (B6) | Hijau; kuning hanya untuk yang belum beres | Kuning untuk SATU aksi utama halaman; hijau untuk aksi utama di dalam dialog, lembar, laci | F2 |
| Kartu (B1) | Halaman daftar datar, garis 1 px (UIX-02) | Kartu radius 24, bayangan halus, tanpa garis, di semua halaman staf | F2, F4 |
| Kepadatan (B5) | Kontrol 36, baris 36 atau 44 di laptop | Kontrol 44; baris 60 bila dua baris teks, 48 untuk `dense` | F2 |
| Permukaan isi (L1) | Area isi satu bidang `kapur-raised` | Area isi `latar-app`; hanya kartu yang putih | F3 |
| Strip atas laptop (L2, C6) | Tidak ada, Cari di menu samping | Ada, tanpa garis: Cari di kiri, akun di kanan. Lonceng **tidak** dibuat karena belum ada datanya | F3 |
| Item menu aktif | Pil putih dengan penanda 4 px | Pil putih dengan `shadow-halus`, tanpa penanda | F3 |
| Papan gerak | Popover tanpa animasi | Popover tetap tanpa animasi pada panelnya. Dialog, laci, dan isi halaman memakai Bab 7 | F2 |

Yang **tidak** berubah: istilah "Telat" di aplikasi (prototipe menulis "Terlambat"), pemilih sekolah di menu samping, sematkan menu V12, status selalu huruf + ikon + kata, tema gelap dua jalur, target sentuh 44 px di HP.

## 2. Warna

`tokens-v8.json` adalah pengganti utuh `design/ds/absah/tokens.json`. Nama token tetap, hanya `papan-hero-terang` yang baru. Pakai nama token di kode, jangan hex.

| Token | Terang lama | Terang baru | Gelap lama | Gelap baru |
|---|---|---|---|---|
| `kapur` | #F5F7F6 | **#F6F8F4** | #0F1714 | **#121916** |
| `kapur-raised` | #FFFFFF | **#FFFFFF** | #1A2521 | **#1A2420** |
| `garis` | #E2E8E4 | **#EBEFEA** | #2A3632 | **#26322C** |
| `garis-kuat` | #7B8680 | **#86928B** | #6B7A74 | **#7C8B83** |
| `tinta` | #111C18 | **#24312B** | #E8ECEA | **#E4ECE7** |
| `tinta-muted` | #52605A | **#58675F** | #9AA7A2 | **#A6B5AD** |
| `papan` | #0A7655 | **#1E5B4B** | #45C795 | **#6BC0A3** |
| `papan-deep` | #075E44 | **#174A3D** | #74DBB4 | **#86D0B7** |
| `papan-soft` | #DFF3EA | **#E8F2EC** | #163D30 | **#21392F** |
| `on-papan` | #FFFFFF | **#FFFFFF** | #0C2A22 | **#10201A** |
| `stabilo` | #F5C542 | **#F2C14E** | #F2C14E | **#F2C14E** |
| `on-stabilo` | #2B2208 | **#2A2718** | #2B2208 | **#2A2718** |
| `hadir` | #0A7655 | **#1A5C40** | #45C795 | **#97E0BE** |
| `hadir-soft` | #DFF3EA | **#E2F3E9** | #163D30 | **#21443A** |
| `telat` | #A65800 | **#7A5200** | #F0B65A | **#F2CB6B** |
| `telat-soft` | #FFF1DB | **#FCF0CF** | #3A2A10 | **#443714** |
| `izin` | #1F5FD6 | **#28568C** | #93B6FA | **#A6CAF5** |
| `izin-soft` | #E7EFFE | **#E4EFFB** | #1C2944 | **#20374F** |
| `sakit` | #7444D6 | **#5F4196** | #C7AAF7 | **#CDB8F1** |
| `sakit-soft` | #F0EAFD | **#EFE8FA** | #2C2142 | **#372B52** |
| `alpa` | #C42B2B | **#AD3734** | #F28B8B | **#FFA6A1** |
| `alpa-soft` | #FDE8E8 | **#FBE7E5** | #3D1C1C | **#47211F** |
| `papan-tipis` | #F0F8F4 | **#F6F8F4** | #15211D | **#121916** |
| `sidebar` | #F3F6F4 | **#F6F8F4** | #0D1412 | **#121916** |
| `sidebar-hover` | #E7EDEA | **#FCFDFB** | #141C19 | **#17201D** |
| `sidebar-aktif` | #FFFFFF | **#FFFFFF** | #1F2C27 | **#1A2420** |
| `sidebar-garis` | #E6ECE9 | **#EBEFEA** | #25302B | **#26322C** |
| `on-sidebar` | #111C18 | **#24312B** | #E8ECEA | **#E4ECE7** |
| `sidebar-muted` | #52605A | **#58675F** | #9AA7A2 | **#A6B5AD** |
| `focus` | #0A7655 | **#1E5B4B** | #45C795 | **#6BC0A3** |
| `latar-app` | #F3F6F4 | **#F6F8F4** | #0D1412 | **#121916** |
| `ubin` | #F5F8F6 | **#F6F8F4** | #18221E | **#121916** |
| `hairline` | #EBF0ED | **#EBEFEA** | #26312C | **#26322C** |
| `track` | #E6ECE8 | **#E8F2EC** | #2A3531 | **#21392F** |
| `batas-lembut` | #D8E0DB | **#DBE3DC** | #34413B | **#33423A** |
| `papan-hero` | #0A5A42 | **#1B5142** | #173B31 | **#1D3A31** |
| `papan-hero-terang` | baru | **#2A6A57** | baru | **#28503F** |
| `on-papan-hero` | #FFFFFF | **#FFFFFF** | #F2F6F4 | **#E8F0EC** |
| `papan-hero-muted` | #C4E6D7 | **#D6E0DD** | #B9D0C6 | **#C3CFCA** |
| `stabilo-soft` | #FFF0C2 | **#FCEFC6** | #3A2F10 | **#443714** |
| `on-stabilo-soft` | #5F440A | **#5F440A** | #F2D58A | **#F2CB6B** |
| `grafik-batang` | #3E9B7A | **#5F9F89** | #4F8F79 | **#4F9079** |
| `grafik-target` | #7B8680 | **#86928B** | #7D8C86 | **#7C8B83** |
| `delta-baik` | #0A7655 | **#1A5C40** | #74DBB4 | **#97E0BE** |
| `delta-baik-soft` | #DFF3EA | **#E2F3E9** | #163D30 | **#21443A** |
| `delta-buruk` | #C42B2B | **#AD3734** | #F28B8B | **#FFA6A1** |
| `delta-buruk-soft` | #FDE8E8 | **#FBE7E5** | #3D1C1C | **#47211F** |
| `delta-netral` | #52605A | **#58675F** | #AAB6B1 | **#A6B5AD** |
| `delta-netral-soft` | #EEF2F0 | **#E8F2EC** | #26312C | **#21392F** |
| `avatar-1` | #DCF2E8 | **#DDE9E3** | #22362E | **#1D3A31** |
| `on-avatar-1` | #1B6249 | **#2A5547** | #B5D6C8 | **#BFE3D3** |
| `avatar-2` | #FCEFD4 | **#F1E9D8** | #3A3220 | **#3A311A** |
| `on-avatar-2` | #6E4B00 | **#5F4A18** | #E6D3A6 | **#EAD7A0** |
| `avatar-3` | #E0EBFD | **#DFE8F2** | #22303F | **#1E2F45** |
| `on-avatar-3` | #1F4FA8 | **#2F4E75** | #B8CCE6 | **#B7D0EE** |
| `avatar-4` | #FDE4E4 | **#F1E1E1** | #3D2626 | **#3B2323** |
| `on-avatar-4` | #962C2C | **#703636** | #EBC0C0 | **#EBC3C3** |
| `avatar-5` | #ECE6FD | **#E6E3F0** | #2D2940 | **#2D2A44** |
| `on-avatar-5` | #5534AE | **#4B3F77** | #CEC6EC | **#CFC8EA** |

Tiga nilai lolos tipis, jadi ada batas pakainya:
- `garis-kuat` (batas kolom isian) 3,02:1 di `latar-app`. Jangan taruh kolom isian di atas `papan-soft` (2,82:1).
- `grafik-batang` 3,09:1 di kartu. Batang grafik hanya di atas `kapur-raised`, bukan `ubin` (2,89:1).
- `papan-hero-muted` 4,72:1 di ujung terang hero. Jangan memberi opacity pada teks hero.

`batas-lembut` hanya untuk tombol yang sudah berlabel. Kolom isian selalu `garis-kuat`.

## 3. Huruf, radius, bayangan

**Huruf.** Figtree variabel, subset latin, 20 KB, OFL (`packages/ui/fonts/figtree-latin-wght-normal.woff2`). Punya angka tabular: pakai `tabular-nums` untuk semua angka di tabel, statistik, dan jam.

| Gaya | Lama | Baru |
|---|---|---|
| `display` | 40/44, 700, -0.02em | 40/44, 650, -0.018em |
| `h1` | 28/34, 700, -0.01em | 28/34, 650, -0.018em |
| `h2` | 20/28, 600 | 20/28, 650, -0.008em |
| `body` | 15/22, 400 | 15/22, 400 |
| `body-strong` | 15/22, 600 | 15/22, 600 |
| `small` | 13/18, 500 | 13/18, 500 |
| `angka` | 32/36, 700 | 32/36, 650, -0.018em |
| `isi` | 14/20, 400 | 14/20, 400 |
| `isi-strong` | 14/20, 600 | 14/20, 600 |
| `judul-kartu` | 16/24, 600 | 17/24, 600, -0.008em |
| `mini` | 12/16, 500 | 12/16, 500 |
| `sumbu` | 11/14, 500 | 12/16, 500 |
| `angka-ubin` | 30/34, 700, -0.01em | 30/34, 650, -0.018em |
| `angka-hero` | 40/44, 700, -0.02em | 40/44, 650, -0.018em |

Bobot tertinggi 650. `font-bold` (700) dipakai 111 kali di repo: ganti menjadi `font-semibold` saat berkasnya disentuh, sisanya di F7. Kalimat tidak pernah di bawah 13 px. Judul memakai `text-wrap: balance`. Judul grup menu ditulis biasa, bukan kapital berjarak.

**Radius.** `sm` 8, `md` 12 (item menu, tombol kecil), `ubin` 14, `kontrol` 14, `lg` 20 (popover), `kartu` 24, `lapis` 28 (dialog, laci, lembar; baru), `full` untuk chip dan avatar. Sudut di dalam selalu lebih kecil dari pembungkusnya.

**Bayangan.**

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `shadow-halus` | `0 1px 2px hsl(155 32% 22% / .05), 0 2px 6px -1px hsl(155 32% 22% / .05)` | v8: item menu aktif, kartu sekolah, tombol ikon di strip atas, segmen terpilih. |
| `shadow-kartu` | `0 1px 2px hsl(155 32% 22% / .035), 0 4px 10px -2px hsl(155 32% 22% / .04), 0 14px 32px -8px hsl(155 32% 22% / .07)` | Semua kartu. |
| `shadow-lapis` | `0 2px 6px hsl(155 32% 22% / .05), 0 12px 28px -6px hsl(155 32% 22% / .12), 0 32px 64px -16px hsl(155 32% 22% / .18)` | v8: dialog, laci, lembar, popover, toast. |
| `shadow-hero` | `0 1px 2px hsl(155 32% 22% / .035), 0 4px 10px -2px hsl(155 32% 22% / .04), 0 14px 32px -8px hsl(155 32% 22% / .07)` | Kartu hero; v8 sama dengan kartu. |
| `shadow-aksi` | `0 1px 2px hsl(40 70% 30% / .1), 0 6px 14px -6px hsl(40 75% 40% / .38)` | v8: hanya tombol utama kuning (stabilo) di halaman. |

Di tema gelap bayangan nyaris tak terlihat dan itu benar: kedalaman datang dari beda warna `latar-app` dan `kapur-raised`. Jangan menambah garis untuk menggantikannya, kecuali `forced-colors`.

**Ikon.** lucide-react, `strokeWidth={1.75}` seperti sekarang, 20 px di menu dan tombol, 16 px di chip.

## 4. Kerangka

Acuan: `01`, `02`, `13`, `15`, `30`, `32`, `40`.

**Laptop (mulai 1024 px)**
- Menu samping, strip atas, dan isi memakai `latar-app` yang sama. Hapus `border-r` menu, `lg:bg-kapur-raised` di `.surface-content`, `has-[[data-page=daftar]]:bg-kapur-raised`, dan cincin 1 px `.surface-content .card-surface` di `base.css`.
- Menu: lebar 248 mulai 1280, rel 72 di 1024 sampai 1279. Item tinggi 44, radius 14, ikon 20, teks 14. Diam: `sidebar-muted`. Hover: `sidebar-hover`. Aktif: `sidebar-aktif`, `shadow-halus`, teks `papan` 600, `aria-current="page"`.
- Paling atas menu: pemilih sekolah sebagai kartu kecil (putih, radius 18, `shadow-halus`): lencana jenjang, nama, tahun ajaran, panah. Tahun ajaran hanya bila sudah ada di konteks.
- Strip atas: tinggi 72, tepi 24, tanpa garis dan tanpa latar sendiri. Kolom Cari (`SearchTrigger` yang ada; maks 380, putih, `shadow-halus`, tanpa garis, petunjuk Ctrl K) di kiri. Avatar akun yang membuka `AccountMenu` di kanan. Tidak ada yang lain.
- Isi: tepi 24, jarak antarblok 24.
- Kepala halaman: remah 14 `tinta-muted`, lalu `h1` 28, lalu satu baris keterangan 14. Aksi di kanan, paling banyak satu kuning, sejajar dasar judul.

**HP (di bawah 1024 px)**
- Kepala 56 sampai 64: kembali bila perlu, judul 20/650, keterangan 13. Tanpa garis.
- Isi: tepi 16, jarak 16, kartu radius 22 sampai 24, padding 16.
- Bilah bawah: putih, tanpa garis atas, bayangan lembut ke atas (`0 -6px 24px -10px`, warna sama dengan `shadow-kartu`, opasitas .14). Tab aktif pil `papan-soft`, teks `papan` 600. Paling banyak 4 tab.
- Aksi utama halaman menempel di atas bilah bawah, tinggi 52, bentuk pil, selebar kartu. Hormati `safe-area-inset-bottom`.

## 5. Komponen (packages/ui)

| Komponen dan berkas | Bentuk baru |
|---|---|
| `card-shell.ts`, `.card-surface` | Radius `kartu`, `shadow-kartu`, tanpa garis, padding 16 di HP dan 24 di laptop (`p-4 lg:p-6`) |
| `button-styles.ts` | Tinggi 44 (`size 44` tanpa mengecil di laptop), kecil 36 radius `md`, radius `kontrol`, 600. `stabilo`: `shadow-aksi`, hover sedikit lebih gelap. `primary` hijau: tanpa bayangan. `secondary` dan `outline`: latar putih, `batas-lembut`; hover `ubin` dengan batas `garis-kuat`. `soft`: `papan-soft`, teks `papan`. Aksi hapus di dialog: latar `alpa` penuh, teks `on-papan` |
| `field.tsx`, `select.tsx`, `date-input.tsx` | Tinggi 44, radius `kontrol`, `garis-kuat`. Fokus: batas `papan` dan halo 3 px `papan` 26 persen (`:focus-visible` tetap punya outline). Label 14/600 di atas, bantuan 13 di bawah, galat 13/500 `alpa` dengan ikon |
| Kolom cari di toolbar | Tanpa garis, latar `ubin`, radius `kontrol`, ikon di kiri. Garis kolom isian boleh hilang di sini karena ada ikon dan placeholder yang lolos kontras |
| `chip.tsx`, `status-pill.tsx` | Tinggi 28 (24 kecil), pil, 13/600, ikon 16. Status: latar `*-soft`, teks warna status, isi `ikon H · Hadir` |
| `segmented-control.tsx`, tombol status di sesi | Wadah `ubin` radius 14, padding 4; terpilih putih radius 10 dengan `shadow-halus`, teks `papan`. Pemilih H T I S A: lima tombol 44x44 radius 14, batas `batas-lembut`; terpilih memakai latar dan batas warna statusnya beserta ikon |
| `tabs.tsx` | Tanpa garis bawah. Tab tinggi 44 radius 12; terpilih `papan-soft`, teks `papan` 600; hitungan di kanan teks |
| `table.tsx` | Di dalam kartu. Kepala 13/500 `tinta-muted`, tanpa latar, satu garis `hairline`. Baris 60 (dua baris teks) atau 48 (`dense`), garis `hairline`, baris terakhir tanpa garis. Hover `papan-tipis` dengan ujung membulat 14. Angka rata kanan. Kolom pertama: avatar 36, nama 600, keterangan 13 |
| `popover.tsx`, `select-popover.tsx` | Radius `lg`, `shadow-lapis`, tanpa garis, padding 6; item radius 12, tinggi 40 (44 di HP) |
| `dialog.tsx`, `decision-dialog.tsx` | Radius `lapis`, `shadow-lapis`, padding 24, lebar 480. Ikon 48 dalam lingkaran `papan-soft`, judul 20/650, penjelasan, isi, aksi di kanan bawah: batal (`outline`) lalu utama (hijau). Tirai `tinta` 34 persen dan blur 5 px |
| `drawer.tsx`, `sheet.tsx` | Laci: lebar 480, radius 28 di sisi kiri. Lembar: radius 28 di atas, gagang 4x40 |
| `toast.tsx` | Latar `tinta`, teks `kapur-raised`, radius 16, `shadow-lapis`, aksi "Urungkan" yang terbaca di atasnya |
| `banner.tsx` | Radius 14, latar `papan-soft` atau `*-soft`, ikon + teks, tanpa garis |
| `empty-state.tsx`, `error-state.tsx` | Lingkaran 56 `papan-soft` dengan ikon, judul, satu kalimat, satu tombol |
| `skeleton.tsx` | Bentuknya sama dengan isi yang ditunggu, radius ikut |
| `progress-bar.tsx`, `stack-bar.tsx` | Tinggi 8, pil, dasar `track`, isi `grafik-batang` atau `papan` |
| `avatar.tsx` | Lingkaran 36 (28, 44, 64), inisial 600, lima pasangan warna baru dari token |

Axe tidak bisa menilai teks di atas gradien, jadi kartu hero memakai `papan-hero` sebagai `background-color` dan gradien di elemen hias terpisah (`aria-hidden`, di belakang isi): `radial-gradient(120% 160% at 88% -20%, var(--papan-hero-terang), transparent 62%)`.

## 6. Pola halaman

| Pola | Susunan | Acuan |
|---|---|---|
| Ringkasan | Hero (cincin persentase, angka besar, delta, tren, chip status) → 4 kartu angka → dua kolom 2:1: daftar kerja dan "perlu dicek" | `01`, `13`, `40` |
| Daftar | Kepala → 3 atau 4 kartu angka → satu kartu berisi judul, tab, toolbar, tabel, halaman | `02`, `04`, `05`, `09` |
| Isi sesi | Kepala → pita jumlah H T I S A → daftar siswa kiri, ringkasan lengket kanan; di HP satu kolom | `03`, `31`, `41` |
| Jadwal | Kartu berisi pilihan sudut pandang dan grid; sel `ubin` radius 14, sekarang `papan-soft` dengan batas `papan`, bentrok `telat-soft` dengan chip | `07` |
| Rincian | Laci dari kanan, tidak pindah halaman bila cukup | `06` |
| Pengaturan | Tab → baris: judul, keterangan, kontrol di kanan | `10` |
| Portal HP | Kartu hijau status hari ini → kartu ringkas → aksi menempel | `32`, `33`, `34`, `44` |
| Masuk | Dua kolom, kiri hero, kanan formulir maks 400; di HP hanya formulir | `17` |
| Kios | Layar penuh hero, jam besar, satu target tempel kartu | `16` |

Kartu angka: label 14 `tinta-muted`, angka 30/650, delta sebagai chip (panah + angka + pembanding), satu baris konteks 13. Tanpa pembanding dari API, delta tidak tampil.

Kekurangan prototipe yang **jangan ditiru**: di Beranda 1440 px tombol "Isi sekarang" di kolom terakhir terpotong, dan di sesi HP panah tiap baris turun ke bawah (letakkan di kanan). Panel "Prototipe" dan "Alur" hanya alat peraga.

## 7. Gerak

Hanya `transform` dan `opacity`, memakai token: `motion-cepat` 180 (hover, tekan), `motion-biasa` 240 (dialog, toast), `motion-masuk` 280 (laci, isi halaman), kurva `ease-masuk`. Isi halaman masuk: naik 6 px dan memudar, tiga blok pertama berselang 30 ms, hanya saat pindah halaman, tidak saat data disegarkan. Dialog: naik 8 px, skala .985. Laci: geser 32 px. `prefers-reduced-motion`: semuanya langsung tampil. `backdrop-filter` tidak dianimasikan. Gerak baru dicatat dulu di papan Motion-UI sesuai CLAUDE.md.

## 8. Peta halaman

| Rute aplikasi | Halaman prototipe (`#peran/halaman`) | Acuan | Fase |
|---|---|---|---|
| `/dasbor` | `admin/hari-ini`, `kepsek/k-beranda` | 01, 13, 40 | F4a |
| `/` | `guru/g-hari-ini`, `walas/w-kelas` | 30, 14 | F4a |
| `/dasbor/yayasan` | pola ringkasan | 13 | F4a |
| `/hari-ini`, `/sesi/[id]` | `admin/presensi`, `admin/sesi`, `guru/sesi` | 02, 03, 31, 41 | F4b |
| `/izin`, `/izin/baru`, `/izin-guru` | `admin/izin` | 04, 11, 43 | F4c |
| `/rekap`, `/rekap/[id]`, `/rekap/kepatuhan` | `admin/rekap`, `walas/w-rekap` | 09 | F4c |
| `/siswa`, `/siswa/kontak` | `admin/siswa` | 05, 06, 42 | F4d |
| `/rombel`, `/mapel`, `/staf` | `admin/rombel`, `admin/mapel`, `admin/guru-staf` | pola 05 | F4d |
| `/jadwal`, `/jam-siswa`, `/pengganti` | `admin/jadwal` | 07 | F4e |
| `/portal`, `/portal/*`, `/t` | `ortu/*`, `siswa/*` | 32, 33, 34, 44 | F5a |
| `/dudi`, `/dudi/*` | `industri/*` | 35 | F5b |
| `/masuk`, `/masuk/hp`, `/undangan`, `/keamanan/dua-langkah` | `admin/login`, `admin/otp` | 17 | F5c |
| `apps/kiosk` | `piket/kios` | 16 | F5d |
| `/gerbang`, `/gerbang/*`, `/tamu`, `/penjemputan` | `piket/*` | 15 | F6 |
| `/uks`, `/tppk/*`, `/bk`, `/poin/*`, `/tindak-lanjut`, `/peringatan-dini`, `/koreksi` | `uks/*`, `tppk/*`, `admin/kesiswaan` | 18, pola 04 | F6 |
| `/pkl/*` | `humas/*` | pola 04 | F6 |
| `/kegiatan/*`, `/kebiasaan`, `/hafalan`, `/penghubung/*`, `/jurnal`, `/ujian/*`, `/mbg` | halaman senama, `pembina/*` | pola 04 | F6 |
| `/pengaturan`, `/setup`, `/import`, `/integrasi`, `/ekspor-data`, `/notifikasi` | `admin/pengaturan`, `admin/wizard`, `admin/impor`, `admin/riwayat-wa` | 10 | F6 |
| `/tagihan/*`, `/tagihan-siswa/*`, `/laporan-guru`, `/absen-guru`, `/rilis`, `/panduan`, `/lapor/*`, `/alumni` | pola daftar atau pengaturan | 04, 10 | F6 |

Halaman prototipe tanpa rute di aplikasi (kalender sekolah, tahun ajaran, kelompok belajar, admin platform, dan lainnya) **bukan** bagian pekerjaan ini. `08` disertakan sebagai rujukan rasa saja.

Membuka prototipe: `python3 -m http.server 8080 --directory docs/ui-revamp/v4/prototype`, lalu `http://localhost:8080/#admin/hari-ini`. Tema dan lebar layar diubah dari tombol "Prototipe".

## 9. Pemeriksaan

| Kapan | Perintah |
|---|---|
| Setiap fase | `pnpm turbo lint typecheck test` |
| Ubah `tokens.json` | `pnpm tokens:build`, lalu `CONTRAST_TABLE=1 pnpm --filter @absah/ui test` dan tempel tabelnya |
| Ubah `packages/ui` | `pnpm --filter @absah/ui storybook:build`, lalu `pnpm --filter @absah/ui test:a11y` |
| Ubah halaman | e2e halaman itu, ditambah spec `a11y`, `tema`, `sidebar`, `kepadatan`, `presensi-hp` |
| Akhir F1, F3, F7 | `pnpm build` dan `pnpm --filter @absah/web budget` |

Tes yang memang akan berubah: hex status di `tokens.test.ts` (sudah ada di patch F1), kelas kerangka di `shell.test.tsx`, dan `kepadatan` karena kepadatan sengaja diubah. Tes lain yang gagal dianggap bug, bukan tes usang.

Isi patch F1 dan hasil ujinya ada di `README.md`.
