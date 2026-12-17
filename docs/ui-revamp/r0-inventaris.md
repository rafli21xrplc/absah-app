# R0 Inventaris: layar, komponen, modal (bagian pm)

Ditulis 2026-12-17 oleh pm. Sumber kebenaran: `docs/ui-revamp/brief.md`. Pertentangan dan pertanyaan ada di `pertanyaan.md`, bukan di sini.

## 0. Dasar dan batas

- Keadaan kode yang dibaca: cabang `ui/uix-02`, HEAD `a3ab8bc`, **working tree kotor**: `git diff --stat HEAD` = 36 berkas berubah (923 tambah, 618 hapus) ditambah berkas baru belum dilacak (`packages/ui/src/features/list/`, `docs/ui/v15/`, spesifikasi e2e uix02). Semua yang bertanda "UIX-02" di bawah hidup hanya di working tree itu. `origin/main` = `b3b0487`. `gh pr list` (read-only, 17 Des): 27 PR terbuka, nomor #83 sampai #109. PR API #137 tidak diperiksa.
- Cara menghitung: `find`/`grep` pada `apps/web/app`, `apps/kiosk`, `packages/ui/src`. Angka "dipakai di n berkas" = hasil `grep -l` pada `apps/web/app` dan `apps/web/lib`.
- Tidak dikerjakan di sini: ukuran piksel, tangkapan layar, kontras terukur (milik qa, `docs/ui-revamp/r0/` dan `r0-audit-qa.md`). Tiga gambar referensi di `ref/` tidak dinilai pm; yang dipakai hanya tabel pola di brief bagian 2.
- Perhitungan kontras di `pertanyaan.md` adalah hitungan awal pm (rumus WCAG, skrip sekali pakai), **bukan bukti**. Bukti resmi = skrip uji di R1.

## 1. Inventaris layar

Total `page.tsx` di `apps/web/app`: **95** (staf 71, portal 12, DUDI 5, akun 4, lapor 2, alumni 1) ditambah **1** halaman kios (`apps/kiosk/app/page.tsx`, tiga fase: pasang, pindai, siap; 7 komponen layar di `apps/kiosk/components`). Satu `not-found.tsx` akar (`apps/web/app/not-found.tsx`) dan `manifest.ts` bukan layar.

### 1.1 Staf (71 rute, `app/(staf)`)

Menu staf adalah data di `apps/web/lib/nav-menu.ts` (`STAFF_MENU`, 7 grup). Tautan menu dan rute yang tidak ada di menu dihitung sama.

| Kelompok | n | Rute |
|---|---|---|
| Beranda dan pantauan | 7 | `/`, `/dasbor`, `/dasbor/yayasan`, `/gerbang`, `/gerbang/papan`, `/gerbang/kios`, `/mbg` |
| Presensi dan izin | 10 | `/hari-ini`, `/sesi/[id]`, `/izin`, `/izin/baru`, `/koreksi`, `/kegiatan`, `/kegiatan/[id]`, `/jam-siswa`, `/jurnal`, `/kebiasaan` |
| Data sekolah | 8 | `/siswa`, `/siswa/kontak`, `/rombel`, `/mapel`, `/staf`, `/jadwal`, `/import`, `/setup` |
| Laporan | 5 | `/rekap`, `/rekap/[id]`, `/rekap/kepatuhan`, `/laporan-guru`, `/notifikasi` |
| Kesiswaan | 14 | `/poin`, `/poin/[enrollmentId]`, `/poin/aturan`, `/tindak-lanjut`, `/peringatan-dini`, `/bk`, `/tppk`, `/tppk/tim`, `/tppk/laporan/[id]`, `/tppk/kasus/[id]`, `/uks`, `/hafalan`, `/tamu`, `/penjemputan` |
| Guru | 3 | `/absen-guru`, `/izin-guru`, `/pengganti` |
| Modul lain | 19 | PKL 7 (`/pkl`, `/pkl/dudi`, `/pkl/jurnal`, `/pkl/penempatan`, `/pkl/penilaian`, `/pkl/tinjauan`, `/pkl/tracer`); penghubung 2 (`/penghubung`, `/penghubung/[studentId]`); ujian 4 (`/ujian`, `/ujian/[id]`, `/ujian/[id]/ruang`, `/ujian/ruang/[roomId]`); tagihan siswa 4 (`/tagihan-siswa`, `/jenis`, `/terbitkan`, `/rekap`); tagihan Absah 2 (`/tagihan`, `/tagihan/[id]`) |
| Akun dan pengaturan | 5 | `/pengaturan`, `/panduan`, `/rilis`, `/ekspor-data`, `/integrasi` |

Gaya kepala halaman yang dipakai sekarang (bukti `grep -l`): `ListHeader` (UIX-02, **hanya working tree**) di 3 halaman: `/hari-ini`, `/rekap`, `/izin`; `PageHeader` (judul + tanggal + "Diperbarui") di 2 halaman: `/dasbor`, `/panduan`; `DataHeader` di 58 berkas. `DateSwitcher` (panah tanggal) ada di `packages/ui/src/components/page-header.tsx:22` tetapi **dipakai di 0 berkas** `apps/web/app`. Jadi penanda tanggal berpanah yang diminta brief (komponen `PageHeader`) belum terpasang di halaman mana pun.

Tidak ada rute **Tahun ajaran** (bukti: daftar rute di atas; komentar di `nav-menu.ts` "Not here on purpose: Tahun ajaran (no page yet...)"; `docs/ui/SLICING_PLAN.md:62` "tidak dikerjakan"). Tidak ada rute `/dev/katalog`.

### 1.2 Guru HP

Bukan kelompok rute terpisah: guru memakai rute staf yang sama di layar < 1024 px. Bilah bawah guru = `TEACHER_BAR` (`apps/web/lib/nav-menu.ts:290`): **4 tab** Hari ini (`/hari-ini`), Izin (`/izin`), Menu (`/`), Akun (`/pengaturan`). Rute yang dipakai guru di HP menurut `CLAUDE.md` dan menu: `/hari-ini`, `/sesi/[id]`, `/izin`, `/izin/baru`, `/koreksi`, `/absen-guru`, `/izin-guru`, `/penghubung`, `/kegiatan(/[id])`, `/pengaturan`. Peran yang membuka tiap rute tidak diperiksa satu per satu (itu data `lib/*`, bukan R0).
Layar inti 7.3 brief: `/hari-ini` (`packages/ui/src/components/today.tsx`) dan `/sesi/[id]` (`packages/ui/src/features/presensi/attendance-flow.tsx`, aturan di `reducer.ts`).
Catatan: admin tidak bisa membuka area staf di bawah 500 px (`NarrowScreenGuard`, `frames.tsx:66`).

### 1.3 Orang tua dan siswa (portal, 12 rute)

`/portal`, `/portal/hafalan`, `/portal/kebiasaan`, `/portal/panduan`, `/portal/penghubung`, `/portal/penghubung/[studentId]`, `/portal/penjemput`, `/portal/pkl`, `/portal/preferensi`, `/portal/tagihan`, `/portal/ujian`, dan `/t` (tautan tindakan dari WhatsApp, tanpa login, token di fragment). Kerangka `PortalFrame` satu kolom maksimal 480 px (`frames.tsx:117`). Beranda orang tua `/portal` (274 baris) memuat daftar `LinkRow` ke modul, `SegmentedControl` rentang 30/90/180 hari, kartu per anak (`page.tsx:134`), dan `ChildLeave` (izin anak, hanya baca). **Tidak ada tombol "Ajukan izin" di `/portal`** (grep "Ajukan" di `messages/id.ts` hanya mengembalikan teks koreksi presensi). Izin orang tua saat ini lewat `/t` (tautan WhatsApp). API mengizinkan orang tua yang login membuat izin (`absah-api/apps/server/src/modules/leave/application/leave-requests.ts:83`, `byParent`), jadi halaman baru di portal tidak butuh endpoint baru, tetapi itu alur baru (lihat `pertanyaan.md`).

### 1.4 Kios (1 halaman, `apps/kiosk`)

`app/page.tsx` + `app/layout.tsx`; komponen: `pair-screen`, `scan-screen`, `checkout-screen`, `visitor-screen`, `photo-capture`, `camera`, `service-worker`. Ekspor statis, offline-first. Memuat `@absah/ui` (`app/layout.tsx`, `app/globals.css`, `components/checkout-screen.tsx`). Brief tidak menyebut kios di fase mana pun.

### 1.5 Publik dan tautan token

Tanpa sesi login: `/masuk`, `/masuk/hp`, `/undangan` (token di fragment), `/lapor`, `/lapor/lacak` (publik, noindex), `/alumni` (tautan tracer study), `/t`. Butuh login tetapi di luar kerangka staf: `/keamanan/dua-langkah`, kelompok `(dudi)` 5 rute (`/dudi`, `/dudi/jurnal`, `/dudi/panduan`, `/dudi/penilaian`, `/dudi/penilaian/[id]`). Brief tidak menyebut DUDI, lapor, alumni, kios; usul pm di `rencana.md` (R6, perlu keputusan lingkup).

### 1.6 Pemetaan layar brief ke rute

| Brief | Rute di repo | Catatan |
|---|---|---|
| 7.1 Beranda staf desktop | `/dasbor` ("Pantauan sekolah", sudah bento: `HeroRingCard`, dua `StatGroupCard`, `TrendBarChart`, daftar rombel) dan `/` ("Perlu tindakan" + Pintasan) | Ambigu: brief satu nama, repo dua rute. Pertanyaan C2. |
| 7.2 Sesi presensi / rekap desktop | `/hari-ini` (semua sesi), `/sesi/[id]` (laptop), `/rekap`, `/rekap/[id]`, `/jurnal` | Per-siswa dengan jam masuk dan sumber: data tidak ada (`kebutuhan-backend.md`). |
| 7.3 HP guru | `/hari-ini`, `/sesi/[id]` | Sebagian besar sudah ada (bagian 2.2 di bawah). |
| 7.4 HP orang tua | `/portal`, `/portal/penghubung`, `/t` | "Ajukan izin" belum ada di portal. |
| 7.5 Data sekolah, login, akun | `/siswa`, `/rombel`, `/mapel`, `/jadwal`, `/staf`; `/masuk`; `/pengaturan` | **Tahun ajaran: tidak ada rute dan tidak ada endpoint kelola.** |

## 2. Inventaris komponen (`packages/ui/src`)

Catatan lokasi: brief menulis "Bangun di `components/ui/`". Di repo komponen bersama **hanya** di `packages/ui/src/components` dan `packages/ui/src/features/*` (`CLAUDE.md`: "Komponen UI bersama hanya di `packages/ui`"). Pertanyaan C1.

### 2.1 Bagian 4 brief: ada, beda nama atau bentuk, baru

Status: **Ada** = nama dan fungsi cocok; **Beda** = ada padanan dengan nama atau bentuk lain; **Baru** = belum ada.

| Komponen brief | Status | Padanan di repo (berkas) | Selisih terhadap brief |
|---|---|---|---|
| `Card` | Ada | `components/card.tsx`, shell di `components/card-shell.ts`: radius 20 (`rounded-kartu`), bayangan `shadow-kartu`, garis transparan | Varian `hero` (latar `primary.deep`) tidak ada di `Card`; hero hidup sebagai `HeroRingCard` (`features/papan/v3.tsx:139`) dengan `papan-hero` (#0A5A42). Spesifikasi UIX-02 L10 (kartu radius 12, garis 1 px, tanpa bayangan) **belum diterapkan** dan bertentangan dengan brief. |
| `StatTile` | Beda | `StatCard` (`features/dashboard/dashboard-parts.tsx:67`: judul, angka, unit, delta, bagian, meter), `StatGroupCard` (`features/papan/v3.tsx:75`, tiga ubin), `SummaryCard` (`v3.tsx:466`), `KpiStrip` (UIX-02, `features/list/list-parts.tsx:73`, datar), `DeltaPill` (`components/delta-pill.tsx`, 0 pemakai di `apps/web`) | Empat bentuk untuk satu kebutuhan. Chip delta ada (`DeltaPill`) tetapi tidak terpasang. Sparkline opsional hanya di hero. |
| `StatusChip` | Beda | `StatusChip` (`components/chip.tsx:63`: titik + kata, tinggi tetap `h-7`, satu ukuran), `StatusPill` (`components/status-pill.tsx`: huruf + kata, bisa ditekan, dipakai di layar isi presensi), `PortalStatusChip` (`features/portal/portal-parts`), `Mark` (`apps/web/app/(staf)/status-mark.tsx`) | Empat implementasi status. Brief minta "huruf + label + ikon, 2 ukuran": chip punya titik (bukan ikon), satu ukuran. |
| `SourceChip` | **Baru** | tidak ada | Sumber status di API: `teacher, gate, leave, uks, pkl_confirm, manual` (`absah-api/packages/contracts/src/attendance/enums.ts:19`). Daftar brief (Gerbang, WhatsApp, Surat tugas, Manual) tidak cocok: pertanyaan C3. |
| `Avatar` | Ada | `components/avatar.tsx` (inisial, warna dari hash ID; ukuran 24/30/36/38/40; dipakai di 32 berkas) | Lima ukuran, brief tiga. Tidak ada prop foto. Tidak ada sumber foto siswa di API (hanya foto penjemput, `gate/pickup.ts`). |
| `DataTable` | Beda | `Table` (`components/table.tsx`; varian `bare`, `dense`, `sticky`, `flat`) + `Th`, `Td`, `Pagination`, `usePaged`, `PersonCell` | Baris bawaan 44 px (`h-11`), `dense` 36 px; brief 56-64 px. Kepala lengket ada (`sticky`). Tidak ada pilihan kolom. Urut per halaman (mis. `rekap/parts.tsx`), bukan di komponen. Keadaan kosong, memuat, galat diurus halaman, bukan tabel. |
| `FilterBar` | Beda | `DataToolbar` (`components/data-toolbar.tsx`), `ListToolbar` (UIX-02), `SearchBox`, `FilterChip`, `SegmentedControl`, `DateInput`/`DateRangeInput`, `Select` | Tidak ada satu komponen. Toggle tabel/kartu tidak ada sebagai komponen (hanya `?tampil=tabel` di `/gerbang/papan`). |
| `Ring` | Beda | cincin tertanam di `HeroRingCard` (`v3.tsx:136`, konstanta `RING`), tidak diekspor | Perlu diekstrak. `CountdownRing` (`components/motion`) adalah hal lain. |
| `Sparkline` | Beda | fungsi privat `Sparkline` (`v3.tsx:197`), tidak diekspor | Perlu diekspor. |
| `BarChart` | Ada | `TrendBarChart` (`v3.tsx:256`, target + ringkasan teks), `Histogram` (`v3.tsx:338`, 0 pemakai di `apps/web`), `StackBar`, `StackedBars`, `CompositionBar` | `Histogram` lengkap tetapi data belum ada (`ui-v3-audit.md` TODO(api) 2). |
| `Timeline` | Beda | `ActivityFeed` (`v3.tsx:373`, 0 pemakai; data belum ada); linimasa penanganan TPPK di `app/(staf)/tppk/kasus/[id]` (daftar `ol`, lokal halaman) | Belum ada komponen linimasa bersama untuk jadwal/kalender di kartu (brief bagian 2 baris "Kalender/timeline"). |
| `Dialog` | Ada | `components/dialog.tsx` (Radix; judul, deskripsi, `alert`, `actions`, tombol Batal selalu ada) | Tanpa ikon bulat; klik latar dan Esc selalu menutup (brief: Hapus/Edit tidak menutup lewat latar); tidak ada varian. Lihat bagian 3. |
| `BottomSheet` | Beda | `Sheet` (`components/sheet.tsx`) | Beda nama. Dipakai 4 tempat. Tidak punya varian. |
| `Toast` | Ada, **tak terpasang** | `components/toast.tsx` (`ToastProvider`, `Toast`, `onUndo`) | 0 berkas di `apps/web` memakai `ToastProvider` atau `Toast`. Notifikasi sukses sekarang lewat `Banner` ("Tersimpan"). |
| `EmptyState` | Ada | `components/empty-state.tsx` (5 `kind`: empty, search, done, noAccess, offDay) | Sesuai V11. |
| `Skeleton` | Ada | `components/skeleton.tsx` (`Skeleton`, `SkeletonRows`), `LoadingState` (4 `variant`, V13), `StatCardSkeleton`, `KpiStripSkeleton` | Sesuai V13. |
| `ErrorState` | Ada | `components/error-state.tsx` (galat dan offline) | Sesuai. |
| `OfflineBanner` | Beda | `Banner kind="offline"` (`components/banner.tsx`), dipasang di `app/(staf)/offline-sync.tsx:99` | Beda nama; fungsi ada. |
| `PageHeader` | Ada, terpasang sedikit | `components/page-header.tsx` (judul, tanggal, "Diperbarui", `meta`, `actions`, `DateSwitcher`) | Dipakai 2 halaman; `DateSwitcher` 0 halaman (bagian 1.1). |
| `AppShell` | Ada | `components/frames.tsx:32` (`sidebar`, `sidebarHeader`, `sidebarFooter`, `topBar`, `bottomBar`), `SideNav` (`components/side-nav.tsx`), `BottomNav` (`components/bottom-nav.tsx`) | **Rel**: otomatis 72 px hanya di 1024-1279 px (`use-wide-screen.ts`), 248 px berlabel mulai 1280. **Tooltip rel** = atribut `title` (`side-nav.tsx:135`), bukan komponen tooltip. **Pin** (V12) menyematkan *item menu* (`onTogglePin`), bukan melebarkan rel; preferensi di `localStorage` (`absah.menu.<userId>.<schoolId>`, `lib/menu-prefs.ts`). **Topbar desktop** dihapus UIX-02 (working tree); topbar HP (`AppTopBar`) tetap. Tidak ada ikon notifikasi (tidak ada kotak masuk staf; hanya `/notifikasi` WhatsApp untuk admin/operator). Bilah bawah guru 4 tab sudah. |

Komponen lain yang relevan dan sudah ada: `Banner`, `Button` (ukuran 36/40/44/48/52/64; satu langkah lebih tipis dari 1024 px), `Field`/`Input`/`Textarea`, `Select` (popover di laptop), `DateInput`/`DateRangeInput`, `Tabs`, `Drawer`, `CommandPalette` (Ctrl+K), `ThemeSwitch`, `RowActions`, `DecisionDialog`, `ExitDialog`, `Chip`, `StackBar`, `ProgressBar`, `CountList`, `ListCardRow`.

### 2.2 Bagian 7.3 brief (sesi presensi HP) terhadap kode yang ada

Banyak butir sudah ada; yang perlu dikerjakan hanya selisihnya.

| Butir brief 7.3 | Kondisi | Bukti |
|---|---|---|
| 1 Mulai dari "Belum diisi", tanpa isian diam-diam | Ada | `CLAUDE.md` U4b; `features/presensi/reducer.ts` |
| 2 Kartu bantuan dua langkah muncul sekali, dibuka lagi lewat Bantuan | Ada | `attendance-flow.tsx:210,256`; teks `messages/id.ts:182-195` |
| 3 "Semua hadir" dengan Urungkan | Ada | `messages/id.ts:203`, `undo` |
| 4 Ketuk nama, tombol besar H/T/I/S/A dengan kata penuh | Ada sebagai `Sheet` pilihan (`attendance-flow.tsx:354`); bentuk "tombol bulat selebar layar" dan penjelasan singkat per status belum diverifikasi | perlu dicek frontend/qa |
| 5 Tombol "Lihat N siswa yang belum diisi" | Ada | `messages/id.ts:219` |
| 6 Ringkasan sebelum kirim hanya yang tidak hadir; tombol kirim menempel | Ringkasan lewat `Sheet` ada (`attendance-flow.tsx:~362`); "hanya tidak hadir" belum diverifikasi | perlu dicek |
| 7 Presensi bisa diubah sampai 23.59 (brief: "usulan, belum disepakati") | **Sudah berlaku di server** | `absah-api/apps/server/src/modules/attendance/domain/session-plan.ts:5` (`LOCK_AT = 23*60+59`), `contracts/src/attendance/enums.ts:8` dan `sessions.ts:58` ("Can be sent again until the session locks at 23.59") |
| Tanpa sinyal tetap bekerja | Ada | `CLAUDE.md` "Presensi tanpa sinyal (U5)"; `lib/offline-queue.ts` |

## 3. Inventaris modal dan dialog

Hasil `grep`/skrip pada `apps/web`, `apps/kiosk`, `packages/ui/src` (tanpa `node_modules`, `.next`, `out`). Kios: tidak ada dialog.

### 3.1 Ringkasan

| Jenis | Jumlah | Catatan |
|---|---|---|
| `<Dialog>` di `apps/web/app` | **29** | 17 `alert` (role `alertdialog`), 12 non-`alert` |
| `DecisionDialog` | 2 pemakai (`izin/page.tsx:554,569`) | Tolak dan Batalkan izin; komponen di `components/decision-dialog.tsx` |
| `ExitDialog` | 1 pemakai (`siswa/page.tsx:281`) | `features/data/exit-dialog.tsx` |
| `Drawer` (panel samping) | 4 | `menu-customizer.tsx:75`, `jadwal/grid.tsx:320`, `mapel/page.tsx:119`, `staf/page.tsx:169` |
| `Sheet` (lembar bawah) | 4 | `staff-shell.tsx:223` (Menu HP); `attendance-flow.tsx:354,362,407` (pilih status, ringkasan, koreksi) |
| `CommandPalette` (Radix dialog) | 1 | `components/command-palette.tsx` |
| `NarrowScreenGuard` (`role="alertdialog"`, layar penuh, bukan modal interaktif) | 1 | `components/frames.tsx:68` |
| `window.confirm` | **3** | `(portal)/t/page.tsx:200`, `(staf)/integrasi/keys.tsx:81`, `(staf)/integrasi/webhooks.tsx:149`. `window.prompt` dan `window.alert`: 0 (bagian "Tagihan siswa" di `CLAUDE.md` yang menyebut `prompt` sudah basi) |
| Pola "ketik nama untuk menghapus" | **0** | grep tidak menemukan |
| Pola "Belum disimpan" (Simpan / Lanjut mengisi / Buang) | **0** | hanya teks status `unsaved` di `jadwal/periods.tsx:164`; tidak ada dialog penutup |

Total yang harus dimigrasikan bila "ganti semua modal lama" dibaca harfiah: 29 + 2 + 1 + 3 `window.confirm` = **35 titik panggil dialog**, plus 4 `Drawer` dan 4 `Sheet` bila dihitung sebagai bagian templat (keputusan di `pertanyaan.md` C11).

### 3.2 Daftar 29 `<Dialog>` dengan usulan varian brief bagian 6

Varian: K = Konfirmasi, T = Tanya (alasan), H = Hapus (ketik nama), E = Edit, S = Sukses, B = Belum disimpan, G = Gagal, D = Keputusan dua arah. Usulan pm; frontend menentukan di R5 setelah melihat isi.

| Berkas:baris | Judul sekarang | alert | Usulan |
|---|---|---|---|
| `_liaison/thread.tsx:151` | Tarik pesan ini? | ya | K |
| `(staf)/sign-out-button.tsx:35` | (keluar dengan presensi tertunda) | ya | K |
| `(staf)/mbg/page.tsx:250` | Hitung ulang jumlah hadir? | ya | K |
| `(staf)/dasbor/leave-section.tsx:106` | Setujui/Tolak izin {nama} | ya | D |
| `(staf)/kegiatan/[id]/page.tsx:210` | Nonaktifkan kegiatan ini? | ya | K (atau H: nama kegiatan) |
| `(staf)/kegiatan/page.tsx:222` | Kegiatan baru | tidak | E |
| `(staf)/uks/page.tsx:301` | Pulangkan {siswa}? | ya | K |
| `(staf)/pkl/page.tsx:261` | Batalkan PKL {siswa}? | ya | K |
| `(staf)/pkl/page.tsx:311` | Ubah PKL {siswa} | tidak | E |
| `(staf)/tagihan-siswa/page.tsx:323` | Batalkan tagihan ini? | ya | T (alasan wajib) |
| `(staf)/tagihan-siswa/jenis/page.tsx:230` | Nominal {jenis} | tidak | E |
| `(staf)/koreksi/page.tsx:140` | Tolak koreksi | tidak | D |
| `(staf)/gerbang/kios/page.tsx:176` | Putuskan "{kios}"? | ya | H (nama kios) |
| `(staf)/gerbang/page.tsx:321` | Catat datang: {siswa} | tidak | T |
| `(staf)/staf/page.tsx:339` | Nonaktifkan {nama} ({peran}) | ya | K |
| `(staf)/tindak-lanjut/page.tsx:126` | Selesaikan: {tugas} | tidak | T |
| `(staf)/pengganti/page.tsx:185` | Pilih/Ganti pengganti | tidak | E |
| `(staf)/izin-guru/page.tsx:220` | Tolak izin {guru} | tidak | D |
| `(staf)/izin-guru/page.tsx:243` | Batalkan izin ini? | ya | K |
| `(staf)/izin-guru/page.tsx:298` | Ajukan izin | tidak | E |
| `(staf)/ujian/[id]/page.tsx:161` | Tutup ujian ini? | ya | K |
| `(staf)/ujian/[id]/ruang/page.tsx:199` | Hapus ruang {nama}? | ya | H (nama ruang) |
| `(staf)/penjemputan/page.tsx:285` | Tolak {penjemput}? | ya | T |
| `(staf)/tppk/kasus/[id]/page.tsx:191` | Tutup kasus ini? | ya | K |
| `(staf)/poin/[enrollmentId]/page.tsx:213` | Batalkan catatan poin? | ya | T |
| `(staf)/poin/page.tsx:251` | Catat pelanggaran? | ya | K |
| `(staf)/poin/aturan/rules.tsx:164` | Aturan baru | tidak | E |
| `(staf)/poin/aturan/rules.tsx:241` | Ubah poin | tidak | E |
| `(staf)/poin/aturan/thresholds.tsx:133` | Ambang baru | tidak | E |

Kalau varian H (wajib mengetik nama) dipakai pada 3 tempat di atas, itu perubahan perilaku yang menambah ketukan pada aksi admin, bukan hanya tampilan. Brief mengatakan "Hapus" wajib ketik nama, padahal `CLAUDE.md` mencatat "aksi yang tampak seperti hapus tidak menghapus" (hampir semua di atas menonaktifkan/menutup, bukan menghapus). Hanya `Hapus ruang` (ujian) dan "Putuskan kios" yang mendekati penghapusan. Pertanyaan C11.

## 4. Selisih kasar dari kode terhadap aturan terukur brief bagian 5

Hanya yang bisa dibuktikan dari kode/dokumen. Ukuran nyata di layar milik qa.

| Aturan brief | Kode sekarang | Bukti |
|---|---|---|
| Kontrol 44 px | 44 px di bawah 1024 px; **36 px** (input, Select, DateInput) dan tombol 40 px mulai 1024 px (V8) | `button-styles.ts:10`; `CLAUDE.md` "Kontrol ramping di laptop (V8)" |
| Baris tabel 56-64 px, minimal 8 baris di 1440x900 | Bawaan 44 px (`h-11`), `dense` 36 px (`h-9`); UIX-02 menetapkan 44 px (P4 final) | `components/table.tsx:41-42`; `UIX-02-ui-modern.md` P4 |
| Padding kartu 20-24 px | 16 px (HP) dan 20 px (dari 1024) | `components/card-shell.ts` |
| Jarak antar kartu 16 / 20-24 px | 16 px di HP dan 24 px dari 1024 (`PageMain`) | `CLAUDE.md` PG/UIX-01 W1 |
| Teks isi desktop 13-15, mobile 14-16, kolom isian mobile >= 16 px | Isi laptop 14 px (`text-isi`), HP 15 px (`text-body`); kolom isian 15 px di HP (`components/field.tsx:77` `text-body`; kontrol polos `base.css:41`) | `packages/ui/src/base.css:7,41,53`, `components/field.tsx:77` |
| Font Inter | Plus Jakarta Sans, berkas lokal `packages/ui/fonts/plus-jakarta-sans-latin-wght-normal.woff2`, `apps/web/app/fonts.ts` | `design/ds/absah/tokens.json` `type.families.sans` |
| Judul bobot 700 | Sudah 700 (`display`, `h1`) dan 600 (`h2`); tidak ada 800 | `tokens.json` `type.groups`; grep `font-extrabold` kosong |
| Fokus: cincin hijau papan 2 px dengan celah | Sudah (token `focus`, `base.css`) | `CLAUDE.md` Aksesibilitas |
| Gerak: hanya `transform` dan `opacity`, 120-240 ms | Token gerak 120/200/320/600 ms; 320 dan 600 ms melebihi 240 | `tokens.json` `motion`; `CLAUDE.md` Gerak (UA1) |
| Anggaran JS awal layar guru 150 KB | Anggaran saat ini 330 kB gzip per halaman; dasar bersama React + Next ~240 kB; langkah `budget` gagal lokal sejak sebelum UIX-02 (73 dari 82) | `apps/web/scripts/budget.json`; `CLAUDE.md` U9b; `docs/fitur/UIX-02-verifikasi.md` bagian 8 P6 |
| Empat keadaan layar tiap halaman | Pola sudah ada (`EmptyState`, `LoadingState`, `ErrorState`, `Banner offline`); cakupan di semua 95 halaman belum diaudit | UIX-02 bagian 6 mencatat `/izin`, `/rekap` belum lengkap (tiket UI-KEADAAN-01) |
| Satu tombol utama per layar | Sudah aturan (hijau papan); stabilo hanya "ada yang belum beres" | `CLAUDE.md` Token dan gaya |

## 5. Hal yang tidak diperiksa

- Isi per rute (peran, empat keadaan, teks terpotong): milik qa dan R6.
- Apakah tiga gambar referensi cocok dengan tabel pola brief bagian 2.
- Status PR API #137 dan ketergantungan pin `absah-api` di `apps/web/package.json`.
- Apakah kios dan DUDI termasuk lingkup rombak (keputusan Surya).
