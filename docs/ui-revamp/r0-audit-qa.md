# R0 Audit qa: pengukuran terhadap brief bagian 5, kontras, baseline, alur peran asli

Tanggal: 17 Des 2026. Penulis: qa. Hanya mengukur; tidak ada kode sumber, token, atau tes yang diubah.
Tangkapan layar: `r0/` (daftar di `r0/README.md`). Skrip dan data mentah: `r0/skrip/`, `r0/data/`.

## 0. Keadaan yang diaudit dan lingkungan

| Hal | Nilai |
|---|---|
| Repo, cabang | absah-app, `ui/uix-02` |
| HEAD | `a3ab8bc39cedbad964b532d4838d10a7a1ad533b` |
| `git status --short \| wc -l` | 46 sebelum dan 46 sesudah; keluaran `git status --short` identik (diff kosong). Selisih hanya berkas baru di `docs/ui-revamp/` (satu entri `??` karena folder itu sudah tak terlacak) |
| Tokens | `design/ds/absah/tokens.json` versi 7 (belum di-commit). Bukan palet `#1E5B4B` yang ditulis brief |
| Basis data | `absah_r0_qa`, dibuat dari template lokal `absah_test`, disemai `demo-seed.local.ts` (data fiktif, sekolah "SMK Contoh Lokal"). Tidak menyentuh Neon, `absah_fe_v4`, atau port 3200/4000 |
| Server | API `tsx http.ts` di :4720, web `next start` (build produksi dari working tree ini) di :3720, `TRUSTED_ORIGINS` hanya :3720. Port 3000/3001/3100 dipakai aplikasi lain dan tidak disentuh. Server yang saya nyalakan saya matikan di akhir |
| Jam | Jam JS API dan peramban dipaku 10 Des 2026 08.40 WIB (cara sama dengan `e2e/uix02-ukur.sh`), supaya ada sesi "sedang berlangsung" |
| Akun | kepala sekolah, wakasek, wali kelas, guru (staf demo `*@smk-contoh.test`), orang tua fiktif (dua anak, OTP WhatsApp palsu). Kata sandi acak per penyiapan dan tidak ditulis ke berkas; hanya cookie sesi di scratchpad di luar repo |
| Tidak terjangkau | Admin dan operator: operator diarahkan ke pengaturan 2FA saat masuk; admin tidak dicoba (diblokir di bawah 500 px). Jadi `/staf`, `/setup`, `/integrasi` dan modal Keluarkan siswa/Hapus tidak ditangkap |

Peringatan pengukuran: tangkapan dan angka berasal dari mesin dev dengan peramban Chromium tanpa throttle (kecuali bagian 2.8), satu sekolah, 332 siswa.
Waktu "mesin" di bagian 5 bukan waktu manusia.

## 1. Baseline (sebelum perubahan apa pun)

| Perintah | Hasil | Catatan |
|---|---|---|
| `pnpm turbo lint typecheck test` (lari pertama) | 12 task hijau | Beberapa task `cache hit` dan log yang diputar ulang bertuliskan path `absah-app-bug-sesi`: cache turbo dipakai bersama antar worktree, jadi saya ulangi dengan `--force` |
| `pnpm turbo lint typecheck test --force --continue --no-color` | `Tasks: 12 successful, 12 total`, `Cached: 0 cached`, 22,5 dtk, exit 0. Tes: ui 654 (43 berkas), web 396 (48), kiosk 22 (6), config 1 (1). Lint dan typecheck tanpa peringatan | Hijau pada working tree kotor ini |
| `pnpm --filter @absah/web build` (`API_URL=http://localhost:4720`) | exit 0 | Build ke `apps/web/.next` (diabaikan git) |
| `pnpm --filter @absah/web budget` | GAGAL (exit 1). 82 halaman, terbesar `/tppk/tim` 359,1 kB gzip, 73 melewati batas 330 kB; `/masuk` 275,7 kB (batas 260), `/lapor` 326,1 (310), `/portal` 342,0 (330) | Kegagalan sudah ada sebelum saya. `CLAUDE.md` mencatat terbesar 310,5 kB saat batas ditetapkan: kini 359,1. Keluaran penuh: `r0/data/budget-tabel.txt` |
| `playwright test --project=laptop e2e/{a11y,fokus,izin,presensi,rekap,sidebar,tema}.spec.ts` | 14 lulus, 1 dilewati (tes HP-saja), 0 gagal, 2,4 mnt | `sidebar.spec.ts` laptop kini LULUS (catatan lama: gagal sejak 28 Nov; sudah tidak gagal pada working tree ini) |
| `playwright test --project=hp e2e/{a11y,izin,presensi,presensi-offline,sidebar,tema}.spec.ts` | 4 lulus (a11y), 7 gagal, 2 dilewati, 11,7 mnt | Semua 7 kegagalan sebabnya sama: `alertdialog "Buka di layar yang lebih lebar"` (`NarrowScreenGuard`, admin diblokir di bawah 500 px) menutupi halaman, klik habis waktu 90 dtk. Ini tes usang terhadap keputusan produk V10, bukan bug produk. Tidak saya ubah. Kegagalan: izin, presensi, presensi-offline, sidebar (HP), tema (3 tes) |
| E2E penuh | tidak dijalankan | Sekitar 1,9 jam; hanya subset di atas. Port 4710/3710 bebas saat mulai |
| Unit a11y Storybook | tidak dijalankan | Tidak ada perintah terpisah di turbo; `a11y.spec.ts` (axe) mencakupnya untuk halaman terpasang |

Jalur pilot (gerbang, sesi, izin, notifikasi, rekap, ekspor e-Rapor): `izin.spec`, `presensi.spec`, `rekap.spec` (termasuk ekspor e-Rapor oleh worker) lulus di laptop. Kasus tepi (sesi terlewat bukan hadir, koreksi sesi terkunci, RLS antar-workspace) bukan lingkup R0 dan tidak diuji ulang di sini.

## 2. Pengukuran terhadap bagian 5 brief

Skrip: `r0/skrip/lib.mjs` (fungsi `MEASURE` di dalam halaman), `shoot.mjs` (14 halaman x 2 ukuran x 2 tema), `modals.mjs`, `kbd2.mjs`, `perf.mjs`, `flows.mjs`, `states.mjs`.
Data mentah: `r0/data/ukur.json`. Tabel di bawah dihasilkan `tabel-md.mjs` dari data itu.

### 2.1 Tinggi kontrol, target sentuh, baris tabel, ruang kosong, huruf (tabel per halaman)

Catatan membaca: (a) "tinggi kontrol dominan" mengambil dua tinggi terbanyak per jenis di halaman; 32 px di laptop sebagian besar tombol sematkan di menu samping.
(b) kolom cari di laptop tampak 22 atau 20 px karena `<input>` tanpa tepi di dalam pembungkus 36 px; yang terlihat orang 36 px.
(c) "Persegi kosong terbesar" = persegi terbesar tanpa teks, ikon, atau kontrol di area `main` pada layar pertama (tanpa menggulir), grid 10 px.

#### Laptop 1440x900 (terang)

| Halaman | Tinggi kontrol dominan | Baris tabel/daftar (tinggi; penuh terlihat) | Persegi kosong terbesar (w×h px) | Terpotong tanpa title | Huruf dominan; terkecil | Hijau utama / stabilo |
|---|---|---|---|---|---|---|
| `/` beranda | tombol 32 (menu), 40 | daftar 8, 54-66; 8 terlihat | 1080×340 | 0 | 14px 40%, 13px 31%; min 13 | 0 / 0 |
| `/dasbor` | tombol 36, 32 | daftar 7, 94-107; 0 terlihat | 880×150 | 0 | 13px 54%, 12px 17%; min 11 | 8 / 0 |
| `/hari-ini` (sesi saya) | tombol 32, 40 | daftar 2, 90; 2 | 1190×480 | 0 | 13px 70%; min 13 | 1 / 1 |
| `/hari-ini?lingkup=semua` | tombol 32, 40 | tabel 13 baris, 44; 13 | 140×780 (kolom) | 0 | 14px 39%, 13px 34%; min 11 | 0 / 0 |
| `/sesi/[id]` | tombol 84, 32 | daftar 32, 64-84; 10 | 650×130 | 0 | 15px 75%; min 13 | 2 / 1 |
| `/izin` | tombol 36, 32; select 36 | tabel 7 baris, 44; 7 | 840×220 | 0 | 13px 47%, 14px 40%; min 11 | 1 / 0 |
| `/rekap` | tombol 32, 40; select 36 | tabel 12 baris, 44; 12 | 110×600 (kolom) | 0 | 14px 49%; min 11 | 0 / 0 |
| `/siswa` | tombol 32, 40; select 36 | tabel 50 baris, 61; 10 | 350×730 | 0 | 12px 57%, 14px 40%; min 12 | 0 / 0 |
| `/rombel` | tombol 32, 40; select 36 | tabel 12 baris, 55; 12 | 310×730 | 0 | 14px 62%; min 12 | 0 / 0 |
| `/jadwal` | tombol 68, 32; tab 32 | tabel 11 baris, 33-77; 10 | 670×170 | 0 | 12px 57%, 13px 41%; min 12 | 0 / 0 |
| `/gerbang` | tombol 32, 36; select 36 | daftar 35, 36-43; 8 | 880×400 | 0 | 15px 61%; min 12 | 1 / 0 |
| `/izin/baru` (formulir) | tombol 40, 32; select 36; input 58 | - | 530×400 | 0 | 13px 70%; min 12 | 0 / 0 |
| `/masuk` | tombol 44; tab 44; input 36 | - | 140×900 (formulir rata tengah; sisi kiri/kanan kosong) | 0 | 13px 53%; min 13 | 1 / 0 |
| `/portal` | tombol 32, 44 | - | 150×750 (kolom 480 px di tengah; sisi kosong) | 0 | 15px 49%; min 12 | 0 / 0 |

Pembacaan terhadap aturan:
- Tinggi kontrol 44 px: di laptop hampir semua kontrol 32-40 px (tombol 40, kolom isian dan select 36, tab 32). Ini keputusan UI v3 V8 yang tertulis di `CLAUDE.md` ("laptop mulai 1024 px: 36, tab 32"), bukan kelalaian. Hanya `/masuk` (tab dan tombol 44) dan sebagian `/sesi` yang 44 atau lebih. Di HP kebanyakan kontrol 44-48 px (tombol 44, select dan kolom 48); pengecualiannya di tabel HP di bawah.
- Baris tabel 56-64 px: hanya `/siswa` (61) dan `/rombel` (55) mendekati. Halaman daftar datar UIX-02 (`/izin`, `/hari-ini?lingkup=semua`, `/rekap`) 44 px; `/dasbor` daftar 94-107; `/gerbang` 36-43.
- Minimal 8 baris terlihat di 1440x900: terpenuhi di `/hari-ini?lingkup=semua` (13), `/rekap` (12), `/rombel` (12), `/siswa` (10), `/jadwal` (10), `/gerbang` (8), `/beranda` (8). `/izin` hanya 7 karena datanya memang 7 menunggu (bukan kegagalan tata letak). `/dasbor` 0: tidak ada tabel, daftar izin di bawah lipatan.
- Area kosong: layar pertama punya persegi kosong ≥120 px tinggi di semua halaman laptop; yang paling besar `/hari-ini` sesi saya 1190×480, `/beranda` 1080×340, `/gerbang` 880×400, `/izin` 840×220, `/izin/baru` 530×400 (`r0/hari-ini-saya-1440-terang.png`, `beranda-1440-terang.png`). Di kartu `/dasbor` "Masuk sekolah" dan "Tidak hadir" ada sekitar 95 px kosong di bawah (kartu ditarik setinggi kartu hero; di bawah ambang 120). Kolom kosong lebar pada tabel: `/siswa` 590 px, `/rombel` 610 px (gutter di antara kolom, mis. `siswa-1440-terang.png`).
- Huruf: keluarga 100% Plus Jakarta Sans (brief: Inter). Judul halaman bobot 700 atau 600 (lolos "bukan 800"). Teks isi laptop dominan 13-14 px (lolos 13-15); terkecil 11 px di `/dasbor`, `/rekap`, `/izin`, `/hari-ini` semua (sumbu grafik, keterangan). Angka memakai `tabular-nums` hanya 16 dari 36 angka bebas di `/dasbor` (13 dari 13 di `/izin`).
- Tombol utama per layar: lebih dari satu di `/dasbor` (8 tombol hijau: "Rekap dan unduhan" dan tujuh "Setujui izin"), `/sesi` (dua hijau + satu stabilo: "Semua 32" terpilih, "Semua hadir", "Lihat 32 siswa yang belum diisi"). Stabilo: tepat satu di `/hari-ini` (lencana "Sedang berlangsung") dan `/sesi` (tombol kirim); nol di halaman lain (lolos "satu per layar").

#### HP 390x844 (terang)

| Halaman | Target <44×44 (nyata) | Contoh | Kolom isian <16 px | Huruf dominan; terkecil | Terpotong tanpa title | Geser horizontal |
|---|---|---|---|---|---|---|
| `/` | 0 dari 14 | - | - | 13px 36%, 14px 35%; min 13 | 0 | tidak |
| `/dasbor` | 16 dari 20 | tautan 176×16 "7 izin menunggu persetujuan"; tombol 171×18 "Tampilkan semua 12 rombel"; Setujui/Tolak tinggi 40 | - | 13px 54%; min 11 | 7 ("Tanpa lampiran") | tidak |
| `/hari-ini` | 0 dari 7 | - | - | 13px 51%; min 13 | 0 | tidak |
| `/hari-ini?lingkup=semua` | 2 dari 23 | kotak cari tinggi 40 | 1 dari 1 (15px) | 13px 66%; min 12 | 0 | tidak |
| `/sesi/[id]` | 0 dari 40 | - | - | 15px 84%; min 13 | 0 | tidak |
| `/izin` | 2 dari 26 | kotak cari tinggi 40 | 3 dari 3 (15px) | 13px 57%; min 12 | 1 (nama siswa) | tidak |
| `/rekap` | 12 dari 23 | tautan "Rekap X AKL 1" 57×28 | 2 dari 2 (15px) | 13px 58%; min 11 | 0 | tidak |
| `/siswa` | 0 dari 9 | - | 2 dari 2 (14-15px) | 12px 57%, 14px 40%; min 12 | 0 | tidak |
| `/rombel` | 12 dari 17 | tautan "X AKL 1" 57×18 | 2 dari 2 (14-15px) | 14px 62%; min 12 | 0 | tidak |
| `/jadwal` | 0 dari 56 | - | 1 dari 1 (15px) | 12px 57%, 13px 41%; min 12 | 0 | tidak (lihat catatan) |
| `/gerbang` | 5 dari 14 | tombol halaman 36×36 | 2 dari 2 (15px) | 15px 61%; min 12 | 0 | tidak |
| `/izin/baru` | 0 nyata (3 terukur) | label pilihan 22 px tinggi adalah positif palsu: kartu pilihan Sakit/Izin sebenarnya 80 px | 4 dari 4 (15px) | 13px 72%; min 12 | 0 | tidak |
| `/masuk` | 0 dari 9 | - | 2 dari 2 (15px) | 13px 53%; min 13 | 0 | tidak |
| `/portal` | 0 dari 11 | - | - | 15px 49%, 13px 42%; min 12 | 0 | tidak |

Catatan `/jadwal` HP: `documentElement.scrollWidth` = 790 padahal lebar 390, tetapi `window.scrollTo(400,0)` menghasilkan `scrollX` tetap 0: tidak ada geser horizontal halaman; tabel jadwal menggulir di dalam kartunya dan segmented tab terpotong "Jam pel…" (menggulir). Bukan cacat.

Pembacaan HP:
- Target sentuh 44×44: lolos di `/`, `/hari-ini`, `/sesi`, `/siswa`, `/jadwal`, `/masuk`, `/portal`. Gagal di `/dasbor` (tombol Setujui/Tolak tinggi 40; tautan 16-18 px tinggi), `/rekap` dan `/rombel` (tautan rombel 18-28 px), `/gerbang` (paginasi 36 px), kotak cari 40 px di `/izin` dan "Semua sesi".
- Kolom isian mobile ≥16 px: gagal di semua halaman bila kolom ada (15 px, 14 px di `/siswa` dan `/rombel`). `CLAUDE.md` menulis "isi HP minimal 15 px"; brief meminta ≥16.
- Teks isi HP 14-16 px: dominan 13 px di 8 dari 14 halaman (12 px di `/siswa` dan `/jadwal`, 14 px di `/rombel`); 15 px dominan hanya di `/sesi`, `/gerbang`, `/portal`. Terkecil 11 px di `/dasbor` dan `/rekap`.
- Axe WCAG 2.1 A/AA pada 56 kombinasi halaman-ukuran-tema: 0 pelanggaran. Galat konsol: 0.

### 2.2 Radius, bayangan, garis tepi kartu

| Halaman (laptop) | Kartu terdeteksi | Radius | Bayangan | Garis tepi |
|---|---|---|---|---|
| `/` | 1 | 20 px x1 | ada | ada |
| `/dasbor` | 8 | 20 px x8 | ada x8 | ada x7 |
| `/hari-ini` (saya) | 5 | 20 px x5 | ada | ada |
| `/sesi/[id]` | 4 | 20 px x3, 16 px x1 | 3 ada | tanpa |
| `/siswa`, `/rombel` | 1 | 20 px | ada | ada |
| `/izin`, `/rekap`, `/hari-ini` (semua) | 0 | halaman daftar datar UIX-02, tanpa kartu | - | - |

Radius 20 px konsisten (satu pengecualian: 16 px di `/sesi` HP). Brief minta "tanpa garis tepi"; yang terukur: kartu laptop punya cincin 1 px `garis` lewat `box-shadow: 0 0 0 1px var(--garis)` (UIX-02 L1), jadi garis tepi ada.

### 2.3 Anggaran JS awal layar presensi guru di HP (150 kB gzip)

Perintah: `pnpm --filter @absah/web budget` dan `node scripts/bundle-budget.mjs --table` (HTML hasil build; `/sesi/[id]` dinamis dan tidak ada di tabel itu). Untuk layar presensi saya ukur sendiri (`r0/skrip/perf.mjs`): jumlah gzip semua `script` yang diunduh saat membuka `/sesi/[id]` (HP 390, cache mati, produksi `next start`, tiga kali):

| Layar | Skrip | JS gzip | JS mentah | Siap (tanpa throttle) | Siap (Slow 4G 1,6 Mbps/150 ms + CPU 4x) |
|---|---|---|---|---|---|
| `/sesi/[id]` | 20 | **318,9 kB** | 1059 kB | 224-230 ms | 3,51 dtk (3,506-3,515) |
| `/hari-ini` (guru) | 19 | 315,5 kB | 1051 kB | 210-331 ms | 3,52-3,64 dtk |
| `/portal` | 25 | 354,5 kB | 1145 kB | 226-234 ms | 3,53-3,57 dtk |

Anggaran 150 kB: terlampaui 2,1 kali (318,9 kB). Target pilot "muat <2 dtk": lolos tanpa throttle, GAGAL pada jaringan dan CPU yang disimulasikan (3,5 dtk). "Siap" = baris siswa pertama terlihat; simulasi throttle adalah perkiraan, bukan perangkat nyata. Dasar bersama (React, Next, zod) per catatan `CLAUDE.md` sekitar 240 kB.

### 2.4 Aksesibilitas: fokus, nama ikon, Esc, jebakan fokus, klik latar

- Fokus keyboard (`kbd2.mjs`, 45 Tab pada `/izin`, `/siswa`, `/sesi/[id]`, `/dasbor`, jeda 350 ms per Tab): setiap perhentian akhirnya `solid 2px`, jeda 2 px, warna `--focus` (papan), bukan stabilo. Pengecualian: 5 tombol segmented di `/izin` (Menunggu, Disetujui, Ditolak, ...) cincinnya `offset -2px` (di dalam); kolom cari memakai cincin di pembungkusnya (sengaja, `has-[:focus-visible]`, dicatat di CLAUDE.md). Bila diukur langsung setelah Tab (tanpa jeda), cincin terbaca sebentar sebagai 3 px berwarna teks, offset 0, lalu menetap 2 px papan: ada transisi pendek pada outline (kedip 100-120 ms). Berkas tangkapan: `r0/fokus-izin-1440-terang.png`. Spesifikasi `fokus.spec.ts` lulus.
- Nama aksesibel ikon: 0 kontrol tanpa nama pada 56 kombinasi (periksa `unnamed`). Axe `button-name`/`link-name` bersih.
- Satu pelanggaran axe nyata ditemukan di keadaan terbuka (bukan di muatan awal): lembar "Pilih kehadiran" di `/sesi/[id]` HP, aturan `label-content-name-mismatch` (serius, 5 simpul): tombol punya `aria-label="Hadir: Ada di kelas"` sedangkan teks yang terlihat "Hadir" + "Ada di kelas" tanpa titik dua. Lihat Bug B1.
- Modal (`modals.mjs`, 9 skenario): Esc menutup (9 dari 9; menu HP juga), fokus tertahan di dalam (14 Tab, 9 dari 9 aman), fokus kembali ke pembuka kecuali palet Ctrl+K (fokus jatuh ke `body`). Klik latar: menutup di 8 dari 8 yang bisa disimpulkan, termasuk formulir "Ajukan izin" dan drawer jadwal (lihat B3); pada lembar Menu HP titik klik saya jatuh di dalam lembar sehingga tidak disimpulkan. Dialog konfirmasi/tanya (Tolak, Setujui) dan kedua lembar presensi tidak punya ikon bulat di kepalanya (brief bagian 6); Esc menutup 9 dari 9.

### 2.5 Modal yang ada dan selisih dengan 8 varian bagian 6

Pemakaian di kode (`rg`): `<Dialog` 32 pemakaian di 28 berkas (sebagian `alert`), `<Sheet` 4 (2 berkas), `<Drawer` 4 (4 berkas), `DecisionDialog` 2 pemakaian (membungkus Dialog), `ExitDialog` 1, `CommandPalette` 1, plus 3 `window.confirm` yang tersisa (`(portal)/t/page.tsx:200` pindahkan kartu, `integrasi/keys.tsx:81` cabut kunci, `integrasi/webhooks.tsx:149` hapus webhook). Tidak ada `window.prompt`.
Komponen bersama: `Dialog` (biasa dan `alert`), `Sheet` (bawah), `Drawer` (kanan), `DecisionDialog`, palet perintah. Brief: satu `Dialog` + `BottomSheet` dengan 8 varian.

| Varian brief | Yang ada sekarang | Selisih |
|---|---|---|
| Konfirmasi (ringkasan sebelum aksi) | Sheet "Periksa sebelum kirim" (ringkasan H/T/I/S/A + yang tidak hadir, tombol "Kirim presensi"); Dialog alert "Setujui izin X?" | Ada. Tombol menyebut aksi. Tanpa ikon bulat |
| Tanya (alasan ubah status, chip alasan + catatan) | Sheet pilih status (tanpa alasan); ExitDialog (alasan wajib dipilih, jalur radio); DecisionDialog Tolak (catatan opsional, fokus awal di kolom catatan) | Tidak ada chip alasan cepat untuk ubah status |
| Hapus (merah, ketik nama) | Dialog alert "Putuskan", "Hapus", "Tutup kasus", dll tanpa ketik nama; 3 `window.confirm` | Tidak ada satu pun yang wajib mengetik nama. Tombol hapus tidak dinonaktifkan sampai cocok |
| Sukses (daftar yang terjadi + Kembali) | Tidak ada dialog sukses; sukses lewat Banner/kartu "Izin tercatat" dan layar "Presensi X terkirim" | Tidak ada |
| Edit (label di atas, klik latar tidak menutup) | Dialog "Ajukan izin", Drawer jadwal/staf/mapel | Label di atas: ya. Klik latar MENUTUP: tidak sesuai |
| Belum disimpan (Simpan, Lanjut, Buang) | Tidak ada; hanya teks `unsaved` di `messages/id.ts` | Tidak ada |
| Gagal (penyebab, Coba lagi) | Banner galat di dalam DecisionDialog; ErrorState di halaman | Tidak ada dialog Gagal |
| Keputusan dua arah (Setujui/Tolak, lampiran, Tolak wajib alasan) | Dua dialog terpisah; Tolak dengan catatan OPSIONAL maks 300; lampiran lewat ikon klip di tabel | Beda: alasan Tolak tidak wajib (keputusan UIX-01 A6 "tidak boleh menambah langkah"); lampiran tidak ada di dialog |

Keluhan lain: Tolak memakai tombol merah (`danger`); brief: merah hanya untuk hapus dan galat.

## 3. Kontras (WCAG), skrip `r0/skrip/kontras.mjs`

Perintah: `node r0/skrip/kontras.mjs design/ds/absah/tokens.json`. Keluaran penuh: lampiran A di bawah dan `r0/data/kontras-keluaran.txt`.
Ringkas: 181 pasangan teks, tombol, status, grafik, kontrol (bagian A token saat ini dan B nilai usulan brief) = 171 LOLOS, 10 GAGAL.

### 3.1 Token SAAT INI (tokens.json v7), terang dan gelap

Seluruh pasangan teks lolos 4,5:1 dan komponen 3:1 di kedua tema, kecuali satu yang non-teks: batas tombol stabilo terhadap kartu putih (terang 1,62:1; gelap 9,40:1). Label tombol (teks `on-stabilo` pada stabilo) 9,70:1 terang dan 9,37:1 gelap, jadi tombol terbaca; hanya tepi tombolnya tidak terlihat bila tanpa garis.

| Pasangan | Terang | Gelap |
|---|---|---|
| tinta / kapur-raised | 17,45 LOLOS | 13,24 LOLOS |
| tinta-muted / kapur-raised (terburuk: papan-soft) | 6,60 (5,71) LOLOS | 6,33 (4,83) LOLOS |
| papan (tautan) / kapur-raised | 5,62 LOLOS | 7,41 LOLOS |
| on-papan / papan (tombol utama) | 5,62 LOLOS | 7,19 LOLOS |
| garis-kuat (batas kolom isian) / kapur-raised | 3,77 LOLOS | 3,50 LOLOS |
| grafik-batang / kapur-raised (3:1) | 3,40 LOLOS | 4,16 LOLOS |
| alpa / kapur-raised | 5,63 LOLOS | 6,65 LOLOS |
| alpa / alpa-soft (chip) | 4,80 LOLOS | 6,40 LOLOS |
| on-stabilo / stabilo | 9,70 LOLOS | 9,37 LOLOS |
| hadir, telat, izin, sakit pada kapur-raised | 5,23-5,93 LOLOS | 7,41-8,68 LOLOS |
| hadir, telat, izin, sakit pada soft masing-masing (chip) | 4,69-5,05 LOLOS (terendah telat 4,69) | 5,65-7,60 LOLOS |
| focus (cincin) / kapur-raised | 5,62 LOLOS | 7,41 LOLOS |
| on-papan-hero / papan-hero | 8,22 LOLOS | 11,29 LOLOS |

Perbedaan antar status (bukan hanya hue): luminans relatif kelima status terang hampir sama (0,127-0,151; rasio kontras antar status 1,00-1,13), jadi warna hanya membedakan lewat hue; yang membawa makna adalah huruf dan kata. Dengan simulasi deuteranopia (Machado 2009, jarak Lab dE76; ambang heuristik qa: dE ≥ 20 normal DAN ≥ 12 deuteranopia):
LEMAH terang: telat-alpa (dE-deut 10,5), izin-sakit (3,1). LEMAH gelap: hadir-alpa (10,4), izin-sakit (5,6). Ini mendukung aturan brief "warna bukan satu-satunya pembeda": huruf dan ikon wajib ada (sudah ada di `StatusChip`).

### 3.2 Nilai usulan brief bagian 3 (terang dan gelap)

| Pasangan | Rasio | Hasil |
|---|---|---|
| ink #1B2421 / bg.app #F4F8F6, bg.card, bg.soft | 14,84; 15,90; 13,48 | LOLOS |
| primary #1E5B4B / bg.card, bg.app, bg.soft (tautan, nav) | 7,91; 7,39; 6,71 | LOLOS |
| putih / primary #1E5B4B (tombol utama) dan / primary.deep #143F34 | 7,91; 11,73 | LOLOS |
| ink #1B2421 / accent #F2C14E | 9,47 | LOLOS |
| border.input #848C84 / bg.card; bg.app | 3,46; 3,23 | LOLOS |
| border.input #848C84 / bg.soft #E3EFEA | 2,93 | GAGAL (3:1) |
| chart.inactive #5F9F89 / bg.card | 3,09 | LOLOS (tipis) |
| chart.inactive #5F9F89 / bg.app #F4F8F6 | 2,88 | GAGAL (3:1) |
| status.alpa #B53434 / bg.card; bg.app; alpa-soft saat ini | 5,99; 5,59; 5,10 | LOLOS |
| Gelap: ink #E8F0EC / bg.app #0F1613, bg.card #16201C, bg.soft | 15,82; 14,40; 10,64 | LOLOS |
| Gelap: primary #5FB89A / bg.app, bg.card, bg.soft | 7,70; 7,01; 5,18 | LOLOS |
| Gelap: primary.deep #7CCBAF / bg.card | 8,76 | LOLOS |
| Gelap: PUTIH / primary #5FB89A (tombol utama) | 2,38 | GAGAL; teks tombol harus gelap #0F1613: 7,70 LOLOS |
| Gelap: PUTIH / primary.deep #7CCBAF (kartu hero berlatar primary.deep) | 1,91 | GAGAL; teks gelap #0F1613: 9,63 LOLOS |
| Gelap: ink #E8F0EC / accent #F2C14E | 1,45 | GAGAL: teks di atas accent harus tinta gelap di kedua tema (#2B2208: 9,37) |
| Gelap: status.alpa #B53434 (dipakai apa adanya) / bg.card | 2,79 | GAGAL; nilai gelap saat ini #F28B8B: 7,03 LOLOS |
| Gelap: border.input saat ini #6B7A74 / bg.card, bg.app | 3,71; 4,07 | LOLOS |
| Gelap: chart.inactive saat ini #4F8F79 / bg.card, bg.app | 4,40; 4,84 | LOLOS |
| Klaim brief "#1E5B4B hanya 2,24:1 di latar gelap" | 2,11 (bg.card gelap usulan), 2,32 (bg.app gelap usulan), 1,99 / 2,30 (kapur-raised, kapur gelap saat ini) | GAGAL pada semua; angka 2,24 tidak terhasil persis, kesimpulan brief benar |
| accent #F2C14E / bg.card (tepi tombol stabilo) | 1,68 terang; 9,95 gelap | GAGAL terang (hanya bila tombol tanpa garis tepi) |

Bagian 3 brief juga berbeda dari token yang sekarang: brief menulis `primary #1E5B4B`, token v7 memakai `papan #0A7655`; `bg.app` usulan `#F4F8F6` vs `latar-app #F3F6F4`; gelap `#0F1613` vs `#0D1412`. Semua pasangan token saat ini lolos, jadi mengganti palet bukan karena kontras.

### 3.3 Nilai usulan baru hasil hitung qa (untuk dimasukkan pm/sa ke `pertanyaan.md`; bukan keputusan)

| Token | Usulan | Dasar |
|---|---|---|
| `ink.muted` terang (turunan ink brief) | `#616866` | campuran ink `#1B2421` ke latar; terburuk 4,84 di bg.soft, 5,33 di bg.app, 5,71 di bg.card. Alternatif tanpa tambah hex: tinta-muted saat ini `#52605A` (5,71-6,60) |
| `ink.muted` gelap | `#9CA4A0` | terburuk 4,84 di bg.soft, 6,55 di bg.card, 7,19 di bg.app. Alternatif: `#9AA7A2` saat ini (4,83-7,48) |
| `border.input` terang bila dipakai di atas bg.soft | `#7D857D` | 3,55 bg.app, 3,80 bg.card, 3,22 bg.soft |
| `chart.inactive` terang | `#5A9681` | 3,21 bg.app, 3,43 bg.card |
| `border.input`, `chart.inactive` gelap | tidak perlu nilai baru | nilai saat ini sudah ≥3,7 |
| teks pada `primary` dan `primary.deep` gelap | gelap `#0F1613` (bukan putih) | tabel 3.2; berlaku juga untuk kartu hero berlatar `primary.deep` di tema gelap |
| teks di atas `accent` | selalu tinta gelap `#2B2208`, di kedua tema | ink gelap di atas accent 1,45:1 |
| `status.alpa` gelap | pakai `#F28B8B` saat ini | `#B53434` gagal di gelap |

## 4. Selisih ringkas terhadap brief bagian 1 dan 3, diurutkan menurut dampak

Tanda **[KEPUTUSAN]** = bertabrakan dengan keputusan tertulis lain (CLAUDE.md, UIX-02, tokens v7); manusia memilih.

| No | Selisih | Bukti | Keputusan? |
|---|---|---|---|
| 1 | Anggaran JS layar presensi: 318,9 kB gzip vs 150 kB; 73 dari 82 halaman melewati batas 330 kB CI; `/masuk` 275,7 vs 260. Muat 3,5 dtk pada Slow 4G+CPU 4x vs target 2 dtk | `data/perf.json`, `data/budget-tabel.txt`, bagian 2.3 | Anggaran 150 kB memang usulan di brief (bagian 11 poin 3); CI sudah merah |
| 2 | Area kosong besar di desktop (layar pertama): `/hari-ini` 1190×480, `/beranda` 1080×340, `/gerbang` 880×400, `/izin` 840×220, `/izin/baru` 530×400; kolom tabel `/siswa` 590 dan `/rombel` 610 px kosong | `hari-ini-saya-1440-terang.png`, `beranda-1440-terang.png`, `gerbang-1440-terang.png`; tabel 2.1 | Ya terhadap UIX-02 yang sengaja memilih halaman daftar datar tanpa kartu |
| 3 | Kepadatan: baris 44 px di 3 halaman daftar (brief 56-64), kontrol laptop 32-40 px (brief 44), teks HP dominan 13 px (brief 14-16), kolom isian HP 15 px (brief ≥16) | tabel 2.1, `data/ukur.json` | **[KEPUTUSAN]** `CLAUDE.md` V8 dan UIX-02 memilih 36/44; kolom 15 px sesuai aturan "isi HP minimal 15" di CLAUDE.md |
| 4 | Warna: kontras token saat ini lolos semua; palet brief (#1E5B4B) bukan palet v7 (#0A7655). Nilai usulan brief gagal di 4 titik (border.input di bg.soft, chart.inactive di bg.app, teks putih di primary gelap, alpa terang di gelap) | bagian 3 | **[KEPUTUSAN]** palet brief vs v7 (11/12 Des) |
| 5 | Modal: tak ada ikon bulat, backdrop menutup formulir dan drawer, 5 dari 8 varian tidak ada (Hapus dengan ketik nama, Sukses, Belum disimpan, Gagal, Tanya dengan chip), 3 `window.confirm`, Tolak alasan tidak wajib | bagian 2.5, `modal-*` | Tolak opsional adalah keputusan UIX-01 A6 **[KEPUTUSAN]** |
| 6 | Banyak tombol hijau utama per layar: `/dasbor` 8, `/sesi` 2 + stabilo | tabel 2.1 | Brief "satu tombol utama" |
| 7 | Target sentuh HP <44: `/dasbor` 16, `/rekap` 12, `/rombel` 12, `/gerbang` 5, kotak cari 40 px | tabel HP | Tidak |
| 8 | Font: Plus Jakarta Sans 100% (brief: Inter, bobot judul 700 sudah sesuai); angka tabular hanya 44% di `/dasbor` | tabel 2.1, `skrip/misc.mjs` | **[KEPUTUSAN]** `tokens.json` dan CLAUDE.md memilih Plus Jakarta |
| 9 | Shell: menu samping berlabel 248 px dengan tombol sematkan per butir (rail ikon hanya 1024-1279 px); brief: rail ikon ramping default, label lewat sematkan | `beranda-1440-terang.png` | **[KEPUTUSAN]** brief bagian 11 poin 4 |
| 10 | Layout: halaman daftar datar tanpa kartu bento (`/izin`, `/rekap`, `/hari-ini` semua); beranda staf tanpa kartu hero, delta "vs kemarin" dan sparkline (hanya di `/dasbor`) | `izin-1440-terang.png`, `beranda-1440-terang.png` | **[KEPUTUSAN]** brief 7.1/7.2 vs UIX-02 |
| 11 | Beranda HP orang tua: status anak berada di bawah lima kartu tautan (sekitar 790 px dari atas, di tepi layar 844); tak ada tombol "Ajukan izin" di aplikasi, hanya lewat tautan WhatsApp (/t) | `alur-ortu-1-portal-390-terang.png` | Brief 7.4; izin lewat tautan adalah keputusan ORT-01 |
| 12 | Teks terpotong tanpa title: 7 "Tanpa lampiran" di `/dasbor` HP, 1 nama siswa di `/izin` HP | `data/ukur.json` | Tidak |
| 13 | Keadaan "tanpa sinyal" tidak dibedakan dari galat pada `/hari-ini` dan `/izin` saat permintaan gagal (teks sama "belum bisa dimuat… Coba lagi") | `keadaan-hari-ini-offline-390-terang.png`, `keadaan-izin-offline-1440-terang.png` | Tidak (lihat batas di bagian 7) |

## 5. Uji alur sebagai peran asli (Playwright, `r0/skrip/flows.mjs`, langkah dan hitungan nyata)

### 5.1 Guru senior mengisi sesi di HP (guru, 390×844, sesi X AKL 1 jam ke-3, 32 siswa, 2 tidak hadir)

Dari `/hari-ini` sampai "Presensi X AKL 1 terkirim": **8 ketukan, 0 ketikan, 4 layar** (Hari ini, Isi presensi, lembar pilih status, lembar ringkasan).

| Ketukan | Aksi | Layar sesudahnya |
|---|---|---|
| 1 | "Isi presensi" pada kartu "Sedang berlangsung" | `/sesi/[id]`: kartu bantuan "Mengisi presensi, 2 langkah" muncul, baris siswa pertama di y=523 px dari 844 |
| 2 | "Semua hadir" | 32 siswa menjadi Hadir; tombol berganti menjadi "Periksa dan kirim" |
| 3, 4 | Nama siswa 1, lalu "Sakit" | lembar pilih status menutup sendiri |
| 5, 6 | Nama siswa 2, lalu "Izin" | idem |
| 7 | "Periksa dan kirim" | lembar "Periksa sebelum kirim": 30 Hadir, 1 Izin, 1 Sakit, daftar yang tidak hadir, "Presensi masih bisa diubah sampai pukul 23.59 hari ini" |
| 8 | "Kirim presensi" | "Presensi X AKL 1 terkirim. Hadir 30 · Telat 0 · Izin 1 · Sakit 1 · Alpa 0" dengan "Ubah presensi ini" |

Bila semua hadir: 4 ketukan (1, 2, 7, 8). Tiap ketukan tambahan untuk yang tidak hadir = 2 ketukan. Waktu mesin per langkah 22-165 ms; waktu manusia TIDAK diukur (target pilot "≤30 detik" tidak dapat dibuktikan dengan skrip; yang terhitung hanya jumlah ketukan). Catatan: langkah "Semua hadir" di log skrip bertuliskan 30 dtk karena selektor tunggu saya salah (artefak skrip), UI bereaksi seketika.
Bukti: `alur-guru-1..7-390-terang.png`, `data/alur.json`.

Titik yang bisa membingungkan guru baru (tidak ada kegagalan, tetapi menyebabkan bertanya):
1. Kartu bantuan 2 langkah memakai sekitar 220 px (bersama bilah "Semua hadir" 64 px); daftar siswa mulai di y=523 sehingga hanya 2 baris pertama terlihat sebelum "Mengerti" diketuk. Kartu hanya muncul sekali menurut spesifikasi, tetapi tidak ada tombol Bantuan yang menyala di layar yang sama (ada tombol "Bantuan" di kepala).
2. Segmented "Semua 32 / Belum 32 / Tidak hadir 0" memakai hijau penuh yang sama dengan tombol "Semua hadir": filter terpilih terbaca seperti tombol aksi.
3. Nama siswa panjang membungkus 3 baris di HP dan di dua kolom laptop ("ANISA NUGROHO NASUTION"), tinggi baris 64-84.
4. Dua keadaan "Belum diisi": garis putus-putus dan "?" tidak dijelaskan di layar, hanya di kartu bantuan yang bisa sudah ditutup.
5. Tombol utama berganti label dari "Lihat 32 siswa yang belum diisi" (stabilo) ke "Periksa dan kirim" (hijau); setelah "Semua hadir" warna tombol ikut berganti. Wajar, tetapi guru senior perlu memahami dua warna berbeda untuk "tombol yang sama".
Hal baik yang terbukti: tidak ada isian diam-diam (semua mulai "Belum diisi"), ringkasan hanya menampilkan yang tidak hadir, jendela ubah sampai 23.59 tertulis, tanda tanpa sinyal ada (`keadaan-sesi-tanpa-sinyal-390-terang.png`: "Tidak ada sinyal. Presensi disimpan di HP dan dikirim otomatis saat sinyal kembali").

### 5.2 Orang tua melihat status anak (portal, 390×844, dua anak)

| Tujuan | Ketukan | Catatan |
|---|---|---|
| Melihat status anak pertama hari ini | 0 ketukan, 0 gulir pada layar 844 px | Chip "Hari ini: Hadir" pada sekitar y=790: tepat di tepi layar; didahului lima kartu tautan (Panduan, Kartu ujian, Tagihan, Pesan WhatsApp, Buku penghubung) setinggi sekitar 450 px |
| Riwayat 7 hari | 0 ketukan, 1 gulir; default memperlihatkan 30 hari (27 baris) | tab 30/90/180 hari, tidak ada pilihan 7 hari; halaman setinggi 2618 px |
| Pindah ke anak kedua | 1 ketukan | `ChildPicker` di pojok kiri atas |
| Menghubungi wali kelas | 2 ketukan ("Buku penghubung", lalu memilih anak) | halaman berisi daftar anak "Belum ada pesan"; tidak ada tombol "Hubungi wali kelas" langsung |
| Mengajukan izin | tidak ada jalan di aplikasi | izin lewat tautan WhatsApp `/t` (keputusan ORT-01); brief 7.4 meminta tombol utama "Ajukan izin" |

Titik membingungkan: pemilih anak menempel di tepi kiri-atas layar tanpa jarak (`left 0, top 0`, lihat Bug B6); dua anak bernama hampir sama ("ANISA FIRMANSYAH", "ANISA SUSANTO PERMATA") hanya dibedakan lewat nama belakang; "Halo, Nadia" menyapa wali tetapi anak ditulis dengan huruf kapital semua. Bukti: `alur-ortu-1..3-390-terang.png`.

## 6. Daftar bug

| ID | Pemilik | Langkah reproduksi | Diharapkan | Terjadi | Keparahan |
|---|---|---|---|---|---|
| B1 | frontend | Guru, HP, `/sesi/[id]`, ketuk nama siswa, jalankan axe pada lembar "Pilih kehadiran untuk ..." | Nama aksesibel tombol memuat teks yang terlihat (WCAG 2.5.3) | Lima tombol (Hadir, Telat, Izin, Sakit, Alpa) berlabel `"Hadir: Ada di kelas"` sedangkan yang tampak "Hadir" dan "Ada di kelas"; axe `label-content-name-mismatch` serius, 5 simpul (`data/modal.json`, entri sheet-status). Pengguna kontrol suara yang mengucapkan nama yang tampak ("ketuk Hadir") bisa gagal | Sedang |
| B2 | frontend (cek ke backend bila beda sumber) | Kepala sekolah, jam 08.40 10 Des: bandingkan `/` ("13 sesi perlu diisi, dari 101 sesi hari ini, 66 belum mulai") dengan `/dasbor` ("22 dari 99 sesi sudah diisi, 77 belum jatuh tempo", "Semua sesi yang sudah lewat sudah diisi") | Total sesi hari ini sama di kedua layar; "perlu diisi" konsisten | 101 vs 99 sesi; 13 vs 0 perlu diisi. API `/attendance/today?scope=all` mengembalikan 101 sesi (22 terkirim, 11 berjalan, 68 belum mulai). Dua definisi berbeda tanpa penjelasan di layar. Catatan: jam saya paku hanya pada header `Date` respons `/attendance/today`; bila `/dasbor` memakai jam atau endpoint lain, sebagian selisih bisa artefak pengukuran, ulangi tanpa pin jam untuk memastikan | Sedang |
| B3 | frontend | Laptop, `/izin-guru` "Ajukan izin" (formulir terisi), klik di luar dialog; sama untuk drawer `/jadwal` | Formulir yang berubah tidak tertutup oleh klik latar (brief bagian 6 Edit/Hapus); ada dialog "Belum disimpan" | Semua dialog, drawer, dan lembar tertutup oleh klik latar; isian hilang tanpa peringatan. Tidak ada `onInteractOutside` di seluruh `apps` dan `packages/ui/src` | Sedang |
| B4 | frontend | HP, `/dasbor`, `/rekap`, `/rombel`, `/gerbang` | Target sentuh ≥44×44 | Setujui/Tolak tinggi 40; tautan "7 izin menunggu persetujuan" 16 px; tautan rombel 18-28 px; paginasi 36 px; kotak cari 40 px (detail di tabel HP) | Sedang |
| B5 | frontend | HP, kolom isian mana pun (mis. `/izin` cari, `/masuk` email) | ≥16 px (brief; mencegah zoom otomatis iOS) | 15 px; 14 px di `/siswa` dan `/rombel` | Rendah-sedang |
| B6 | frontend | Orang tua, HP, `/portal` | Pemilih anak berjarak dari tepi layar | Dua tombol pemilih menempel di `left 0, top 0` (`alur-ortu-1-portal-390-terang.png`) | Rendah |
| B7 | frontend | `pnpm build` lalu `pnpm --filter @absah/web budget` | Hijau (CI) | Merah: 73 dari 82 halaman melewati batas; sudah ada sebelum audit | Tinggi (CI) |
| B8 | frontend | Palet Ctrl+K lalu Esc | Fokus kembali ke tempat semula | Fokus jatuh ke `body` (berlaku saat dibuka lewat pintasan, tanpa tombol pembuka) | Rendah |
| B9 | frontend | HP, `/dasbor` daftar izin: "Tanpa lampiran"; `/izin`: nama siswa panjang | Teks terpotong punya `title` atau bisa dibuka | 7+1 teks ber-elipsis tanpa `title` | Rendah |
| B10 | frontend | Laptop, Tab ke tombol segmented di `/izin` | Cincin fokus 2 px dengan jeda di luar | Offset -2 px (di dalam) pada 5 tombol; kedip 3 px berwarna teks sekitar 100 ms sebelum menetap | Rendah |
| B11 | frontend | `/dasbor` (laptop dan HP), kepala sekolah | Satu tombol utama per layar (brief bagian 5); sisanya teks atau garis | 8 tombol hijau utama ("Rekap dan unduhan" + 7 "Setujui izin"); `/sesi` 2 hijau + 1 stabilo | Rendah (brief) |
| B12 | frontend | `rg window.confirm` | Semua modal memakai komponen bersama | 3 `window.confirm` tersisa: `(portal)/t/page.tsx:200`, `integrasi/keys.tsx:81`, `integrasi/webhooks.tsx:149` | Rendah |
| B13 | qa/frontend (tes) | `playwright test --project=hp e2e/{izin,presensi,presensi-offline,sidebar,tema}.spec.ts` | Hijau | 7 gagal: tes memakai akun admin, `NarrowScreenGuard` menampilkan "Buka di layar yang lebih lebar" (keputusan V10). Ini TES USANG; perlu keputusan: pindahkan tes HP ke peran guru atau tandai laptop-only. Tidak saya ubah | Info |

Bukan bug produk, hanya catatan lingkungan: kegagalan `sidebar.spec.ts` laptop yang dicatat sejak 28 Nov kini tidak muncul (2 lulus).

## 7. Yang tidak dapat diukur, dan alasannya

- Waktu manusia (guru senior, "≤30 detik"): skrip hanya menghitung ketukan; butuh pengguna nyata.
- Perangkat HP nyata dan jaringan nyata: throttle CDP hanya simulasi.
- Keadaan tanpa sinyal sebenarnya: `page.route` abort dan `setOffline` dipakai; peramban tetap `navigator.onLine=true` pada abort, jadi "galat" dan "offline" tampil sama di `/hari-ini` dan `/izin`. Belum dipastikan apakah di perangkat yang benar-benar offline layar yang tampil berbeda (service worker diblokir di pengukuran; produksi mendaftarkannya).
- Admin/operator (2FA, diblokir di bawah 500 px): `/staf`, `/setup`, `/integrasi`, ExitDialog, Dialog "Hapus", form data sekolah tidak ditangkap.
- Anak di beberapa sekolah: butuh dua sekolah; dijaga `golden-ortu.spec.ts` (tidak dijalankan di sini).
- Regresi visual per piksel dan zoom teks 130%: tidak diukur.
- E2E penuh (1,9 jam): tidak dijalankan.
- Kasus tepi pilot (sesi terlewat bukan hadir, koreksi sesi terkunci, RLS antar-workspace): di luar R0, dicakup suite API dan `koreksi.spec.ts`; tidak dijalankan ulang.
- Deteksi "kartu" dan "ruang kosong" memakai heuristik (radius ≥12, bayangan atau garis, ukuran ≥160×70; persegi kosong pada grid 10 px). Hitungan target sentuh bisa positif palsu pada kartu pilihan berlabel kecil (ditandai di tabel).

## 8. Kesiapan R0

R0 qa selesai dan dapat dipakai sebagai dasar R1: baseline lint, tipe, dan tes hijau; kegagalan yang sudah ada hanya anggaran JS (CI) dan tujuh tes HP admin yang usang. Semua selisih bagian 5 dan 3 ada buktinya; tujuh butir butuh keputusan manusia (bagian 4, bertanda **[KEPUTUSAN]**).

## Lampiran A. Keluaran skrip kontras (lengkap)

Lihat `r0/data/kontras-keluaran.txt` (331 baris). Perintah: `node r0/skrip/kontras.mjs design/ds/absah/tokens.json`. Cuplikan baris GAGAL:

```
GAGAL   1.62    3  stabilo (tombol) / kapur-raised, batas komponen  #F5C542 / #FFFFFF
GAGAL   1.68    3  accent / bg.card (tepi tombol stabilo)  #F2C14E / #FFFFFF
GAGAL   1.45  4.5  ink gelap #E8F0EC / accent (bila tinta ikut tema)  #E8F0EC / #F2C14E
GAGAL   2.93    3  border.input #848C84 / bg.soft  #848C84 / #E3EFEA
GAGAL   2.88    3  chart.inactive #5F9F89 / bg.app  #5F9F89 / #F4F8F6
GAGAL   2.79  4.5  status.alpa #B53434 (nilai terang, dipakai apa adanya) / bg.card gelap  #B53434 / #16201C
GAGAL   2.11  4.5  primary terang #1E5B4B / bg.card gelap usulan #16201C
GAGAL   2.32  4.5  primary terang #1E5B4B / bg.app gelap usulan #0F1613
GAGAL   1.99  4.5  primary terang #1E5B4B / kapur-raised gelap SAAT INI #1A2521
GAGAL   2.30  4.5  primary terang #1E5B4B / kapur gelap SAAT INI #0F1714
RINGKAS: 171 LOLOS, 10 GAGAL dari 181 pasangan (bagian A+B; bagian D heuristik, tidak dihitung).
```

## Lampiran B. Perintah yang dijalankan

```
git rev-parse HEAD; git status --short | wc -l            # a3ab8bc..., 46 (sebelum dan sesudah)
pnpm turbo lint typecheck test --force --continue --no-color
API_URL=http://localhost:4720 pnpm --filter @absah/web build
pnpm --filter @absah/web budget ; node scripts/bundle-budget.mjs --table
playwright test --project=laptop e2e/{sidebar,a11y,fokus,izin,presensi,tema,rekap}.spec.ts   # 14 lulus, 1 lewati
playwright test --project=hp     e2e/{sidebar,a11y,izin,presensi,presensi-offline,tema}.spec.ts # 4 lulus, 7 gagal, 2 lewati
node r0/skrip/kontras.mjs design/ds/absah/tokens.json
zsh r0/skrip/r0-up.sh   # basis data absah_r0_qa, API :4720, web :3720, login demo
node r0/skrip/{shoot,modals,kbd2,perf,flows,states}.mjs
```
