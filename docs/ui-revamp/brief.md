# Absah — Brief Rombak UI/UX Layout (untuk tim agent)

Simpan file ini di `docs/ui-revamp/brief.md` pada repo `absah-app`, lalu jalankan:

    /tim rombak UI/UX layout Absah sesuai docs/ui-revamp/brief.md, mulai dari fase R0

Brief ini adalah sumber kebenaran. Kalau ada yang bertentangan dengan dokumen lama (token v2, board v2), brief ini menang. Kalau ada yang tidak jelas, tulis sebagai pertanyaan di `docs/ui-revamp/pertanyaan.md`, jangan menebak.

---

## 1. Tujuan

Merombak tampilan dan layout Absah agar sesuai ekspektasi pemilik produk (Surya):

1. **Informatif dan penuh.** Tiap layar utama terisi merata: ringkasan angka dengan konteks, grafik kecil, tabel yang kaya, daftar "perlu dicek". Tidak ada kolom menggantung atau area kosong besar. Pengguna tidak boleh bosan membaca informasinya.
2. **Soft dan segar.** Bukan abu-abu tua yang terasa lama. Latar putih kehijauan, kartu besar bersudut halus, bayangan lembut, hijau yang hidup.
3. **Compact dan solid.** Padat tapi tetap nyaman, dengan aturan ukuran yang bisa diukur (bagian 5).
4. **Mobile yang clean.** Satu tujuan per layar, sedikit kartu, tombol berbentuk pil, tombol utama selalu jelas.
5. **Mudah dipakai orang awam.** Terutama guru senior. Kalau pengguna harus bertanya ke orang lain untuk memakai sebuah layar, itu dihitung bug.

Yang **tidak** diminta: mengubah alur bisnis, skema data, atau menambah fitur baru. Layout dari desain "segar" (rel ikon, kartu bento) sudah disetujui, jadi tidak diganti. Yang diganti adalah warna, kepadatan informasi, komponen, dan kebersihan mobile.

## 2. Referensi dan cara memakainya

Tiga gambar referensi dari Surya ada di `docs/ui-revamp/ref/` (tiimi-attendance-1.png, tiimi-attendance-2.png, synergy-meeting-reports.png). Tiru **pola tata letak**, bukan tampilannya, dan jangan menyalin aset atau merek mereka.

| Pola | Diambil dari | Untuk Absah |
|---|---|---|
| Kartu ringkasan dikelompokkan, tiap angka punya delta "vs kemarin" | Tiimi | Kartu H/T/I/S/A dengan selisih dari kemarin |
| Baris tabel kaya: avatar + nama + ID, chip berwarna, mini timeline masuk–pulang | Tiimi | Baris presensi: avatar, NISN, jam masuk, lama di sekolah, chip status, chip sumber |
| Bilah filter: pencarian, rentang tanggal, filter lanjutan, toggle tampilan | Tiimi | Semua tabel data |
| Angka besar + chip persen + satu kalimat konteks | Synergy | Kartu KPI Beranda |
| Kartu putih besar, sudut halus, bayangan tipis, tabel bergaris tipis | Synergy | Semua kartu dan tabel |
| Kalender/timeline di dalam kartu | Synergy | Jadwal hari ini dan kalender akademik |

Sengaja **tidak** diambil: bilah atas gelap penuh, rel integrasi di kanan (Absah belum punya integrasi yang perlu ditampilkan), warna biru sebagai aksen utama.

Keputusan layout yang sudah ditetapkan:
- **Rel ikon ramping di kiri** (sudah disetujui). Tiap ikon wajib punya tooltip berisi label, dan rel bisa diperlebar jadi menu berlabel lewat tombol sematkan (pin). Alasannya: staf sekolah lebih mudah dengan menu bertulisan, jadi pengguna baru melihat label, pengguna lanjut memakai rel ramping. Simpan pilihannya per akun.
- Kartu bento bersudut membulat.
- **Satu sorotan kuning stabilo per layar**, yaitu tombol utama.

## 3. Token (sumber: `tokens.json` v3 yang ditulis di fase R1)

Nilai di bawah adalah titik awal. Semua pasangan teks dan latar harus lolos WCAG 4,5:1 (teks besar 3:1, batas kolom isian dan ikon fungsional 3:1). Hitung kontrasnya dengan skrip, jangan ditebak.

| Token | Terang | Gelap | Catatan |
|---|---|---|---|
| `bg.app` | `#F4F8F6` (usulan) | `#0F1613` (usulan) | Putih kehijauan. Bukan krem abu-abu |
| `bg.card` | `#FFFFFF` | `#16201C` (usulan) | Kartu |
| `bg.soft` | `#E3EFEA` | `#1D3A31` | Item aktif, chip netral |
| `primary` | `#1E5B4B` | `#5FB89A` | Tombol utama, nav aktif, tautan, fokus |
| `primary.deep` | `#143F34` | `#7CCBAF` | Hover, pressed, kartu hero |
| `accent` | `#F2C14E` | sama | Stabilo. Satu per layar. Teks di atasnya wajib tinta |
| `ink` | `#1B2421` | `#E8F0EC` (usulan) | Teks utama |
| `ink.muted` | turunkan dari ink, cek 4,5:1 | idem | Teks sekunder |
| `border.input` | `#848C84` | cek 3:1 | Batas kolom isian |
| `chart.inactive` | `#5F9F89` | cek 3:1 | Batang non-aktif |
| `status.alpa` | `#B53434` | cek | Cek kontras di kedua tema |
| `status.hadir` | hijau lembut + label | idem | Lihat catatan di bawah |

Status T, I, S, A: ambil nilai dari `tokens.json` yang ada, lalu verifikasi kontras dan perbedaan terang-gelap antar status (jangan hanya beda hue). Jangan menciptakan hex status baru tanpa mencatatnya di `pertanyaan.md`.

Aturan warna:
1. Hijau brand hanya untuk aksi dan navigasi. Hijau penuh sebagai latar status hanya pada chip "Hadir" di data presensi.
2. Notifikasi sukses dan "Tersimpan" **tidak** berlatar hijau: ikon centang + teks tinta di kartu netral.
3. Warna tidak pernah menjadi satu-satunya pembeda: chip status selalu punya label huruf dan ikon.
4. Merah hanya untuk hapus dan galat. Kuning stabilo tidak dipakai di modal.
5. Kontras diperiksa di terang **dan** gelap. Papan `#1E5B4B` hanya 2,24:1 di latar gelap, jadi mode gelap memakai varian terang.

Catatan yang perlu dikonfirmasi: pada desain "segar" status Hadir diubah dari abu-abu netral ke hijau lembut, menyimpang dari token v2. Brief ini memakai hijau lembut (sesuai keinginan Surya agar tidak terasa abu-abu). Konfirmasi di `pertanyaan.md`.

**Tipografi:** Inter (font CMS yang umum), cadangan `system-ui`, Segoe UI, Roboto. Angka memakai `font-variant-numeric: tabular-nums`. Judul bobot 700, bukan 800. Plus Jakarta Sans hanya untuk logo dan materi pemasaran. Teks isi desktop 13–15 px, mobile 14–16 px, kolom isian mobile minimal 16 px.

## 4. Komponen yang harus ada (satu sumber, dipakai ulang)

Bangun di `components/ui/` dengan varian lewat props, tanpa style satu-kali di halaman.

| Komponen | Ringkasan wajib |
|---|---|
| `Card` | Sudut 20 px, bayangan lembut, tanpa garis tepi. Varian `hero` berlatar `primary.deep` |
| `StatTile` | Angka besar, chip delta (naik/turun + persen), satu kalimat konteks, opsi sparkline |
| `StatusChip` | H/T/I/S/A + label + ikon, 2 ukuran, kontras lolos di dua tema |
| `SourceChip` | Gerbang, WhatsApp, Surat tugas, Manual |
| `Avatar` | Foto atau inisial, 3 ukuran. Jangan pernah memuat foto siswa asli di contoh atau fixture |
| `DataTable` | Baris 56–64 px, kepala tabel lengket, avatar+ID di kolom pertama, pilihan kolom, urut, kosong/memuat/galat |
| `FilterBar` | Cari, rentang tanggal, filter lanjutan, toggle tabel/kartu |
| `Ring`, `Sparkline`, `BarChart`, `Timeline` | SVG ringan tanpa pustaka berat. Tiap grafik punya tabel/teks alternatif |
| `Dialog` + `BottomSheet` | Delapan varian di bagian 6 |
| `Toast` | Netral, ada Urungkan untuk aksi yang bisa dibatalkan |
| `EmptyState`, `Skeleton`, `ErrorState`, `OfflineBanner` | Empat keadaan layar wajib untuk tiap halaman |
| `PageHeader` | Judul, penanda tanggal dengan panah, aksi utama kanan |
| `AppShell` | Rel ikon + topbar (cari, notifikasi, akun, pemilih sekolah) di desktop. Bottom nav maksimal 4 tab di mobile |

## 5. Aturan terukur (supaya "padat" dan "rapi" bisa diperiksa)

Titik awal; ubah hanya lewat `pertanyaan.md`.

- Skala jarak 4/8 px. Jarak antar kartu 16 px (mobile) dan 20–24 px (desktop). Padding kartu 20–24 px.
- Kontrol (tombol, kolom isian, tab) tinggi 44 px. Target sentuh mobile minimal 44×44 px.
- Baris tabel 56–64 px. Satu layar desktop 1440×900 menampilkan minimal 8 baris tabel tanpa menggulir.
- Tidak ada area kosong lebih dari 120 px tinggi di dalam kartu atau lebar kolom yang tidak terisi di desktop.
- Satu tombol utama per layar. Aksi sekunder berupa tombol teks atau garis.
- Teks tidak boleh terpotong tanpa `title`/tooltip. Teks panjang dipotong dengan elipsis dan bisa dibuka.
- Setiap angka punya konteks (delta, pembanding, atau satuan). Angka tanpa konteks dianggap cacat.
- Anggaran performa layar presensi guru di mobile: 150 KB JS awal (angka awal, boleh disesuaikan lewat ADR).
- Gerak: hanya `transform` dan `opacity`, 120–240 ms, mengikuti `prefers-reduced-motion`. Tidak ada gerak yang tidak punya alasan.
- Aksesibilitas: `button`/`a`/`input`+`label` sungguhan, fokus keyboard berupa cincin hijau papan 2 px dengan celah (bukan garis stabilo), `aria-label` untuk ikon, urutan tab logis, Esc menutup dialog.

## 6. Modal dan lembar bawah (template baru)

Satu komponen `Dialog` (desktop) dan `BottomSheet` (mobile) dengan varian. Bentuk sama: ikon bulat, judul, penjelasan singkat, tombol.

| Varian | Isi | Aturan khusus |
|---|---|---|
| Konfirmasi | Ringkasan sebelum aksi, mis. kirim presensi dengan ringkasan H/T/I/A | Tombol menyebut aksi: "Kirim presensi" |
| Tanya | Alasan ubah status: chip alasan cepat + catatan | Fokus awal di kolom catatan |
| Hapus | Warna merah, peringatan, **wajib mengetik nama** (mis. nama kelas) | Tombol hapus nonaktif sampai cocok, dengan alasan tertulis. Klik latar tidak menutup |
| Sukses | Daftar apa yang sudah terjadi + tombol kembali | Teks di tengah, ikon centang netral |
| Edit | Formulir dengan label di atas kolom dan teks bantuan | Klik latar tidak menutup |
| Belum disimpan | Tiga pilihan bertumpuk: Simpan, Lanjut mengisi, Buang | Muncul saat menutup form yang berubah |
| Gagal | Penyebab dan apa yang tetap aman | Ada tombol Coba lagi |
| Keputusan dua arah | Setujui atau tolak izin dengan lampiran surat | Tolak wajib alasan |

Aturan: nama tombol selalu menyebut aksinya (bukan "Ya"/"OK"); fokus awal di tombol yang aman; jebakan fokus dan Esc berfungsi; di mobile tombol utama selebar layar di atas, sekunder di bawahnya. Ganti **semua** modal lama dengan komponen ini.

## 7. Spesifikasi layar utama

### 7.1 Beranda staf (desktop)
Susunan bento, kiri ke kanan, atas ke bawah:
1. Sapaan yang langsung menyebut hal penting ("3 siswa perlu dicek") dan pemilih tanggal.
2. Kartu hero kehadiran (`primary.deep`): cincin persentase, H/T/I/S/A dengan delta vs kemarin, sparkline 14 hari.
3. Kartu "Masuk sekolah": histogram jam datang. Kartu "Tidak hadir": rombel dengan absen terbanyak.
4. Tren 14 hari dengan garis target. Progres per tingkat.
5. Tabel sesi hari ini (kolom sejajar, status terisi/belum, tombol "Isi sekarang").
6. Kartu MBG (jumlah porsi, prakiraan H-3), daftar "Perlu dicek" dengan tombol aksi langsung, izin menunggu persetujuan (chip lampiran), lini masa aktivitas.
Semua kartu punya keadaan kosong, memuat, dan galat. Data yang belum ada di API memakai fixture dan dicatat di `docs/ui-revamp/kebutuhan-backend.md` (lihat bagian 9).

### 7.2 Sesi presensi / rekap (desktop)
Empat kartu ringkasan, `FilterBar`, tabel dengan avatar + NISN, jam masuk (telat berwarna kuning tua), lama di sekolah, `StatusChip`, `SourceChip`, catatan. Pola "semua hadir kecuali…": hanya pengecualian yang tampil, yang hadir dilipat. Kolom topik satu baris untuk jurnal mengajar. Ringkasan "Setelah dikirim".

### 7.3 HP guru: Hari ini dan Sesi presensi
Prinsip clean: **satu tujuan per layar**, kartu tanpa garis tepi, jarak lega, tombol pil, tab bawah maksimal 4.
- Hari ini: hanya kartu "Sesi berikutnya" dan daftar sesi hari ini. Buang pengumuman dan kartu tambahan.
- Sesi presensi (hasil riset UI sebelumnya, tetap berlaku):
  1. Semua siswa mulai dari "Belum diisi", tanpa isian diam-diam.
  2. Kartu bantuan dua langkah muncul sekali, dibuka lagi lewat tombol Bantuan.
  3. Tombol "Semua hadir" dengan Urungkan.
  4. Ketuk nama untuk memilih status. Pilihan berupa tombol bulat besar H/T/I/S/A selebar layar, dengan kata penuh dan penjelasan singkat, bukan satu huruf yang berputar.
  5. Jika masih ada yang belum diisi, tombol kuning "Lihat N siswa yang belum diisi" menuntun ke sana.
  6. Ringkasan sebelum kirim hanya menampilkan siswa yang tidak hadir. Tombol kirim menempel di bawah dan tidak pernah abu-abu mati tanpa alasan tertulis.
  7. Presensi bisa diubah sampai 23.59 hari itu (usulan, belum disepakati).
- Keadaan tanpa sinyal tetap bekerja dan memberi tanda jelas.

### 7.4 HP orang tua
Status anak hari ini, 7 hari terakhir, satu tombol utama "Ajukan izin", "Hubungi wali kelas" berupa tautan teks, buku penghubung. Pindah anak lewat pemilih di atas.

### 7.5 Layar lain
Terapkan sistem yang sama setelah layar di atas disetujui: Data sekolah (Siswa, Rombel, Mapel, Jadwal, Guru), login dan akun, serta sisa halaman v3. Halaman Tahun ajaran belum didesain: rancang mengikuti pola yang sama dan tandai sebagai usulan.

## 8. Fase kerja

Kerjakan berurutan. Tiap fase berakhir dengan bukti (tangkapan layar dua tema, hasil lint/tes, ringkasan perubahan). Tidak ada agent yang commit, push, atau menggabung PR; siapkan diff dan biarkan Surya yang memutuskan.

| Fase | Isi | Pemilik utama |
|---|---|---|
| R0 Audit | Inventaris layar dan komponen saat ini, tangkapan layar semua halaman utama di desktop dan 390 px, daftar selisih terhadap brief (padat, warna, area kosong, modal) | pm + qa |
| R1 Token dan tema | `tokens.json` v3, variabel CSS terang/gelap, Inter, uji kontras otomatis | frontend + sa |
| R2 Komponen | Seluruh bagian 4 dan 6, dengan halaman katalog komponen (`/dev/katalog`, hanya di lingkungan dev) | frontend |
| R3 Shell | `AppShell`, rel ikon dengan tooltip dan pin, topbar, bottom nav mobile, `PageHeader` | frontend |
| R4 Layar utama | 7.1 sampai 7.4, termasuk empat keadaan layar | frontend + backend |
| R5 Data sekolah dan modal | Lima halaman CRUD memakai `DataTable`; ganti semua modal lama | frontend |
| R6 Sapuan akhir | Sisa halaman, tema gelap, tablet, regresi visual, audit aksesibilitas | frontend + qa |

Peran lain:
- **pm**: tulis spesifikasi per layar di `docs/fitur/` memakai `standar-fitur.md` (hitungan ketukan, keadaan layar, kasus tepi, kriteria Given-When-Then). Pecah tugas, jaga urutan fase, nilai tiap fase terhadap bagian 1 dan 5. Tidak menulis kode.
- **sa**: putuskan struktur token dan tema (ADR di `docs/adr/`), kontrak data untuk widget baru, dan pastikan tidak ada perubahan skema tanpa persetujuan. Hanya menulis di `docs/`.
- **frontend**: bekerja di `absah-app`. Pakai komponen bersama, bukan gaya satu-kali. Selesaikan semua keadaan layar, bukan hanya jalur sukses. Pastikan tidak ada teks terpotong dan fokus keyboard terlihat.
- **backend**: bekerja di `absah-api`. Implementasikan data untuk widget (tren 14 hari, histogram jam datang, aktivitas terbaru, rombel dengan absen terbanyak) **hanya setelah** kontraknya ditulis sa dan disetujui. Aturan bisnis tetap di server, isolasi sekolah tetap lewat RLS, jangan sentuh database Neon bersama.
- **qa**: jalankan lint, unit, e2e, aksesibilitas, dan uji kontras. Uji alur sebagai peran asli (guru senior, orang tua) dengan mencatat ketukan, waktu, dan titik yang membingungkan. Jangan mengakali tes agar hijau. Laporkan dengan bukti perintah dan keluaran.
- **bizdev**: tidak ada tugas pada fase ini kecuali menyiapkan tangkapan layar produk final untuk materi penjualan setelah R4 disetujui. Jangan memakai data siswa asli.

## 9. Data dan privasi

- Semua contoh, fixture, dan tangkapan layar memakai nama fiktif dan sekolah uji ("SMA Absah Uji 1"). Tidak ada foto atau data siswa asli.
- Data yang belum ada di API: pakai fixture, catat di `docs/ui-revamp/kebutuhan-backend.md` (nama widget, bentuk data, perkiraan beban query), jangan buat endpoint tanpa kontrak.
- Jangan mencetak atau memakai kredensial. Kata sandi Neon yang pernah bocor harus diganti oleh Surya.

## 10. Definition of Done (per fase)

- [ ] Tampilan sesuai bagian 1 dan 3 di terang dan gelap, desktop 1440 px dan mobile 390 px (tangkapan layar terlampir)
- [ ] Hanya memakai komponen bersama dan token. Tidak ada hex atau ukuran liar di halaman
- [ ] Empat keadaan layar ada: kosong, memuat, galat, tanpa sinyal
- [ ] Kontras lolos dan dibuktikan skrip. Tidak ada teks terpotong. Fokus keyboard terlihat
- [ ] Aturan terukur bagian 5 terpenuhi, atau penyimpangannya dicatat
- [ ] Lint, tipe, unit, dan e2e hijau, dengan keluaran perintah sebagai bukti
- [ ] Tidak ada perubahan alur bisnis, skema, atau endpoint di luar kontrak yang disetujui
- [ ] Uji kemudahan: seorang guru yang belum pernah melihat layar ini menyelesaikan tugas intinya tanpa bertanya

## 11. Yang perlu diputuskan Surya

1. Status "Hadir" hijau lembut (menyimpang dari token v2): setuju atau tidak.
2. Hex latar `bg.app` dan seluruh warna tema gelap di tabel bagian 3 adalah usulan, belum diuji kontras.
3. Jendela ubah presensi sampai 23.59 dan anggaran 150 KB layar guru masih usulan.
4. Rel ikon dengan tombol sematkan menu berlabel: setuju atau hanya rel ikon.
5. Halaman Tahun ajaran belum didesain.
6. Logo resmi belum tersedia di repo; ikon di rel masih gambar perkiraan.
