# Rencana rombak UI/UX: fase R1 sampai R6

Ditulis 2026-12-17 oleh pm (fase R0). Rujukan: `brief.md` bagian 5, 8, 10; `pertanyaan.md` (ID A1-C14); `r0-inventaris.md`; `kebutuhan-backend.md`. Tidak ada agent yang commit, push, atau menggabung PR; semua keputusan merge ada pada Surya. Tanggal mulai dan tenggat tiap fase: **belum diketahui** (Surya).

Tanda: **[KM]** = butuh keputusan manusia (Surya) sebelum tugas boleh mulai. **[sa]** dan **[backend]** = tugas pada peran itu. `sa` hanya menulis di `docs/`; `backend` hanya setelah kontrak disetujui.

Ukuran PR (perkiraan pm dari bentuk pekerjaan, **bukan pengukuran**; frontend memecah bila lewat batas `CLAUDE.md` "~600 baris tanpa berkas hasil generate"): S < 200, M 200-400, L 400-600 baris berubah. D = dokumen saja.

## 0. Posisi rombak terhadap prioritas pilot

Prioritas saat ini: amankan, simpan pekerjaan, bawa ke pilot. Rombak ini permintaan pemilik produk dan mendukung janji "lebih simple, lebih tertata", tetapi **tidak menyentuh P0 pilot** kecuali R4 bagian 7.3 (layar isi sesi HP; target pilot: median ≤30 detik, kepuasan guru ≥4 dari 5). Karena itu:

- Tidak ada kode rombak sebelum gerbang G0 (di bawah).
- R1-R3 tidak menyentuh API dan boleh jalan paralel dengan persiapan pilot setelah G0; R4 7.3 menunggu BUG-SESI-01 digabung (menyentuh `attendance-flow.tsx` yang sama).
- Yang ditunda atau ditolak dan alasannya ada di bagian 8.

## 1. Gerbang G0 (keputusan manusia, sebelum R1)

| No | Keputusan | Peran | Kriteria selesai | Bergantung pada | Tanda |
|---|---|---|---|---|---|
| G0-1 | Nasib dasar kode: commit working tree UIX-02 (sebagai PR) atau dibuang; urutan penggabungan #83-#109 lalu API #137; PR BUG-SESI-01 (C8) | Surya | Jawaban tertulis di `pertanyaan.md` C8; main berisi dasar yang dipakai R1 | - | **[KM]** |
| G0-2 | Palet, font, status: B3, B2, B7, A1, delegasi A2 | Surya | Jawaban tertulis di `pertanyaan.md` | - | **[KM]** |
| G0-3 | Arah kartu: UIX-02 datar vs brief bento (B1), tinggi kontrol dan baris (B5), tombol utama dan stabilo (B6) | Surya | Jawaban tertulis | - | **[KM]** |
| G0-4 | Waktu: boleh jalan sebelum pilot (C9) | Surya | Jawaban tertulis; tanggal mulai tiap fase dicatat | - | **[KM]** |

Bukti selesai G0: pm menambahkan kolom "Jawaban Surya" di `pertanyaan.md` dan memperbarui tabel ini; tidak ada agent yang menjawab untuk Surya.

## 2. Fase R0 (Audit), sedang berjalan

| No | Tugas | Peran | Kriteria selesai | Bergantung pada | PR | Tanda |
|---|---|---|---|---|---|---|
| R0-1 | Inventaris layar, komponen, modal | pm | `r0-inventaris.md` ada; tiap klaim menyebut berkas | - | D | selesai |
| R0-2 | Pertanyaan terbuka | pm | `pertanyaan.md` memuat 6 keputusan bagian 11 dan pertentangan repo | - | D | selesai |
| R0-3 | Rencana fase | pm | berkas ini | R0-1, R0-2 | D | selesai |
| R0-4 | Kerangka kebutuhan backend | pm | `kebutuhan-backend.md`; tiap baris "belum ada kontrak, menunggu sa" | R0-1 | D | selesai |
| R0-5 | Tangkapan layar halaman utama 1440 dan 390, dua tema; ukur terhadap bagian 5 brief; daftar selisih (padat, warna, area kosong, modal) | qa | `docs/ui-revamp/r0/` dan `r0-audit-qa.md` memuat angka dan perintah; tanpa kode produk diubah | - (paralel) | D | berjalan |
| R0-6 | Masukkan temuan qa ke inventaris bagian 4 | pm | angka terukur menggantikan "belum diukur" | R0-5 | D | |

## 3. Fase R1: token dan tema (frontend + sa)

Tujuan: nilai dasar yang dipakai semua fase berikutnya, dengan bukti kontras dari skrip. Bergantung G0-1, G0-2.

| No | Tugas | Peran | Kriteria selesai | Bergantung pada | PR | Tanda |
|---|---|---|---|---|---|---|
| R1-1 | ADR tema di `docs/adr/`: peta nama token brief ke nama repo (`bg.app`→`latar-app`, `primary`→`papan`, `primary.deep`→`papan-deep` dan `papan-hero`, `bg.soft`→`papan-soft`, `ink`→`tinta`, `border.input`→`garis-kuat`, `chart.inactive`→`grafik-batang`, status→`hadir/telat/izin/sakit/alpa`); versi `tokens.json` berikutnya (C7); aturan kolom isian HP 16 px dan gerak (C12) | sa | Tiap baris tabel brief bagian 3 punya nilai terang dan gelap, rasio kontras dari skrip, dan jawaban G0-2 dikutip; tidak ada hex status baru di luar yang dicatat di `pertanyaan.md` | G0-2 | D | **[KM]** B3, B2, B7, A2 |
| R1-2 | Perluas uji kontras otomatis (`packages/ui/src/contrast.ts`, `tokens.test.ts`): semua pasangan teks/latar ≥4,5:1 (teks besar ≥3:1), border kolom isian dan ikon fungsional ≥3:1, batang grafik ≥3:1, chip status, di dua tema | sa + frontend | `pnpm --filter @absah/ui test` gagal bila satu pasangan di bawah ambang; keluaran tabel rasio dilampirkan; qa membuktikan dengan mengubah satu nilai sengaja lalu mengembalikannya | R1-1 | S-M | |
| R1-3 | `tokens.json` versi baru, `pnpm tokens:build`, `legacy.css` | frontend | `tokens.css`/`tokens.ts` hasil generate (tidak diedit tangan); tes token hijau; lint melarang hex di `apps/**` tetap hijau; tidak ada perubahan tata letak; tangkapan 5 halaman contoh (`/dasbor`, `/hari-ini`, `/sesi/[id]`, `/siswa`, `/portal`) dua tema 1440 dan 390 | R1-1, R1-2 | M | |
| R1-4 | Font Inter lokal (jika B2 (a)): berkas OFL di `packages/ui/fonts`, `apps/web/app/fonts.ts`, `type.families`; `tabular-nums` pada kelas angka; kelas khusus logo tetap Plus Jakarta; keputusan kios (C10) | frontend | Angka `pnpm --filter @absah/web budget` sebelum dan sesudah dilaporkan dan tidak melewati `budget.json`; qa menjalankan `sesi-lebar.spec` (320-1880 px, huruf 130%) tanpa tumpang tindih; berkas lisensi dicatat | R1-3 | S-M | **[KM]** B2 |
| R1-5 | Verifikasi R1 | qa | Keluaran `pnpm turbo lint typecheck test --force`, `playwright` proyek `laptop` (`a11y.spec`, `tema.spec`), tabel kontras, tangkapan dua tema; daftar penyimpangan dari DoD brief bagian 10; pernyataan "siap" hanya dari qa | R1-3, R1-4 | D | |

## 4. Fase R2: komponen (frontend)

Satu sumber, varian lewat props, tanpa gaya satu-kali di halaman. Aturan repo: satu story, satu tes aksesibilitas, empat keadaan per komponen baru (`CLAUDE.md`). Bergantung R1 dan jawaban B1, B5, B6, C1, C3, C11.

| No | Tugas | Peran | Kriteria selesai | Bergantung pada | PR | Tanda |
|---|---|---|---|---|---|---|
| R2-0 | ADR komponen: lokasi (tetap `packages/ui`), nama final dan pemetaan pensiun (`StatCard`/`SummaryCard`→`StatTile`; `StatusPill`/`PortalStatusChip`/`Mark`→`StatusChip`; `Sheet`→`BottomSheet`; `Banner offline`→`OfflineBanner`), props varian | sa | Tabel "komponen brief → nama repo → berkas" tanpa baris kosong; keputusan C1, C3 dikutip | R1, G0-3 | D | **[KM]** C1, B1 |
| R2-1 | `Card` (varian `hero`), `StatTile` (delta, konteks, sparkline opsional), `DeltaPill` terpasang, `Ring` dan `Sparkline` diekspor dari `features/papan/v3.tsx` | frontend | Story + a11y dua tema; chip delta memakai panah (bukan warna saja); `Ring` dan `Sparkline` punya teks/tabel alternatif | R2-0 | M | |
| R2-2 | `StatusChip` satu implementasi (2 ukuran, huruf + kata + ikon), `SourceChip` (6 sumber nyata, C3), `Avatar` (3 ukuran, inisial) | frontend | Kontras lolos skrip R1-2 di dua tema; chip tak pernah warna saja; pemakai lama (`StatusPill` dst.) dimigrasikan atau diberi tanda pensiun | R2-0 | M | |
| R2-3 | `BarChart` (dari `TrendBarChart`, `Histogram`), `Timeline` (dari `ActivityFeed`, linimasa TPPK) | frontend | Tiap grafik punya tabel atau teks alternatif; tanpa pustaka berat (`budget.json` tidak naik) | R2-0 | M | |
| R2-4a | `DataTable`: kepala lengket, kolom pertama avatar + ID, pilih kolom, urut, kosong/memuat/galat; tinggi baris sesuai B5 | frontend | Story dengan 900 baris dan 0 baris; navigasi keyboard; baris kaya tidak terpotong tanpa `title` | R2-2, B5 | L | **[KM]** B5 |
| R2-4b | `FilterBar` (cari, rentang tanggal, filter lanjutan, toggle tabel/kartu) dari `DataToolbar`/`ListToolbar`/`FilterChip` | frontend | Story; filter dan pencarian tetap di URL lewat `useUrlState` (tidak membawa nama atau NISN di URL: `CLAUDE.md` aturan 4) | R2-4a | M | |
| R2-5a | `Dialog`/`BottomSheet` kerangka: ikon bulat, judul, penjelasan, tombol; fokus awal di tombol aman; jebakan fokus dan Esc; di HP tombol utama selebar layar; varian Konfirmasi, Tanya, Sukses, Gagal | frontend | Story per varian; tes: Esc menutup, fokus kembali ke pembuka, nama tombol selalu menyebut aksi (tes menolak "Ya"/"OK") | R2-0, C11 | L | **[KM]** C11 |
| R2-5b | Varian Hapus (ketik nama, tombol nonaktif disertai alasan tertulis, klik latar tidak menutup), Edit, Belum disimpan (Simpan / Lanjut mengisi / Buang), Keputusan dua arah (Tolak wajib alasan) | frontend | Tes tiap varian; "Belum disimpan" muncul hanya bila form berubah | R2-5a | L | **[KM]** C11 |
| R2-6 | `Toast` dipasang (netral, bukan hijau; Urungkan untuk aksi yang bisa dibatalkan), `OfflineBanner`, penyesuaian `EmptyState`/`LoadingState`/`ErrorState` bila ada selisih | frontend | `Toast` dipakai di ≥1 alur nyata (`Semua hadir` memakai Urungkan sendiri; tidak diganti kecuali lebih sederhana); empat keadaan siap dipakai | R2-0 | S | |
| R2-7 | Katalog = Storybook dua tema (C1) memuat semua komponen R2 | frontend | `pnpm --filter @absah/ui storybook:build` hijau; `test:a11y` axe tanpa pelanggaran serius/kritis di terang dan gelap | R2-1..R2-6 | S | **[KM]** C1 |
| R2-8 | Verifikasi R2 | qa | Per komponen: story, axe, kontras skrip, keyboard (Tab, Esc, jebakan fokus); `pnpm turbo lint typecheck test --force`; tidak ada halaman berubah tampilannya selain yang tercatat | R2-7 | D | |

## 5. Fase R3: shell (frontend)

Bergantung R2 dan jawaban A4, C6, B1.

| No | Tugas | Peran | Kriteria selesai | Bergantung pada | PR | Tanda |
|---|---|---|---|---|---|---|
| R3-0 | Spesifikasi shell di `docs/fitur/` (kode usulan: UIX-03; pm menetapkan setelah G0) memakai `standar-fitur.md` 12 bagian: ketukan ke halaman tertentu, keadaan, kasus tepi (banyak sekolah, 1024-1279 px, huruf 130%, admin < 500 px), kriteria Given-When-Then | pm | Berkas ada; menyebut alasan (permintaan pemilik, janji "lebih simple"); tiap kriteria bisa diuji | G0-3, A4, C6 | D | |
| R3-1 | Rel ikon dengan komponen tooltip (muncul saat hover dan fokus, Esc menutup) dan tombol Lebarkan/Ciutkan; pilihan tersimpan per akun + sekolah di prefs yang ada (tanpa endpoint, W11) | frontend | Tooltip terbaca pembaca layar dan keyboard; pilihan bertahan setelah muat ulang dan ikut akun; V12 (sematkan item) tidak berubah perilakunya | R3-0, R2-0 | M | **[KM]** A4 |
| R3-2 | Topbar desktop (bila C6 mengizinkan) dan `PageHeader` dengan penanda tanggal; bilah bawah HP maksimal 4 tab | frontend | Tidak ada ikon tanpa data (tanpa lonceng bila tidak ada sumber); `aria-label` ada; `TEACHER_BAR` tetap 4 | R3-0 | M | **[KM]** C6 |
| R3-3 | Terapkan ke `StaffShell`, `loading`/`error`/`not-found` | frontend | `sidebar.spec`, `tema.spec`, `wizard.spec`, `a11y.spec` hijau (perubahan spec karena tata letak hanya oleh qa dan didaftar); tanpa geser horizontal di 390, 1024, 1280, 1440, 1880 | R3-1, R3-2 | M | |
| R3-4 | Verifikasi R3 + uji kemudahan | qa | Guru yang belum pernah melihat shell membuka "Izin siswa" dan "Presensi kelas" tanpa bertanya; ketukan dan waktu dicatat; titik bingung dilaporkan sebagai bug | R3-3 | D | |

## 6. Fase R4: layar utama (frontend + backend)

Spesifikasi dulu (`standar-fitur.md`), lalu kontrak, lalu kode. Bergantung R3 dan jawaban C2, C4, C5, C14, B4, A3.

| No | Tugas | Peran | Kriteria selesai | Bergantung pada | PR | Tanda |
|---|---|---|---|---|---|---|
| R4-0 | Empat spesifikasi `docs/fitur/` (7.1 Beranda staf, 7.2 Sesi/rekap, 7.3 HP guru, 7.4 HP orang tua), 12 bagian, hitungan ketukan dan waktu; 7.3 membandingkan alur sekarang (lihat `r0-inventaris.md` 2.2) dengan usulan; jawaban kemudahan: isi sesi ≤9 ketukan (≤10 dari beranda), median ≤30 detik, muat <2 detik di HP Android menengah | pm | Setiap spesifikasi menyebut kelemahan kompetitor yang dijawab (`peta-kelemahan-kompetitor.md`) atau alasan lain; tanpa itu pm mempertanyakan layarnya | G0, C2, C4, C5, C14 | D | **[KM]** C2, C5 |
| R4-1 | Kontrak widget W1-W8 (`kebutuhan-backend.md`): bentuk respons, peran, RLS, indeks, definisi ("kemarin", "absen", "perlu dicek") | sa | ADR per widget; mana yang dihitung klien dan mana server diputuskan; **tidak ada kontrak yang berlaku sebelum Surya menyetujui** | R4-0 | D | **[KM]** persetujuan kontrak |
| R4-2 | Implementasi widget yang disetujui (satu PR per widget; urutan usulan W1, W4, W2, W3, W7) | backend | Tes unit dan integrasi, uji RLS lintas sekolah (akses sekolah lain ditolak), tanpa perubahan skema di luar kontrak; `pnpm turbo lint typecheck test` hijau di `absah-api`; `pnpm update:shared` di `absah-app` | R4-1 + persetujuan | S-L per widget | **[KM]** |
| R4-3 | Beranda staf 7.1 (`/dasbor`): bento, hero, tren 14 hari, histogram, rombel, sesi, MBG, izin, aktivitas; empat keadaan tiap kartu; blok tanpa data tidak tampil di produksi (B4); fixture hanya di Storybook | frontend | Tata letak tidak berlubang saat blok hilang (qa ukur: tidak ada area kosong >120 px di 1440x900 pada data demo dengan dan tanpa kapabilitas MBG/gerbang); tiap angka punya delta, pembanding, atau satuan; kontras skrip; terang dan gelap | R4-0, R4-2 (parsial), R2, R3, B4 | L + L | **[KM]** B4 |
| R4-4 | Sesi/rekap desktop 7.2 (`/hari-ini` semua sesi, `/rekap`, `/rekap/[id]`) dengan `DataTable` kaya, "semua hadir kecuali…" dilipat, "Setelah dikirim" | frontend | Kolom yang datanya ada saja (C4); ≥8 baris terlihat di 1440x900 (qa mengukur); sumber sebagai `SourceChip` 6 nilai | R4-0, R2-4, B1 | L + M | **[KM]** B1, C4 |
| R4-5 | HP guru 7.3: **hanya selisih** dari kode yang ada (lihat `r0-inventaris.md` 2.2): Hari ini hanya "Sesi berikutnya" dan daftar sesi; sheet pilih status; ringkasan hanya yang tidak hadir; tombol kirim menempel dengan alasan tertulis bila tidak bisa; bantuan; Urungkan | frontend | `presensi.spec`, `presensi-offline.spec`, `sesi-lebar.spec` hijau; ≤9 ketukan (≤10 dari beranda) diukur qa; tanpa sinyal tetap bekerja; JS awal layar ini ≤ angka yang ditetapkan lewat ADR (A3) | R4-0, BUG-SESI-01 digabung, R2-5 | M | **[KM]** A3 |
| R4-6 | HP orang tua 7.4 sesuai jawaban C5 | frontend | Satu tombol utama; "Hubungi wali kelas" hanya bila ada tujuan nyata (buku penghubung aktif); pindah anak lewat pemilih; `golden-ortu.spec` hijau | R4-0, C5 | M | **[KM]** C5 |
| R4-7 | Verifikasi R4 + uji kemudahan sebagai guru senior dan orang tua | qa | Bukti per butir DoD brief bagian 10 (tangkapan dua tema 1440 dan 390, lint/tipe/unit/e2e, axe, kontras skrip, empat keadaan: kosong, memuat, galat, tanpa sinyal); ketukan, waktu, jumlah pertanyaan yang diajukan penguji (target 0) | R4-3..R4-6 | D | |

## 7. Fase R5 dan R6

### R5: data sekolah dan modal (frontend)

| No | Tugas | Peran | Kriteria selesai | Bergantung pada | PR | Tanda |
|---|---|---|---|---|---|---|
| R5-0 | Spesifikasi 5 halaman data dan migrasi modal (daftar di `r0-inventaris.md` bagian 3) | pm | Berkas `docs/fitur/` 12 bagian; menjelaskan bahwa "CRUD" dibatasi endpoint yang ada: tidak ada Tambah siswa, Ubah identitas, Ekspor Excel, `POST /classes` (`CLAUDE.md` U6b; `docs/ui/SLICING_PLAN.md:76`) | R4 | D | |
| R5-1..5 | `/siswa`, `/rombel`, `/mapel`, `/jadwal`, `/staf` memakai `DataTable` (satu PR per halaman) | frontend | Paritas fungsi: tidak ada aksi hilang, tidak ada aksi baru tanpa endpoint; e2e `siswa`, `rombel`, `jadwal`, `staf` hijau; empat keadaan | R2-4, R5-0 | M tiap | |
| R5-6 | Migrasi modal modul presensi/izin: `DecisionDialog` (2), `izin-guru` (3), `koreksi`, `dasbor/leave-section` | frontend | Tiap modal memakai varian brief; nama tombol menyebut aksi; spec yang memakai teks tombol lama diperbarui oleh qa dan didaftar | R2-5 | M | |
| R5-7 | Migrasi modal kesiswaan: `poin` (5), `tindak-lanjut`, `uks`, `tppk/kasus` | frontend | idem | R2-5 | M | |
| R5-8 | Migrasi modal gerbang dan MBG: `gerbang`, `gerbang/kios`, `penjemputan`, `mbg` | frontend | idem; "Putuskan kios" memakai varian Hapus bila C11 menyetujui | R2-5 | M | |
| R5-9 | Migrasi modal data dan modul: `staf`, `kegiatan` (2), `pkl` (2), `ujian` (2), `pengganti`, `ExitDialog` di `/siswa` | frontend | idem | R2-5 | M | |
| R5-10 | Migrasi modal sisa: `tagihan-siswa` (2), `_liaison/thread`, `sign-out-button`, tiga `window.confirm` (`/t`, `integrasi/keys`, `integrasi/webhooks`) | frontend | `grep -rn "window.confirm"` pada `apps` = 0; `grep "<Dialog"` hanya memakai komponen baru | R2-5 | M | |
| R5-11 | Verifikasi R5 | qa | Keluaran lint/tipe/unit/e2e; daftar 35 titik panggil dialog dengan status; axe pada tiap varian; uji kemudahan salah satu aksi destruktif (guru/admin) | R5-1..R5-10 | D | |

### R6: sapuan akhir (frontend + qa)

| No | Tugas | Peran | Kriteria selesai | Bergantung pada | PR | Tanda |
|---|---|---|---|---|---|---|
| R6-1 | Sisa halaman staf per kelompok menu (bagian 1.1 inventaris: modul lain 19, kesiswaan 14, laporan, guru, pengaturan) | frontend | Paritas fungsi; tanpa hex atau ukuran liar (lint dan `repo-conventions.test.ts`); empat keadaan; satu PR per kelompok | R5 | M × ~7 | |
| R6-2 | Portal lain (`/portal/*`), `/masuk`, dan DUDI/lapor/alumni/kios sesuai C10 | frontend | Sama; lapor TPPK tidak berubah perilaku; kios sesuai keputusan | R5, C10 | M × 3 | **[KM]** C10 |
| R6-3 | Tema gelap, tablet 768-1023 px, huruf 130% | frontend | Tanpa geser horizontal di 390, 768, 1024, 1280, 1440, 1880 px; axe dua tema | R6-1 | M | |
| R6-4 | Halaman Tahun ajaran: spesifikasi usulan (pm), papan; **tidak dibangun** sebelum kontrak sa dan persetujuan Surya (A5) | pm | `docs/fitur/` memuat usulan dengan tanda "usulan" dan alasan kebutuhan pilot (belum diketahui); tidak ada kode | A5 | D | **[KM]** A5 |
| R6-5 | Audit akhir: aksesibilitas 95 rute (dua tema, lima lebar), kontras skrip, regresi sesuai C13, anggaran JS, uji kemudahan, seluruh DoD brief bagian 10 | qa | Laporan dengan perintah dan keluaran; daftar penyimpangan bagian 5 yang dicatat; pernyataan "siap" dari qa | R6-1..R6-3 | D | **[KM]** C13 |
| R6-6 | Tangkapan produk final untuk materi penjualan | bizdev | Memakai sekolah uji "SMA Absah Uji 1" dan nama fiktif; tanpa foto atau data siswa asli | R4 disetujui Surya | - | |

## 8. Ditolak atau ditunda, dan alasannya

| Hal | Keputusan pm | Alasan |
|---|---|---|
| Lonceng notifikasi di topbar (W10) | Ditolak | Tidak ada data atau endpoint; tidak menjawab kebutuhan pilot; UIX-02 sudah menolak karena alasan sama |
| Tombol "Ingatkan" guru (W9) | Ditunda | Butuh endpoint dan antrean WhatsApp; template menunggu Meta (belum diketahui jadwalnya); bukan P0 |
| Preferensi tampilan per akun di server (W11) | Ditolak | `localStorage` per akun + sekolah sudah dipakai V12; endpoint baru untuk satu kebutuhan kecil |
| `/dev/katalog` | Ditolak (usul) | Storybook sudah menjadi katalog; menambah kode dev di aplikasi pelanggan (C1) |
| Halaman Tahun ajaran sebagai fitur | Ditunda | Butuh data dan endpoint baru; kebutuhan pilot belum diketahui; rancangan saja di R6-4 |
| Fixture di halaman produksi | Ditolak (usul) | Angka karangan di dasbor sekolah melanggar "angka dari API apa adanya" (B4) |
| "Lama di sekolah" pada tabel 7.2 | Ditunda | Tidak ada sumber jam pulang (C4); butuh pencatatan baru yang bukan bagian brief |
| Foto siswa pada `Avatar` | Ditolak | Tidak ada sumber foto siswa di API; privasi |
| Alur "Ajukan izin" di portal sebelum pilot | Ditunda (usul) | Menambah jalur kedua dan mengaburkan target ≥80% izin lewat tautan (C5) |

## 9. Penilaian pm per fase terhadap bagian 1 brief

| Tujuan brief | Fase yang menjawab | Bukti yang diminta |
|---|---|---|
| 1 Informatif dan penuh | R4 (7.1, 7.2), R2 (`StatTile`, `DataTable`) | Tidak ada area kosong >120 px; tiap angka punya konteks (qa mengukur) |
| 2 Soft dan segar | R1, R2 | Tangkapan dua tema; kontras skrip; keputusan B3 |
| 3 Compact dan solid | R2 (B5), R4 | ≥8 baris di 1440x900; jarak 4/8 px |
| 4 Mobile yang clean | R4-5, R4-6, R3 (bilah bawah) | Satu tujuan per layar; ketukan ≤9 untuk isi sesi; tab ≤4 |
| 5 Mudah dipakai orang awam | semua, diuji di R3-4, R4-7, R6-5 | Penguji belum pernah melihat layar menyelesaikan tugas inti tanpa bertanya |

Setiap fase berakhir dengan bukti (tangkapan dua tema, lint/tes, ringkasan perubahan) dari qa; pm tidak menyatakan sebuah fase "siap" tanpa itu.
