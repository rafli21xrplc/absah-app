# Pertanyaan terbuka rombak UI/UX

Ditulis 2026-12-17 oleh pm (fase R0). Brief (`brief.md`) menang atas token v2 dan board v2, tetapi brief tidak otomatis menang atas keputusan yang **sudah dinyatakan final** setelah itu (UIX-02 P2, P3, P4; `docs/fitur/UIX-02-ui-modern.md` bagian C). Di tempat itu pm menampilkan pertentangan dan **tidak memilih**; kolom "Rekomendasi" adalah usulan pm, bukan keputusan. Pemutus akhir semua butir bertanda Surya adalah Surya.

Bukti angka kontras di sini adalah hitungan awal pm (rumus WCAG 2.x, skrip sekali pakai), bukan bukti. Bukti resmi = skrip uji R1.

## Ringkasan

| ID | Pertanyaan | Pemutus | Memblokir |
|---|---|---|---|
| A1 | Status Hadir hijau lembut | Surya | R1: tidak (nilai sudah dipakai) |
| A2 | Hex `bg.app` dan seluruh tema gelap | Surya mendelegasikan ke sa + skrip | R1: **ya** sampai didelegasikan |
| A3 | Jendela ubah 23.59 dan anggaran 150 KB | Surya, sa | R1: tidak. 150 KB memblokir R4 (HP guru) |
| A4 | Rel ikon + tombol sematkan | Surya | R3 |
| A5 | Halaman Tahun ajaran | Surya | R6 |
| A6 | Logo resmi | Surya | R3 (tampilan akhir); R1 tidak |
| B1 | UIX-02 (daftar datar, final) vs kartu bento brief | **Surya** | R2, R3 |
| B2 | Font Inter vs Plus Jakarta Sans | Surya | R1: **ya** |
| B3 | Palet brief (#1E5B4B) vs token v6 (emerald #0A7655) | **Surya** | R1: **ya** |
| B4 | Fixture vs aturan "blok tanpa data tidak tampil" | Surya | R4 |
| B5 | Tinggi kontrol 44 vs 36; baris tabel 56-64 vs 36/44 | Surya | R2 |
| B6 | "Satu tombol utama" dan stabilo | Surya | R2 |
| B7 | Hex status (alpa #B53434) dan aturan merah | sa, Surya | R1: **ya** |
| C1 | Lokasi komponen dan katalog | sa, Surya | R2 |
| C2 | Beranda staf 7.1 = `/dasbor` atau `/` | Surya | R4 |
| C3 | Nilai `SourceChip` | Surya, sa | R2 (ringan) |
| C4 | Data per siswa tabel 7.2 | Surya, sa | R4 (7.2) |
| C5 | "Ajukan izin" dan "Hubungi wali kelas" di portal | Surya, bizdev | R4 (7.4) |
| C6 | Topbar desktop dan ikon notifikasi | Surya | R3 |
| C7 | Penomoran `tokens.json` ("v3" vs versi 7) | sa | tidak |
| C8 | Dasar kode: working tree kotor dan 27 PR terbuka | **Surya** | R1: **ya (keras)** |
| C9 | Boleh jalan sebelum pilot? | Surya | gerbang G0 |
| C10 | Layar di luar brief (DUDI, lapor, alumni, kios) | Surya | R6 |
| C11 | Lingkup dan aturan modal | Surya | R2, R5 |
| C12 | Kolom isian HP 16 px, gerak 120-240 ms | sa | tidak (masuk ADR) |
| C13 | Regresi visual | sa, Surya | R6 |
| C14 | Penanda tanggal berpanah di Beranda | Surya, sa | R4 |

**Memblokir R1 (token dan tema):** A2, B2, B3, B7, C8. **Tidak memblokir R1:** A1, A3, A4, A5, A6, B1, B4, B5, B6, C1-C7, C9-C14 (C9 memblokir keputusan memulai, bukan isi R1).

---

## A. Enam keputusan di brief bagian 11

### A1. Status Hadir hijau lembut

- **Konteks.** Brief mengatakan status Hadir "menyimpang dari token v2". Di repo itu sudah terjadi: `design/ds/absah/tokens.json` token `hadir` = `#0A7655` teks, `hadir-soft` = `#DFF3EA` latar (catatan token: "v2: diselaraskan dengan papan Sistem-UI; v1 menulis netral"); `packages/ui/src/components/chip.tsx:48` memakai `bg-hadir-soft text-hadir` dengan titik. Jadi keputusan sebenarnya adalah mempertahankan yang sudah ada. Brief juga bertentangan dengan dirinya: aturan warna 1 menulis "hijau **penuh** sebagai latar status hanya pada chip Hadir", tabel token menulis "hijau **lembut** + label". Hitungan awal: `#0A7655` di atas `#DFF3EA` 4,86:1 (terang); `#45C795` di atas `#163D30` 5,65:1 (gelap).
- **Pilihan.** (a) Hijau lembut seperti sekarang. (b) Hijau penuh (latar `papan`, teks putih) hanya untuk chip Hadir. (c) Kembali ke netral (token v1).
- **Rekomendasi.** (a), dan tulis ulang aturan warna 1 brief memakai kata "lembut". Alasan: hijau penuh pada setiap baris Hadir (mayoritas baris) bersaing dengan tombol utama dan membuat tabel berat; "hijau brand hanya untuk aksi dan navigasi" (aturan 1) lebih terjaga bila Hadir tidak sekuat tombol.
- **Tertahan.** Tidak ada untuk R1 selama (a). Bila (b), `StatusChip` dan semua pengujian kontras chip dihitung ulang.

### A2. Hex `bg.app` dan seluruh warna tema gelap (usulan, belum diuji)

- **Konteks.** Brief menandai `#F4F8F6`, `#0F1613`, `#16201C`, `#1D3A31`, `#5FB89A`, `#7CCBAF`, `#E8F0EC` sebagai usulan belum diuji. Token repo hari ini: `latar-app` `#F3F6F4`/`#0D1412`, `kapur-raised` `#FFFFFF`/`#1A2521`, `papan` gelap `#45C795`. Hitungan awal: brief `#5FB89A` di `#0F1613` 7,70:1 (lolos), `#1E5B4B` di `#0F1613` 2,32:1 (brief sendiri menyebut 2,24; gagal, jadi memang tidak boleh dipakai di gelap).
- **Pilihan.** (a) Surya mendelegasikan: sa menetapkan nilai terang dan gelap yang lolos skrip, Surya menilai tangkapan layar. (b) Surya menetapkan hex sendiri.
- **Rekomendasi.** (a). Keputusan Surya yang sebenarnya adalah palet (B3); nilai turunan gelap adalah soal hitung, bukan selera.
- **Tertahan.** R1-1 (ADR token) sampai (a) atau (b) dipilih.

### A3. Jendela ubah presensi sampai 23.59 dan anggaran 150 KB

- **Konteks, 23.59.** Brief menyebutnya "usulan, belum disepakati". Itu **sudah berlaku di server**: `absah-api/apps/server/src/modules/attendance/domain/session-plan.ts:5` (`LOCK_AT = 23 * 60 + 59`), `packages/contracts/src/attendance/enums.ts:8` ("submitted can be refilled until the 23.59 lock") dan `sessions.ts:58` ("Can be sent again until the session locks at 23.59"). Tidak ada keputusan baru; yang perlu hanya mengubah kata "usulan" di brief dan memastikan layar menyebutnya (bagian 7.3 butir 7).
- **Konteks, 150 KB.** Anggaran sekarang 330 kB gzip per halaman (`apps/web/scripts/budget.json`), dasar bersama React + Next sekitar 240 kB (`CLAUDE.md` U9b), dan langkah `budget` gagal di lokal sejak sebelum UIX-02 (73 dari 82; `docs/fitur/UIX-02-verifikasi.md` bagian 8, P6). Angka 150 KB lebih kecil dari dasar bersama, jadi tidak bisa berarti "total gzip". Brief tidak menyebut gzip atau mentah, dan tidak menyebut halaman (`/hari-ini`, `/sesi/[id]`, atau keduanya).
- **Pilihan.** (a) Batas total halaman tetap `budget.json` dan 150 KB dibaca sebagai "tambahan khusus halaman di atas dasar bersama". (b) Turunkan batas total (butuh pengurangan dasar, di luar lingkup). (c) Hapus angka 150 KB.
- **Rekomendasi.** 23.59: tidak perlu keputusan, cukup konfirmasi Surya bahwa itu sudah benar. 150 KB: (a), dengan angka tambahan diukur qa lebih dulu di `/hari-ini` dan `/sesi/[id]` (belum diketahui; qa) lalu ditetapkan lewat ADR; tidak ditetapkan pm sekarang.
- **Tertahan.** Kriteria selesai R4 (HP guru). R1 tidak.

### A4. Rel ikon dengan tombol sematkan, atau hanya rel ikon

- **Konteks.** Keadaan sekarang: rel 72 px **otomatis** hanya di lebar 1024-1279 px; mulai 1280 px menu 248 px berlabel (`components/use-wide-screen.ts`, `UIX-02-ui-modern.md` L1). Tooltip rel = atribut `title` (`side-nav.tsx:135`), bukan komponen tooltip dan tidak muncul lewat fokus keyboard. "Pin" di V12 menyematkan **item menu** ke atas (`onTogglePin`, tersimpan di `localStorage` `absah.menu.<userId>.<schoolId>`, `lib/menu-prefs.ts`), bukan melebarkan rel; dua hal berbeda memakai kata sama. Brief sendiri tidak konsisten: "rel ikon ramping di kiri" dengan "pengguna baru melihat label, pengguna lanjut memakai rel ramping" tidak menyebut keadaan awal pada >= 1280 px. "Simpan pilihannya per akun": preferensi sekarang per peramban (tidak ikut berpindah perangkat); per akun di server butuh endpoint baru (tidak ada).
- **Pilihan.** (a) Rel 72 px bawaan di semua lebar >= 1024; tombol "Lebarkan" membuka label. (b) Berlabel bawaan di >= 1280 (seperti sekarang), tombol "Ciutkan menu" menjadi rel; di 1024-1279 tetap rel. (c) Tanpa tombol, perilaku sekarang.
- **Rekomendasi.** (b), karena alasan brief sendiri adalah pengguna baru perlu melihat label, dan UIX-02 L1 (248 px) sudah disetujui; simpan di prefs yang sama dengan V12 (per akun + sekolah, per peramban, tanpa API baru); beri nama berbeda dari "sematkan" V12 ("Ciutkan/Lebarkan menu" vs "Sematkan ke atas") agar guru tidak bingung (uji kemudahan); tooltip menjadi komponen yang juga muncul saat fokus.
- **Tertahan.** R3 (shell). R1 tidak.

### A5. Halaman Tahun ajaran belum didesain

- **Konteks.** Tidak ada rute dan tidak ada endpoint kelola. Tahun ajaran dibuat otomatis oleh impor Dapodik/EMIS (`absah-api/packages/contracts/src/openapi.ts:430`) dan hanya dibaca lewat `GET /reports/semesters` dan `academicYearId` di konteks (`contracts/src/platform/context.ts:63`). `nav-menu.ts` sengaja tidak memuat entri; `docs/ui/SLICING_PLAN.md:62` mencatat "tidak dikerjakan, tunggu papan". Halaman kelola (buat tahun, semester, libur) berarti data dan endpoint baru, padahal brief bagian 1 menyatakan tidak menambah fitur. Kebutuhan pilot atas halaman ini: belum diketahui (bizdev/Surya).
- **Pilihan.** (a) Hanya rancangan (spesifikasi `docs/fitur/` + papan), tanpa kode, ditandai usulan, sesuai kalimat brief. (b) Halaman baca saja dari endpoint yang ada (daftar semester). (c) Tunda sampai ada kebutuhan pilot.
- **Rekomendasi.** (a) di R6; bangun hanya setelah sa menulis kontrak dan Surya menyetujuinya. Tanpa kebutuhan pilot yang jelas, fitur ini tidak layak dibangun (standar fitur bagian 1 butir 2).
- **Tertahan.** Hanya R6.

### A6. Logo resmi belum tersedia; ikon di rel masih perkiraan

- **Konteks.** Repo punya `BrandMark` SVG (centang di kotak membulat dengan titik kuning; `features/auth/brand.tsx`) dan ikon PWA PNG (`apps/web/public/icons`). Itu yang dipakai sekarang; bukan logo "resmi" menurut brief. Ikon menu adalah `lucide-react` (`nav-menu.ts`), bukan gambar. Titik kuning pada logo muncul di setiap layar yang memuat merek dan bertabrakan dengan aturan "satu stabilo per layar" (lihat B6).
- **Pilihan.** (a) Pakai `BrandMark` sebagai pengganti sementara dan tandai di PR; ganti saat berkas resmi ada. (b) Tunggu berkas resmi sebelum R3 selesai.
- **Rekomendasi.** (a); logo resmi adalah aset dari Surya, bukan keputusan desain.
- **Tertahan.** Hanya tampilan akhir R3 dan materi bizdev.

---

## B. Pertentangan brief dengan keadaan repo

### B1. UIX-02 (daftar datar, final) vs kartu bento 20 px tanpa garis dari brief

- **Konteks.** `UIX-02-ui-modern.md` (disetujui pemilik 2026-12-12, mengikuti Figma) menetapkan: halaman daftar **datar** tanpa kartu (L10 "datar: daftar, tabel, KPI, ringkasan"; kartu radius **12**, garis 1 px, **tanpa bayangan**), **tanpa strip atas** (L2), menu samping 248 px abu terang dengan item aktif pil putih (L1), strip KPI datar tanpa kartu dan ikon (L5), baris 44 px (P4). P2, P3, P4 ditandai **Final**. Brief menetapkan: kartu bento radius **20 px**, bayangan lembut, **tanpa garis tepi** (bagian 4), tabel kaya dengan kartu ringkasan, topbar, dan menyatakan "layout dari desain segar (rel ikon, kartu bento) sudah disetujui". Tanggal pembuatan brief tidak tercatat di berkas; UIX-02 bertanggal 12 Des. **Dua persetujuan pemilik yang saling bertentangan**; pm tidak bisa menentukan mana yang terbaru.
  Kondisi kode: shell kartu v3 (radius 20, tanpa garis, bayangan; `components/card-shell.ts`) **sudah ada** dan dipakai semua kartu; UIX-02 baru menerapkan pola datar di 3 halaman (`/izin`, `/hari-ini` semua sesi, `/rekap`) dan hanya di **working tree** (belum di-commit); gelombang 2 dan 3 UIX-02 (U2-07 sampai U2-12, termasuk U2-08 yang mengubah kartu bersama menjadi radius 12 tanpa bayangan) belum dimulai.
- **Pilihan.** (a) Brief menang penuh: 3 halaman datar dikembalikan ke kartu (membatalkan UIX-02 gelombang 1). (b) UIX-02 menang untuk halaman daftar (datar), brief untuk Beranda/dasbor, sesi, portal (kartu bento): dua gaya sengaja hidup berdampingan, dengan aturan tertulis "daftar = datar, papan ringkasan = kartu". (c) UIX-02 menang penuh; brief dipangkas.
- **Rekomendasi.** (b) paling kecil biaya dan sesuai isi brief (kartu ringkasan dan hero ada di Beranda/dasbor, tabel "bergaris tipis" di dalam kartu); tetapi brief 7.2 meminta kartu ringkasan di atas tabel rekap, yang bertentangan dengan strip KPI datar UIX-02 di `/rekap` dan `/hari-ini` (halaman 7.2 itu sendiri). Karena itu **pm tidak merekomendasikan (b) tanpa jawaban Surya**: pertanyaan ke Surya adalah apakah halaman 7.2 (rekap dan sesi desktop) mengikuti brief (kartu ringkasan) atau UIX-02 (strip datar).
- **Tertahan.** R2 (varian `Card`, `StatTile`, `DataTable`), R3 (kerangka), R4 (7.2), dan nasib commit UIX-02 (C8). R1 tidak.

### B2. Font: Plus Jakarta Sans di repo vs Inter di brief

- **Konteks.** `tokens.json` `type.families.sans` = Plus Jakarta Sans; berkas lokal `packages/ui/fonts/plus-jakarta-sans-latin-wght-normal.woff2`, dimuat di `apps/web/app/fonts.ts` (`next/font/local`, offline). `CLAUDE.md` bagian UI Absah: "Huruf: Plus Jakarta Sans lewat `next/font`" dan "bila desain bertabrakan dengan aturan, berhenti dan tanya". Brief: Inter; Plus Jakarta hanya untuk logo dan pemasaran. Judul sudah bobot 700 (tidak ada 800; bukti `tokens.json`, grep kosong). Konsekuensi yang pasti: metrik lebar teks berbeda, jadi pengukur tumpang tindih nama (`sesi-lebar.spec.ts`, BUG-SESI-01 pada lebar 1024-1559 px) dan `kepadatan.spec` harus diukur ulang; menambah satu berkas font (ukuran: belum diketahui) mengenai anggaran 330 kB; kios (`apps/kiosk`) memuat token yang sama. Dukungan `font-variant-numeric: tabular-nums` pada kedua font: belum diverifikasi (frontend).
- **Pilihan.** (a) Inter untuk antarmuka, Plus Jakarta hanya logo (brief). (b) Tetap Plus Jakarta Sans. (c) Inter di staf/portal, kios tidak diubah.
- **Rekomendasi.** (a) bila Surya memang menginginkan "font CMS yang umum"; syaratnya qa mengukur ulang tumpang tindih pada 320-1880 px sebelum R1 dinyatakan selesai. Tidak ada alasan pilot untuk menolak.
- **Tertahan.** R1-4 (font). 

### B3. Palet: token brief (`#1E5B4B`, `#F4F8F6`) vs token v6/v7 (emerald `#0A7655`, `#F3F6F4`)

- **Konteks.** `#1E5B4B` adalah papan **versi 4** (riwayat `tokens.json`: "v4 2026-11-25: Palet CMS: papan #1E5B4B, stabilo #F2C14E, kapur hangat, menu samping hijau tua"); v6 (27 Nov) **menggantikannya** dengan emerald `#0A7655` dan netral dingin, dan `CLAUDE.md` mencatat "Jangan kembali ke netral hangat kekuningan: membuat layar terlihat kusam". UIX-02 P3 menandai palet v6 **Final**. Perbandingan nilai (brief → repo): primary `#1E5B4B` → `#0A7655`; `bg.app` `#F4F8F6` → `#F3F6F4` (selisih nyaris tak terlihat); `bg.soft` `#E3EFEA` → `#DFF3EA`; `ink` `#1B2421` → `#111C18`; `accent` `#F2C14E` → `#F5C542` terang, `#F2C14E` gelap; `border.input` `#848C84` → `#7B8680`; `chart.inactive` `#5F9F89` → `#3E9B7A` (`ui-v3-audit.md` memberi alasan memilih `#5F9F89` dulu). `primary.deep` brief `#143F34` merangkap hover, tekan, dan hero, sedangkan repo memisahnya: `papan-deep` `#075E44` (hover) dan `papan-hero` `#0A5A42` (hero). Hitungan awal: `#1E5B4B` di putih 7,91:1; `#0A7655` di putih 5,62:1; keduanya lolos teks. Tujuan brief #2 "hijau yang hidup": `#1E5B4B` lebih tua dan lebih redup daripada `#0A7655`.
- **Pilihan.** (a) Pertahankan emerald v6 dan ambil sisa brief (latar putih kehijauan, kartu, chip, tipografi). (b) Pakai `#1E5B4B` brief. (c) Gabungan: emerald untuk aksi, `#1E5B4B`/`#143F34` hanya kartu hero.
- **Rekomendasi.** (a): memenuhi kalimat tujuan brief ("hijau yang hidup"), tidak membatalkan P3, dan tidak memutar balik keputusan 27 Nov yang diambil karena alasan serupa. Ini keputusan selera Surya; pm hanya menandai bahwa (b) berarti membatalkan P3 dan v6.
- **Tertahan.** R1 seluruhnya (nilai token dan ADR).

### B4. `CLAUDE.md` "blok tanpa data API tidak tampil, tanpa fixture" vs brief "pakai fixture dan catat di `kebutuhan-backend.md`"

- **Konteks.** `CLAUDE.md` (UI v3 dan U6a): blok yang datanya belum dikirim API tidak tampil; komponen dibuat dengan story dan fixture di Storybook; kebutuhan dicatat sebagai `TODO(api)` di `docs/ui-v3-audit.md`; "angka dari API apa adanya". Keputusan pemilik 2026-11-26 (`ui-v3-audit.md` butir 2) sama. Brief 7.1: "Data yang belum ada di API memakai fixture". Bila fixture tampil di halaman produksi, kepala sekolah membaca angka karangan di dasbor sekolahnya: bertentangan dengan janji "Hadir, tercatat, sah" dan berisiko di pilot. Di sisi lain, brief menuntut "tidak ada area kosong lebih dari 120 px" dan "tidak ada kolom menggantung".
- **Pilihan.** (a) Fixture hanya di Storybook, katalog, tangkapan layar yang diberi label "data contoh", dan data uji; halaman produksi menyembunyikan blok tanpa data (aturan sekarang), tata letak merapat otomatis. (b) Fixture tampil di produksi dengan tanda "contoh" (lencana). (c) Backend lebih dulu, tidak ada fixture sama sekali.
- **Rekomendasi.** (a); `kebutuhan-backend.md` tetap dicatat seperti permintaan brief. Untuk memenuhi "tidak ada area kosong", tata letak grid harus tahan terhadap blok yang tidak ada (kriteria R4), dan blok yang paling berharga (R4 widget) diprioritaskan kontraknya.
- **Tertahan.** Kriteria R4-3 dan cara tangkapan layar R4 dibuat.

### B5. Tinggi kontrol 44 px vs kontrol ramping 36 px di laptop (V8); baris tabel 56-64 vs 36/44

- **Konteks.** Brief bagian 5: kontrol 44 px, baris tabel 56-64 px, minimal 8 baris di 1440x900. Repo: V8 menetapkan kontrol 36 px (input, Select, DateInput), tab 32 px, tombol satu langkah lebih tipis (40) mulai 1024 px (mouse); di bawah 1024 px tetap 44 px (`button-styles.ts:10`, `CLAUDE.md` Aksesibilitas). Baris tabel: bawaan 44 px, `dense` 36 px (`table.tsx:41-42`); UIX-02 P4 menandai 44 px **Final** setelah sebelumnya UIX-01 menetapkan 36 px (K1). Tujuan brief #3 "compact dan solid, padat tapi nyaman" dan target sentuh 44 px (WCAG 2.5.8 hanya mensyaratkan 24 px; 44 px adalah aturan Absah untuk HP).
- **Pilihan.** (a) Brief penuh: 44 px di semua lebar, baris 56-64 px. (b) Pertahankan V8 dan P4. (c) Campuran: sentuh (< 1024 px) 44 px; penunjuk (>= 1024 px) kontrol 36-40 px seperti V8; baris tabel 56 px **hanya** untuk baris kaya dua baris (avatar + nama + ID) dan 44 px untuk daftar satu baris.
- **Rekomendasi.** (c). Brief sendiri menyatakan aturan ini "titik awal"; baris dengan avatar dan dua baris teks memang butuh sekitar 56 px, sedangkan memaksa 56-64 px pada setiap tabel mengurangi baris yang terlihat tanpa menggulir (bertentangan dengan butir "minimal 8 baris"). Syarat bukti: qa mengukur jumlah baris terlihat di 1440x900 pada tiga tabel contoh.
- **Tertahan.** R2 (`DataTable`, `Button`, `Input`). R1 tidak, karena tinggi kontrol adalah kelas, bukan token.

### B6. "Satu tombol utama" dan stabilo

- **Konteks.** Brief bagian 2: "Satu sorotan kuning stabilo per layar, yaitu tombol utama". Bagian 3: `primary` hijau = "tombol utama, nav aktif, tautan, fokus"; `accent` kuning = "stabilo, satu per layar"; bagian 7.3 butir 5: "tombol **kuning** 'Lihat N siswa yang belum diisi'". Jadi tombol utama berwarna hijau atau kuning? `CLAUDE.md`: "Satu tombol utama (hijau papan) per layar. Stabilo (kuning) hanya untuk 'ada yang belum beres'." Selain itu: logo `BrandMark` punya titik kuning di setiap layar yang menampilkannya (`brand.tsx`); lencana hitungan memakai `stabilo-soft`; chip "0/7" kebiasaan memakai stabilo (`CLAUDE.md` /kebiasaan v3).
- **Pilihan.** (a) Hijau = tombol utama (aksi), kuning = satu penunjuk "langkah berikutnya yang belum selesai" per layar (mis. "Lihat N yang belum diisi"), logo tidak dihitung. (b) Tombol utama selalu kuning, hijau hanya navigasi dan tautan. (c) Tombol utama hijau; tidak ada stabilo kecuali lencana.
- **Rekomendasi.** (a): konsisten dengan aturan repo, butir 7.3.5 brief, dan kontras (`#2B2208` di atas stabilo, kontras tinggi); (b) mengubah warna semua tombol utama di 95 halaman dan menjadikan kuning seperti hijau saat ini, sehingga arti "ada yang belum beres" hilang. Putuskan juga apakah titik kuning logo dihitung.
- **Tertahan.** R2 (varian `Button`); R1 hanya penamaan token `accent` (tidak memblokir).

### B7. Hex status dan aturan merah

- **Konteks.** Brief: "Status T, I, S, A: ambil dari `tokens.json` yang ada ... jangan menciptakan hex status baru tanpa mencatatnya di `pertanyaan.md`", tetapi tabel token memberi `status.alpa` `#B53434`, sedangkan `tokens.json` memiliki `alpa` `#C42B2B` (terang) dan `#F28B8B` (gelap). Itu hex baru: dicatat di sini. Hitungan awal: `#B53434` di putih 5,99:1, di `#FDE8E8` 5,10:1 (lolos); di kartu gelap `#16201C` **2,79:1 (gagal)**, jadi `#B53434` tidak bisa dipakai di tema gelap tanpa varian terang. `#C42B2B` di `#FDE8E8` 4,80:1 (lolos tipis). Status lain di repo (hitungan awal, chip terang): telat `#A65800` di `#FFF1DB` 4,69:1; izin `#1F5FD6` di `#E7EFFE` 4,96:1; sakit `#7444D6` di `#F0EAFD` 5,05:1. Brief aturan 4: "Merah hanya untuk hapus dan galat", padahal chip Alpa (A) di data presensi berwarna merah.
- **Pilihan.** (a) Pertahankan empat warna status v6 (`#C42B2B` dst.), `#B53434` dibatalkan. (b) Pakai `#B53434` untuk terang dengan varian gelap baru. (c) Pakai `#B53434` hanya untuk aksi hapus dan galat, Alpa tetap `#C42B2B`.
- **Rekomendasi.** (a), dan tulis aturan 4 menjadi "merah untuk Alpa, hapus, dan galat". Alasan: tidak ada hex status baru; chip Alpa yang tidak merah menyalahi pembeda status yang sudah dipelajari guru. Perbedaan antarstatus tidak hanya hue karena tiap chip punya huruf dan kata (aturan 3 brief sudah terpenuhi di `chip.tsx`).
- **Tertahan.** R1 (nilai token status) dan skrip kontras.

---

## C. Temuan lain yang perlu jawaban

### C1. Lokasi komponen dan halaman katalog

- **Konteks.** Brief: "bangun di `components/ui/`" dan "halaman katalog `/dev/katalog`, hanya di lingkungan dev". Repo: komponen bersama hanya di `packages/ui/src/components` (`CLAUDE.md`: "hanya di `packages/ui`"); katalog sudah ada sebagai **Storybook 10** (`packages/ui/package.json` skrip `storybook`, `storybook:build`, `test:a11y`, `storybook-static`), dan aturan repo meminta satu story dan satu tes aksesibilitas per komponen baru. Rute `/dev/katalog` tidak ada.
- **Pilihan.** (a) Komponen tetap di `packages/ui`; Storybook = katalog. (b) Tambah juga `/dev/katalog` di `apps/web`.
- **Rekomendasi.** (a). (b) menambah kode dev di aplikasi yang dikirim ke pelanggan dan bundelnya; kriteria brief "katalog" terpenuhi oleh Storybook yang memuat dua tema dan keadaan.
- **Tertahan.** R2.

### C2. Beranda staf 7.1: `/dasbor` atau `/`

- **Konteks.** Isi 7.1 (kartu hero, cincin, tren 14 hari, rombel, sesi, MBG, izin) sudah hampir seluruhnya `/dasbor` ("Pantauan sekolah", `apps/web/app/(staf)/dasbor/page.tsx`, bento di `features/papan/v3.tsx`). Rute `/` adalah "Beranda": "Perlu tindakan" dan "Pintasan" (`apps/web/app/(staf)/page.tsx`, `beranda/*`); keputusan U6a Q3 menetapkan papan Main = `/dasbor`. Sapaan "3 siswa perlu dicek" tidak ada di keduanya; definisi "perlu dicek" belum ada (kandidat: `atRisk.students`, sesi belum diisi, izin menunggu).
- **Pilihan.** (a) 7.1 = `/dasbor` (sapaan menjadi kepala `/dasbor`), `/` tidak diubah isinya. (b) Gabungkan `/` dan `/dasbor` (mengubah menu, peran, e2e). (c) 7.1 = `/`.
- **Rekomendasi.** (a); (b) mengubah alur dan tidak diminta brief.
- **Tertahan.** Spesifikasi R4 (7.1).

### C3. Nilai `SourceChip`

- **Konteks.** Sumber status di API: `teacher`, `gate`, `leave`, `uks`, `pkl_confirm`, `manual` (`absah-api/packages/contracts/src/attendance/enums.ts:19`; prioritas manual > leave > uks > pkl_confirm > teacher > gate). Brief: Gerbang, WhatsApp, Surat tugas, Manual. "WhatsApp" dan "Surat tugas" tidak ada di skema; brief melarang perubahan skema.
- **Pilihan.** (a) Enam nilai nyata: Guru, Gerbang, Izin, UKS, PKL, Manual. (b) Tambah sumber baru (butuh sa dan migrasi).
- **Rekomendasi.** (a); izin lewat tautan WhatsApp sudah tercermin sebagai "Izin".
- **Tertahan.** Props `SourceChip` (R2), bukan R1.

### C4. Data per siswa untuk tabel 7.2 (jam masuk, lama di sekolah, NISN, foto)

- **Konteks.** `SessionStudent` (`contracts/src/attendance/sessions.ts:~37`) hanya memuat `enrollmentId`, `studentId`, `name`, `className`, `status`, `source`, `fixed`: **tanpa NISN, tanpa jam masuk, tanpa jam pulang, tanpa foto**. `docs/ui-v3-audit.md` TODO(api) 7 dan 3 mencatat hal yang sama. "Lama di sekolah" butuh jam pulang; tidak ada sumbernya untuk sekolah umum (pulang di kios hanya untuk penjemputan, `gate.pickup`). Foto siswa tidak ada di kontrak (hanya foto penjemput).
- **Pilihan.** (a) Tabel 7.2 hanya dengan data yang ada (nama, rombel, status, sumber); kolom jam masuk muncul bila sumber gerbang tersedia lewat kontrak baru; "lama di sekolah" ditunda. (b) sa menulis kontrak lengkap (`kebutuhan-backend.md`) sebelum R4-7.2. (c) Hapus kolom-kolom itu dari 7.2.
- **Rekomendasi.** (a) untuk R4, (b) berjalan paralel; Avatar tetap inisial.
- **Tertahan.** R4 (7.2).

### C5. "Ajukan izin" dan "Hubungi wali kelas" di portal orang tua (7.4)

- **Konteks.** `/portal` tidak punya tombol "Ajukan izin"; izin orang tua saat ini lewat tautan WhatsApp `/t`. API mengizinkan orang tua login membuat izin (`leave-requests.ts:83`, `byParent`). Target pilot "≥80% izin lewat tautan" dan standar bahwa alur tautan adalah jalur utama: menambah jalur kedua mengubah cara metrik itu dihitung (definisi: belum diketahui; Surya/bizdev). "Hubungi wali kelas": tujuan tautan belum jelas; nomor wali kelas tidak diperlihatkan ke orang tua (API menyamarkan nomor; belum diverifikasi apakah ada nomor wali kelas yang boleh dilihat), dan buku penghubung (`/portal/penghubung`) hanya ada bila `portal.liaison` aktif.
- **Pilihan.** (a) Halaman baru "Ajukan izin" di portal (frontend saja, memakai API yang ada), tombol utama di 7.4. (b) Tombol utama membuka `/t`-gaya alur yang sama tanpa halaman baru (belum diketahui apakah mungkin tanpa token tautan). (c) 7.4 tanpa tombol utama sampai target tautan terukur di pilot.
- **Rekomendasi.** (c) untuk pilot (target ≥80% izin lewat tautan perlu terukur dulu, dan menambah jalur menurunkan angka itu), (a) setelah pilot; "Hubungi wali kelas" mengarah ke buku penghubung bila aktif, selain itu tidak ditampilkan.
- **Tertahan.** Spesifikasi R4 (7.4).

### C6. Topbar desktop dan ikon notifikasi

- **Konteks.** Brief bagian 4: `AppShell` = rel ikon + topbar (cari, notifikasi, akun, pemilih sekolah). UIX-02 L2 (keputusan pm "bisa dibatalkan pemilik", bagian C) **menghapus** strip atas di laptop: Cari di menu samping, akun dan pemilih sekolah di menu. Notifikasi staf: tidak ada kotak masuk atau endpoint; hanya `/notifikasi` (status WhatsApp, admin/operator) dan Web Push (`/pengaturan`). UIX-02 bagian A sengaja tidak mengambil lonceng karena "tidak ada datanya".
- **Pilihan.** (a) Tidak ada topbar desktop dan tidak ada lonceng (UIX-02). (b) Topbar dengan Cari, akun, sekolah tanpa lonceng. (c) Topbar dengan lonceng (butuh endpoint baru).
- **Rekomendasi.** (a) atau (b); (c) tidak layak dibangun tanpa kebutuhan pilot.
- **Tertahan.** R3.

### C7. Penomoran `tokens.json`

- **Konteks.** Brief: "`tokens.json` v3 yang ditulis di fase R1". Berkas di repo sudah versi **7** (working tree; riwayat 4-7), dan "v3" sudah dipakai untuk "UI v3" (V0-V13, `ui-v3-audit.md`).
- **Rekomendasi.** Versi berikutnya = 8 dengan catatan riwayat "rombak R1"; sa menamainya di ADR. Tidak memblokir.

### C8. Dasar kode: working tree kotor dan 27 PR terbuka

- **Konteks.** Cabang `ui/uix-02`, HEAD `a3ab8bc`; `git diff --stat HEAD`: 36 berkas berubah dan berkas baru belum dilacak (UIX-02 gelombang 1 + putaran 2). Berkas yang akan diubah R1 **sudah termodifikasi di working tree**: `design/ds/absah/tokens.json` (versi 7), `packages/ui/src/tokens.css`, `tokens.ts`, `base.css`, `side-nav.tsx`, `frames.tsx`. `gh pr list` (17 Des): 27 PR terbuka #83-#109; `origin/main` = `b3b0487`. `UIX-02-verifikasi.md`: "Penilaian pemilik: Belum"; BUG-SESI-01 (E4/E5/E7, penghalang pilot): worktree terpisah `/Users/user/projects/absah/absah-app-bug-sesi` (cabang `fix/bug-sesi-01`, dasar `a3ab8bc`) juga **belum di-commit** (3 berkas produk berubah: `status-pill.tsx`, `attendance-flow.tsx`, `attendance-row.tsx`; tes baru `sesi-lebar.spec.ts` dan satu berkas sementara `zz-tmp-hp.spec.ts`); qa 12 Des menilainya "siap dengan syarat" (`docs/fitur/BUG-SESI-01-verifikasi.md`). Perbaikan ini menyentuh berkas yang sama dengan R4 7.3 (`attendance-flow.tsx`).
- **Pilihan.** (a) Surya memutuskan nasib UIX-02 (commit sebagai PR, atau dibuang) dan penggabungan #83-#109 lebih dulu; R1 mulai dari main baru. (b) R1 dibangun di atas `ui/uix-02` yang kotor. (c) Rombak ditunda sampai stack digabung.
- **Rekomendasi.** (a) atau (c); (b) menumpuk perubahan token besar di atas pekerjaan yang belum di-commit dan belum dinilai pemilik, dan melanggar prioritas "amankan, simpan pekerjaan, bawa ke pilot". Tidak ada agent yang boleh commit, push, atau menggabung; ini keputusan manusia.
- **Tertahan.** R1 dan seluruh fase sesudahnya.

### C9. Boleh berjalan sebelum pilot?

- **Konteks.** Rombak tidak menyentuh P0 pilot secara langsung (UIX-02 bagian 2 memberi penilaian yang sama untuk dirinya). Yang menyentuh metrik pilot: layar isi sesi HP (target median ≤30 detik, kepuasan guru ≥4 dari 5) pada R4 7.3. Tanggal mulai pilot: belum diketahui (Surya). Penghalang pilot yang diketahui: BUG-SESI-01 dan P6 anggaran skrip.
- **Pilihan.** (a) Hanya R0-R1 sampai pilot jalan. (b) R1-R3 paralel dengan persiapan pilot (tidak menyentuh API), R4 7.3 setelah pilot punya data. (c) Semua fase sekarang.
- **Rekomendasi.** (b), dengan syarat C8 selesai. `rencana.md` mengikuti (b).
- **Tertahan.** Gerbang G0 di `rencana.md`.

### C10. Layar di luar brief

- **Konteks.** Brief tidak menyebut DUDI (5 rute), lapor TPPK (2, publik), alumni (1), kios (1 halaman), dan portal selain 7.4 (11 rute). Semuanya memakai token dan komponen bersama, jadi perubahan token R1 mengenai mereka tanpa disengaja.
- **Pilihan.** (a) Termasuk di R6 sebagai "ikut sistem". (b) Dikecualikan, tetapi dipastikan tidak rusak oleh R1 (uji kontras dan tangkapan). (c) Kios dikecualikan, sisanya (a).
- **Rekomendasi.** (c): kios memakai ekspor statis dan layar ruang gerbang yang punya kebutuhan sendiri (umpan balik hijau/kuning/merah); lapor TPPK tidak boleh berubah perilakunya.
- **Tertahan.** R6.

### C11. Lingkup dan aturan modal ("ganti semua modal lama")

- **Konteks.** Inventaris: 29 `<Dialog>` (17 `alert`), 2 `DecisionDialog`, 1 `ExitDialog`, 4 `Drawer`, 4 `Sheet`, 3 `window.confirm` (`r0-inventaris.md` bagian 3). Hal yang belum ada: ikon bulat, varian, "Belum disimpan", "Sukses", "Gagal". Hal yang bertentangan atau berisiko: (1) "Hapus wajib mengetik nama": hampir semua aksi destruktif di repo **tidak menghapus** (menonaktifkan, membatalkan, menutup; `CLAUDE.md` "aksi yang tampak seperti hapus tidak menghapus"); ketik nama menambah ketukan pada aksi admin yang sering. Yang benar-benar menghapus: "Hapus ruang" (ujian) dan webhook (`integrasi/webhooks.tsx:149`); "Putuskan kios" mencabut. (2) Klik latar tidak menutup (Hapus, Edit): sekarang Radix menutup lewat klik latar dan Esc; menonaktifkan klik latar adalah perubahan perilaku yang aman bila Esc dan tombol Batal tetap ada. (3) `Drawer` (4) dan `Sheet` (4) tidak termasuk 8 varian brief.
- **Pilihan.** (a) Semua 35 titik panggil dialog dimigrasikan; `Drawer` dan `Sheet` tetap. (b) Termasuk `Drawer`. (c) Ketik nama hanya untuk aksi yang benar-benar menghapus atau mencabut (3 tempat), selainnya Konfirmasi biasa dengan nama tombol bertindak.
- **Rekomendasi.** (a) + (c).
- **Tertahan.** R2-5 (komponen) dan R5 (migrasi).

### C12. Kolom isian HP minimal 16 px; gerak 120-240 ms (usulan ADR)

- **Konteks.** Kolom isian di HP sekarang 15 px (`components/field.tsx:77` `text-body`; kontrol polos `base.css:41`); brief minta 16 px. Token gerak: 120, 200, 320, 600 ms (`tokens.json` `motion`; `CLAUDE.md` UA1); brief membatasi 120-240 ms. Keduanya keputusan sa, bukan Surya.
- **Rekomendasi.** Kolom isian 16 px di bawah 1024 px (menghindari zoom otomatis iOS; mempengaruhi tinggi layar HP, ukur ulang `sesi-lebar`); gerak: pertahankan 320 dan 600 ms hanya untuk dua gerak berhias di papan Motion-UI (masuk, rayakan), selebihnya ≤240 ms. Masuk ADR R1; tidak memblokir.

### C13. Regresi visual di R6

- **Konteks.** Brief R6 menyebut "regresi visual". `CLAUDE.md` U9b: regresi visual dengan screenshot **tidak dipakai** karena huruf dan anti-alias berbeda antara macOS dan Linux CI.
- **Pilihan.** (a) Tetap: axe, ukuran terukur, dan tangkapan layar sebagai bukti PR (sekarang). (b) Regresi visual hanya di satu lingkungan terkunci (mis. wadah Linux yang sama untuk baseline dan CI). 
- **Rekomendasi.** (a); tulis "regresi visual" di brief sebagai tangkapan sebelum/sesudah yang ditinjau manusia. Memblokir hanya R6.

### C14. Penanda tanggal berpanah di Beranda (7.1) dan `PageHeader`

- **Konteks.** `DateSwitcher` ada tetapi tidak dipakai (`r0-inventaris.md` 1.1). `GET /dashboard/principal` tidak punya parameter tanggal (`absah-api/apps/server/src/modules/report/http/dashboard.ts`): selalu hari ini. Panah tanggal di dasbor berarti semua bagian (sesi, gerbang, izin, MBG) harus bisa dibaca untuk tanggal lain; sebagian tidak (`GET /attendance/today`, `GET /gate/board` adalah "hari ini").
- **Pilihan.** (a) R4: tanggal sebagai teks seperti sekarang; panah ditunda sampai kontrak `?date=` (sa). (b) Panah hanya untuk bagian yang bisa (tren, rekap), bagian lain berlabel "hari ini". (c) Kontrak `?date=` untuk semua, sebelum R4.
- **Rekomendasi.** (a). Tidak ada kebutuhan pilot yang tercatat atas riwayat per tanggal di dasbor.
- **Tertahan.** Kriteria R4-3 dan kontrak sa.

---

## Keputusan Surya (dicatat koordinator, 2026-12-17)

Jawaban atas pertanyaan yang memblokir R1, diberikan dalam percakapan. Semuanya mengikuti rekomendasi pm.

| Butir | Keputusan | Akibat |
|---|---|---|
| B3 Palet | Emerald v7 (`#0A7655`) dipertahankan untuk aksi dan navigasi, ditambah sisa brief (latar putih kehijauan, kartu, chip, tipografi, kepadatan). `#1E5B4B` dari brief tidak dipakai. | UIX-02 P3 tidak dibatalkan. sa menurunkan nilai token v8 dari v7 + brief. Tidak ada hex papan baru. |
| B2 Font | Inter. Plus Jakarta Sans hanya untuk logo dan materi pemasaran. | qa mengukur ulang teks tumpang tindih di 320-1880 px sebelum R1 dinyatakan selesai. |
| B7 Status Alpa | Warna status v7 tetap (Alpa `#C42B2B` terang / `#F28B8B` gelap). `#B53434` dibatalkan. | Aturan warna 4 brief ditulis ulang: merah untuk Alpa, hapus, dan galat. Tidak ada hex status baru. |
| C8 Dasar kode | Surya mengamankan dulu: commit/PR UIX-02 (atau membuangnya) dan memutuskan nasib PR #83-#109. | R1 BELUM dimulai. Mulai setelah Surya menyatakan dasar kode siap. Agent tidak boleh commit, push, atau menggabung. |

Masih terbuka (tidak memblokir R1): B1 (UIX-02 datar vs kartu bento, memblokir R2), B6 (tombol utama hijau atau kuning), B5 (kontrol 44 vs 36 px; baris 56-64 vs 44 px), A4 (rel ikon + pin), A2/A3/A5/A6 dan C1-C14 yang belum dijawab.

---

## D. Dari desain token v8 (sa, 2026-12-18)

Sumber: ADR `../../../docs/adr/0002-token-v8-tema-dan-tipografi.md` dan `token-v8-usulan.md`. Tidak ada yang memblokir R1: bila tidak dijawab, rekomendasi dipakai dan Surya menilai dari tangkapan sebelum/sesudah.

### D1. Latar putih kehijauan juga untuk portal dan halaman masuk

- **Konteks.** Nilai `bg.app` brief `#F4F8F6` dipasang ke `latar-app` dan `sidebar` (area staf). Token `kapur` (`#F5F7F6`, latar portal orang tua, siswa, halaman masuk, dan celah cincin fokus) hampir sama dan tidak disebut brief. Kontras semua pasangan tetap lolos (`token-v8-usulan.md` bagian 4.3).
- **Pilihan.** (a) `kapur` ikut `#F4F8F6`: satu latar di seluruh aplikasi. (b) `kapur` tetap `#F5F7F6`: portal dan masuk tidak berubah.
- **Rekomendasi.** (a); selisihnya kecil dan satu latar lebih mudah dijaga.

### D2. Bobot judul: `h2` dan judul kartu 600 atau 700

- **Konteks.** Brief: "Judul bobot 700, bukan 800". Token sekarang: `display`, `h1`, dan angka 700; `h2` (20 px) dan `judul-kartu` (16 px) 600. Tidak ada 800.
- **Pilihan.** (a) `h1` dan angka 700, `h2`/judul kartu 600 (sekarang). (b) Semua judul 700.
- **Rekomendasi.** (a): di Inter, 700 pada 16 px di setiap kartu membuat layar padat terasa berat dan bersaing dengan angka besar; kalimat brief dibaca sebagai "jangan lebih dari 700".

### D3. Teks 11-12 px di bawah rentang brief

- **Konteks.** Brief: teks isi desktop 13-15 px, HP 14-16 px. Token `mini` 12 px (chip, lencana, keterangan kecil) dan `sumbu` 11 px (label sumbu grafik) berada di bawahnya.
- **Pilihan.** (a) Tetap, dengan aturan: hanya untuk chip, lencana, dan sumbu grafik, tidak untuk kalimat. (b) Naikkan ke 13 px (chip dan sumbu lebih lebar; grafik kecil kehilangan label).
- **Rekomendasi.** (a); qa memeriksa di uji 130% bahwa tidak ada kalimat yang memakai keduanya.

### D4. Kios ikut huruf Inter

- **Konteks.** C10 merekomendasikan kios dikecualikan dari rombak. Kios memakai `tokens.css` yang sama, dan `--font-sans` v8 menunjuk ke Inter. Bila kios tidak memuat Inter, ia jatuh ke Inter perangkat atau `system-ui` (bukan serif; nilai cadangan dijamin ADR 0002).
- **Pilihan.** (a) Kios memuat berkas Inter yang sama (satu baris di `apps/kiosk/app/fonts.ts`, tanpa perubahan tata letak). (b) Kios tetap Plus Jakarta Sans lewat variabel sendiri.
- **Rekomendasi.** (a): satu huruf untuk semua layar, dan (b) butuh jalur khusus kios di build token.

### D5. Tulisan merek "Absah" tetap Plus Jakarta Sans

- **Konteks.** B2: Plus Jakarta hanya untuk logo. Tulisan "Absah" di samping tanda (`features/auth/brand.tsx`) tampil di menu dan halaman masuk, jadi berkas Plus Jakarta (27 kB) tetap diunduh sekali per perangkat selain Inter. Logo resmi belum ada (A6).
- **Pilihan.** (a) Tetap Plus Jakarta dengan `preload: false` sampai logo SVG resmi datang, lalu berkasnya dilepas. (b) Tulisan merek memakai Inter sekarang.
- **Rekomendasi.** (a); biayanya satu unduhan kecil yang di-cache, dan bentuk merek tidak berubah dua kali.
