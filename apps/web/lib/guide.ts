/**
 * The how-to texts of the "Panduan pemakaian" pages. They live here, not in messages/id.ts, so that only the guide pages
 * download them. A staff topic is shown only to people whose menu has `menu`, so nobody reads about a page they cannot open;
 * guide.test.ts fails when a menu entry has no topic. When a button or menu is renamed, rename it here too.
 */
import type { GuideSection, GuideTopic } from '@absah/ui';
import { visibleMenu, type MenuContext, type VisibleGroup } from './nav-menu';
import { recipientGuideTip } from './tppk';

interface StaffTopic extends Omit<GuideTopic, 'key' | 'where' | 'href'> {
  /** The STAFF_MENU key this topic explains. */
  menu: string;
  /** Only for these people among those who see the menu entry. */
  only?: (ctx: MenuContext) => boolean;
  key?: string;
}

const START: readonly GuideTopic[] = [
  {
    key: 'masuk',
    title: 'Masuk dan keluar',
    summary: 'Cara membuka akun Anda dengan aman.',
    steps: [
      'Buka halaman Absah, lalu pilih "Guru dan staf".',
      'Isi email dan kata sandi. Ketuk "Tampilkan" bila ingin memeriksa tulisan kata sandi.',
      'Centang "Ingat saya di HP atau komputer ini" hanya di perangkat milik sendiri, lalu ketuk "Masuk".',
      'Selesai bekerja di komputer bersama? Buka akun Anda di bagian bawah menu, lalu pilih "Keluar".',
    ],
    tips: [
      'Belum punya akun? Minta tautan undangan dari admin sekolah, buka tautannya, lalu buat kata sandi (minimal 10 karakter).',
      'Lupa kata sandi? Hubungi admin sekolah. Admin akan meminta tautan sandi baru ke tim Absah.',
      'Salah berkali-kali membuat akun dikunci sementara. Tunggu sampai jam yang tertulis di tombol.',
    ],
  },
  {
    key: 'dua-langkah',
    title: 'Kode 6 angka untuk admin dan operator',
    summary: 'Kunci kedua supaya data siswa tetap aman.',
    steps: [
      'Pasang aplikasi Google Authenticator atau Authy di HP Anda.',
      'Saat diminta, isi kata sandi lalu ketuk "Lanjut".',
      'Tambahkan akun di aplikasi autentikator: ketuk "Buka di aplikasi autentikator" (di HP yang sama) atau ketik kunci yang tampil.',
      'Simpan kode cadangan di tempat aman. Tiap kode cadangan hanya bisa dipakai sekali.',
      'Ketik 6 angka dari aplikasi, lalu ketuk "Aktifkan".',
      'Setiap masuk berikutnya, buka aplikasi autentikator dan ketik 6 angka yang sedang tampil.',
    ],
    tips: ['Kode berganti setiap 30 detik. Bila selalu ditolak, pastikan jam di HP diatur otomatis.'],
  },
  {
    key: 'menu',
    title: 'Mencari halaman dan mengatur menu',
    summary: 'Temukan yang dibutuhkan tanpa menghafal letaknya.',
    steps: [
      'Di komputer, menu ada di sisi kiri. Di HP, buka lewat tombol "Menu".',
      'Ketik Ctrl+K (di Mac: Cmd+K) atau ketuk "Cari" untuk mencari halaman atau siswa.',
      'Buka "Atur menu" untuk menyematkan menu yang sering dipakai, membuat grup sendiri, atau menyembunyikan yang jarang dipakai.',
      'Punya akses di lebih dari satu sekolah? Ketuk nama sekolah untuk berpindah.',
    ],
    tips: ['Menu yang tampil mengikuti peran Anda dan fitur yang diaktifkan sekolah.', 'Tampilan terang atau gelap diubah dari menu akun.'],
  },
  {
    key: 'notif-hp',
    title: 'Menyalakan pemberitahuan di HP',
    summary: 'Diberi tahu saat ada yang perlu ditindaklanjuti.',
    where: 'Menu akun → Notifikasi di HP ini',
    href: '/pengaturan',
    steps: ['Ketuk "Aktifkan notifikasi di HP ini".', 'Pilih "Izinkan" saat HP bertanya.'],
    tips: ['Di iPhone, taruh dulu Absah di layar utama, lalu buka dari sana.'],
  },
];

const t = (menu: string, title: string, summary: string, steps: string[], tips?: string[], extra?: Pick<StaffTopic, 'only' | 'key'>): StaffTopic => ({
  menu,
  title,
  summary,
  steps,
  ...(tips ? { tips } : {}),
  ...extra,
});

const manages = (ctx: MenuContext) => ctx.hasRole('admin', 'operator');

const STAFF: readonly StaffTopic[] = [
  // Pengaturan awal comes first: nothing else works before it.
  t(
    'setup',
    'Menyiapkan sekolah pertama kali',
    'Enam langkah singkat sebelum Absah dipakai.',
    [
      'Isi Profil sekolah: nama, NPSN atau NSM, dan zona waktu.',
      'Pilih Jenjang. Fitur yang sesuai langsung tampil sebelum Anda menyimpan.',
      'Jawab apakah sekolah menerima Makan Bergizi Gratis.',
      'Pada langkah Data siswa, lanjutkan dulu; berkasnya diunggah setelah pengaturan selesai.',
      'Pilih apakah sekolah memakai scan kedatangan di gerbang.',
      'Undang operator, guru, dan staf, lalu ketuk "Selesai".',
    ],
    ['Setiap langkah tersimpan sendiri, jadi boleh dilanjutkan lain waktu.', 'Semua jawaban bisa diubah lagi di Pengaturan sekolah.'],
  ),
  t(
    'impor',
    'Memasukkan data siswa dari Dapodik atau EMIS',
    'Siswa dan rombel dibuat otomatis dari berkas Excel.',
    [
      'Unduh data siswa dalam bentuk Excel dari Dapodik (menu Peserta Didik) atau EMIS (menu Siswa).',
      'Pilih berkas .xlsx tersebut (maksimal 10 MB), lalu ketuk "Unggah dan periksa".',
      'Baca pratinjau: siswa baru, data yang berubah, calon keluar, dan yang ditolak.',
      'Bila sudah benar, ketuk "Terapkan". Bila belum, ketuk "Batal" dan perbaiki berkasnya.',
    ],
    ['Data lama tidak dihapus. Tidak ada yang berubah sebelum Anda menekan "Terapkan".'],
  ),
  t(
    'staf',
    'Mengundang guru dan staf',
    'Setiap orang punya akun sendiri sesuai perannya.',
    [
      'Ketuk "Undang staf".',
      'Isi nama, pilih dikirim lewat email atau WhatsApp, lalu pilih perannya.',
      'Salin tautan undangan yang muncul dan kirim ke orangnya. Tautan hanya tampil saat itu.',
      'Orang tersebut membuka tautan dan membuat kata sandi sendiri.',
      'Untuk mencabut hak seseorang, ketuk "Nonaktifkan" pada perannya. Riwayatnya tetap tersimpan.',
    ],
    ['Satu orang bisa punya beberapa peran; tiap peran ditulis satu baris.'],
    { only: manages },
  ),
  t('staf', 'Melihat daftar guru dan staf', 'Siapa saja yang punya akses, beserta perannya.', ['Cari dengan nama atau email.', 'Saring menurut peran atau status akses.'], ['Hanya admin yang mengundang orang baru.'], {
    only: (c) => !manages(c),
    key: 'staf-lihat',
  }),
  t(
    'siswa',
    'Mencari siswa dan mengisi nomor WhatsApp orang tua',
    'Nomor ini dipakai untuk kabar ke orang tua dan untuk masuk aplikasi.',
    [
      'Cari siswa dengan nama, NISN, atau NIPD.',
      'Ketuk "Kontak" pada baris siswa.',
      'Isi nomor WhatsApp ayah, ibu, atau wali (diawali 08 atau +628).',
      'Centang "Boleh masuk aplikasi" bila orang tua perlu melihat kehadiran anaknya, lalu ketuk "Simpan kontak".',
    ],
    ['Siswa yang pindah atau berhenti dipilih "Keluarkan". Datanya tidak dihapus, hanya tidak masuk daftar presensi lagi.'],
  ),
  t('rombel', 'Melihat rombel (kelas)', 'Daftar kelas pada tahun ajaran berjalan.', ['Cari nama rombel atau saring menurut tingkat kelas.', 'Rombel dibuat otomatis saat data siswa dimasukkan.', 'Wali kelas diatur di menu jadwal, tab "Wali kelas".']),
  t('mapel', 'Menambah mata pelajaran', 'Mapel dipakai di jadwal pelajaran.', ['Ketuk "Tambah mapel".', 'Isi nama dan kode mapel, lalu ketuk "Simpan".']),
  t(
    'jadwal',
    'Mengatur wali kelas dan jadwal',
    'Dari sini sistem tahu siapa mengisi presensi apa.',
    [
      'Tab "Wali kelas": pilih wali kelas untuk tiap rombel.',
      'Tab "Jam pelajaran": isi jam mulai dan selesai tiap hari. "Isi cepat" membantu mengisi Senin sampai Jumat sekaligus.',
      'Tab "Jadwal pelajaran": pilih rombel, ketuk kotak hari dan jam, lalu pilih mapel dan guru. Untuk pelajaran dobel, pilih juga "Sampai jam ke".',
      'Banyak jadwal? Pakai "Unggah Excel": unduh template, isi di Excel, unggah, periksa, lalu terapkan.',
    ],
    ['Bila ada bentrok (guru atau rombel dobel di jam yang sama), jadwal tidak disimpan dan penyebabnya ditampilkan.', 'Sekolah dengan presensi harian cukup mengisi wali kelas.'],
  ),
  t(
    'hari-ini',
    'Mengisi presensi kelas',
    'Catat siapa yang hadir. Cukup tandai yang tidak hadir.',
    [
      'Buka Presensi kelas. Sesi yang sedang berlangsung ada di paling atas; ketuk "Isi presensi".',
      'Ketuk "Semua hadir". Semua siswa yang belum diisi menjadi Hadir.',
      'Ketuk nama siswa yang tidak hadir, lalu pilih Telat, Izin, Sakit, atau Alpa.',
      'Ketuk "Periksa dan kirim", baca ringkasannya, lalu ketuk "Kirim presensi".',
    ],
    [
      'Tanpa sinyal tetap bisa: ketuk "Simpan presensi di HP". Terkirim otomatis saat sinyal kembali.',
      'Presensi masih bisa diubah sampai pukul 23.59 hari itu. Sesudahnya dikunci dan perlu koreksi.',
      'Siswa yang izinnya sudah disetujui terisi sendiri.',
    ],
  ),
  t(
    'dasbor',
    'Membaca pantauan sekolah',
    'Gambaran kehadiran seluruh sekolah hari ini.',
    [
      'Lihat angka masuk sekolah dan tidak hadir di bagian atas.',
      'Periksa "Sesi belum diisi" dan ketuk "Buka" untuk melihat sesinya.',
      'Setujui atau tolak izin yang menunggu.',
      'Periksa bagian "Perlu perhatian" bila ada.',
    ],
    ['Angka berasal dari presensi yang sudah dikirim, jadi bisa bertambah sepanjang hari.'],
  ),
  t(
    'gerbang',
    'Memantau kedatangan siswa',
    'Siapa sudah datang, terlambat, atau belum datang hari ini.',
    [
      'Buka Kedatangan siswa. Di atas ada jumlah yang sudah datang, terlambat, dan belum datang.',
      'Daftar "Siswa yang belum datang" dikelompokkan per rombel. Pilih "Perlu dicari" untuk yang tidak punya izin.',
      'Siswa tidak membawa kartu? Ketuk "Catat datang", pilih atau tulis alasannya, lalu ketuk "Simpan kedatangan".',
      'Buka "Papan per rombel" untuk layar angka yang diperbarui tiap 5 detik.',
    ],
    ['Daftar memuat ulang sendiri tiap 30 detik selama halaman terbuka.', 'Siswa terlambat ditulis dengan jam datang dan berapa menit terlambatnya.'],
  ),
  t(
    'gerbang',
    'Menyambungkan tablet untuk scan di gerbang',
    'Tablet di gerbang membaca kartu QR siswa saat datang dan pulang.',
    [
      'Di komputer, buka Kedatangan siswa → "Atur alat scan" → "Buat kode sambung".',
      'Di tablet, buka aplikasi Alat Scan Absah.',
      'Arahkan kamera tablet ke QR, atau ketik kode sambungnya. Beri nama, misalnya "Gerbang depan", lalu ketuk "Hubungkan".',
      'Siswa menunjukkan kartu ke kamera. Hijau berarti tepat waktu, kuning terlambat atau sudah tercatat, merah ditolak.',
      'Tablet hilang atau diganti? Ketuk "Putuskan" pada daftar alat scan.',
    ],
    ['Kode sambung hanya sekali pakai dan cepat kedaluwarsa.', 'Saat internet putus tablet tetap bisa scan; hasilnya terkirim sendiri nanti. Sambungkan ke internet setiap pagi.'],
    { only: manages, key: 'alat-scan' },
  ),
  t(
    'izin',
    'Mencatat dan menyetujui izin siswa',
    'Sakit atau izin, dengan atau tanpa surat.',
    [
      'Ketuk "Catat izin baru", pilih siswa, jenis (Sakit atau Izin), tanggal, dan alasan.',
      'Tambahkan foto surat bila ada (foto atau PDF, maksimal 5 MB), lalu ketuk "Simpan izin".',
      'Untuk izin dari orang tua yang menunggu, ketuk "Setujui" atau "Tolak".',
    ],
    ['Izin yang dicatat wali kelas langsung disetujui dan presensi siswa terisi otomatis.'],
  ),
  t('kegiatan', 'Mengelola kegiatan dan ekskul', 'Peserta, pembina, dan presensi kegiatan.', [
    'Admin atau wakasek mengetuk "Kegiatan baru", lalu memilih jenis, hari, dan pembina.',
    'Buka kegiatannya, cari siswa untuk ditambahkan, lalu ketuk "Simpan peserta".',
    'Pada hari kegiatan, ketuk "Presensi kegiatan hari ini".',
    'Rekap per bulan ada di halaman kegiatan, terpisah dari rekap kelas.',
  ]),
  t(
    'mbg',
    'Makan Bergizi Gratis',
    'Jumlah siswa hadir yang dikirim ke penanggung jawab (PIC).',
    ['Lihat jumlah hadir hari ini per rombel.', 'Lihat prakiraan porsi untuk tiga hari ke depan.', 'Admin mengisi jam batas, nama, dan WhatsApp PIC di bagian Pengaturan.', 'Presensi berubah setelah jam batas? Admin mengetuk "Hitung ulang dan kirim koreksi".'],
  ),
  t('rekap', 'Mengunduh rekap kehadiran', 'Rekap per rombel dan berkas untuk rapor.', [
    'Pilih periode: satu hari, rentang tanggal, atau semester.',
    'Ketuk nama rombel untuk melihat rincian per siswa.',
    'Ketuk judul kolom untuk mengurutkan, atau pakai kotak cari.',
    'Pilih semester, lalu unduh Excel untuk rapor atau "PDF arsip (tanda tangan)".',
    'Di halaman rombel tersedia juga "Rapor karakter (PDF)".',
  ]),
  t('jam-siswa', 'Melihat jam siswa', 'Kehadiran siswa pada tiap jam pelajaran.', ['Pilih rombel dan tanggal, atau geser dengan tombol panah.', 'Baca satu kolom untuk tiap jam; tanda "—" berarti bukan pelajaran siswa itu.', 'Ketuk "Alpa sebagian jam" untuk melihat siswa yang hadir lalu tidak ada di jam lain.', 'Ketuk "Jam 1" dan seterusnya untuk membuka sesinya.']),
  t('jurnal', 'Jurnal mengajar', 'Topik yang diajarkan di tiap jam.', ['Isi "Topik hari ini" saat mengirim presensi.', 'Buka Jurnal mengajar, pilih bulan. Wakasek, kepala sekolah, dan admin lalu mengetuk nama guru.', 'Topik terlewat? Ketuk "Tambah topik" pada jamnya sebelum sesi dikunci.', 'Ketuk "Unduh Excel" untuk berkas per guru.']),
  t('koreksi', 'Mengoreksi presensi yang sudah dikunci', 'Perubahan setelah lewat hari perlu persetujuan.', [
    'Buka sesi yang terkunci, ketuk "Ajukan koreksi".',
    'Ubah status siswanya dan tulis alasannya, lalu kirim.',
    'Wakasek atau kepala sekolah menyetujui atau menolak di menu koreksi. Guru yang mengajukan tidak bisa memutuskannya sendiri.',
    'Koreksi dari satu sesi tampil bersama: ketuk "Setujui semua", atau putuskan satu per satu. Saat menolak, tulis catatannya.',
  ]),
  t('laporan-guru', 'Melihat kehadiran guru', 'Rekap bulanan absen guru.', ['Pilih bulan, atau geser dengan tombol panah.', 'Ketuk judul kolom untuk mengurutkan, atau pilih "Ada tanpa catatan" untuk guru yang perlu ditanyakan.', 'Ketuk nama guru untuk melihat rincian per hari.'], ['"Tanpa catatan" belum tentu alpa. Tanyakan dulu ke gurunya.']),
  t('kebiasaan', 'Memantau jurnal 7 kebiasaan', 'Kebiasaan anak yang diisi siswa atau orang tua.', ['Pilih rombel.', 'Pindah minggu dengan "Minggu lalu" atau "Minggu depan".', 'Lihat jumlah hari yang diisi tiap siswa.']),
  t('poin', 'Mencatat poin pelanggaran dan prestasi', 'Catatan perilaku siswa beserta buktinya.', [
    'Cari siswanya, pilih aturan poin, dan tanggal kejadian.',
    'Tambahkan catatan atau bukti bila ada, lalu ketuk "Simpan". Untuk pelanggaran, Anda akan ditanya sekali lagi.',
    'Wali kelas, kepala sekolah, wakasek, dan admin bisa membuka poin satu siswa, termasuk jarak ke batas berikutnya.',
    'Wakasek atau admin mengatur daftar aturan dan batas poin di halaman aturan.',
  ]),
  t('tindak-lanjut', 'Menyelesaikan tugas tindak lanjut', 'Tugas yang muncul saat poin siswa melewati batas.', ['Buka daftar "Belum selesai". Siswa dengan poin paling berat ada di atas, dan tugasnya dikelompokkan per siswa.', 'Lakukan tindakannya, lalu ketuk "Selesaikan" dan tulis apa yang sudah dilakukan. Bila ada beberapa tugas untuk satu siswa, "Selesaikan semua" menutupnya sekaligus.', 'Tugas yang sudah ditutup ada di tab "Selesai".']),
  t('peringatan-dini', 'Mengenali siswa yang perlu perhatian', 'Daftar dari pola kehadiran, misalnya alpa berturut-turut.', ['Pilih rentang 7, 14, atau 30 hari.', 'Pilih satu pola (misalnya "Terlambat berulang"), cari nama siswa, atau ketuk judul kolom untuk mengurutkan.', 'Ketuk nama siswa untuk melihat poinnya, lalu hubungi siswa atau orang tuanya sesuai aturan sekolah.']),
  t('bk', 'Catatan BK', 'Catatan rahasia konseling.', ['Guru BK memilih siswa, tanggal, dan menulis catatan.', 'Bila perlu, pilih "Tindak lanjut direncanakan" dan tanggalnya, lalu simpan.', 'Tab "Perlu tindak lanjut" menampilkan yang paling mendesak di atas; yang lewat jadwal diberi tanda merah. Ketuk "Tandai tindak lanjut selesai" bila sudah dilakukan.'], ['Hanya guru BK dan admin yang bisa membaca. Isinya tidak dikirim ke orang tua.']),
  t('uks', 'Mencatat kunjungan UKS', 'Keluhan, tindakan, dan hasilnya.', ['Cari siswa, lalu tulis keluhannya atau ketuk keluhan yang sering, misalnya "Pusing".', 'Tulis tindakan bila ada, lalu pilih hasil: kembali ke kelas, istirahat di UKS, atau dipulangkan.', 'Ketuk "Simpan kunjungan".', 'Kunjungan hari lain dibuka lewat tanggal atau tombol panah di atas daftar.'], ['"Dipulangkan" ditanyakan dulu: sisa pelajaran ditandai sakit dan orang tua diberi tahu.', 'Siswa yang datang lebih dari sekali sehari diberi penanda "2 kali ke UKS".']),
  t('hafalan', 'Mencatat setoran hafalan', 'Setoran Al-Qur’an per siswa.', ['Cari siswa.', 'Pilih surah, ayat awal dan akhir; juz, nilai, dan catatan boleh kosong.', 'Ketuk "Simpan setoran".']),
  t('tamu', 'Buku tamu', 'Tamu yang datang dan pulang.', ['Tamu mengisi sendiri lewat tombol "Tamu" di tablet gerbang.', 'Buka Buku tamu untuk melihat siapa yang masih di sekolah, berapa lama, dan menemui siapa. Pilih "Masih di sekolah" untuk menyaringnya.', 'Saat tamu pulang, ketuk "Tandai keluar". Tamu hari-hari lalu yang belum ditandai keluar diberi tanda merah.', 'Pindah hari dengan tombol panah atau pilih tanggal.']),
  t('penjemputan', 'Mengatur penjemputan siswa', 'Hanya orang yang disetujui yang boleh menjemput.', [
    'Setujui atau tolak penjemput baru yang diajukan orang tua (periksa fotonya).',
    'Bila ada penjemput tidak terdaftar menunggu di gerbang, ketuk "Izinkan pulang" atau "Tolak".',
    'Lihat daftar siswa yang sudah dijemput hari ini.',
  ]),
  t('absen-guru', 'Absen guru', 'Absen datang dan pulang untuk guru.', ['Saat tiba, ketuk "Absen masuk".', 'Saat pulang, ketuk "Absen pulang".'], ['Tombol tidak muncul pada hari libur.']),
  t('izin-guru', 'Izin guru', 'Mengajukan atau memutuskan izin guru.', ['Ketuk "Ajukan izin", pilih jenis, tanggal mulai dan selesai, lalu tulis alasan.', 'Ketuk "Kirim izin" dan tunggu keputusan. Izin yang belum lewat bisa dibatalkan.', 'Wakasek, kepala sekolah, atau admin menyetujui dengan satu ketukan, atau menolak dengan catatan.']),
  t('pengganti', 'Menunjuk guru pengganti', 'Isi jam yang gurunya sedang izin.', ['Pilih tanggal, atau pindah hari dengan tombol panah.', 'Pada jam yang belum ada pengganti, ketuk "Pilih pengganti".', 'Guru yang paling cocok ada di atas. Ketuk "Tugaskan" pada guru yang dipilih.']),
  t('pkl', 'Mengelola PKL', 'Penempatan, absen, jurnal, dan nilai PKL.', [
    'Daftarkan Tempat PKL (DUDI): alamat, titik lokasi dari Google Maps, dan jam kerja.',
    'Ketuk "Tempatkan siswa": pilih tempat, siswa, periode, dan guru pembimbing.',
    'Guru pembimbing memeriksa absen yang janggal di "Tinjauan kehadiran" dan jurnal di "Jurnal siswa".',
    'Hasil penilaian dari tempat PKL bisa diunduh.',
    'Di halaman PKL, pilih "Berjalan", "Akan datang", "Selesai", atau "Batal", dan cari siswa atau tempat PKL. Ketuk "Ubah" untuk tanggal selesai dan pembimbing industri.',
  ]),
  t(
    'tppk',
    'Menangani pengaduan',
    'Dugaan pelanggaran dan kasusnya, hanya untuk penerima pengaduan.',
    ['Buka "Laporan baru", lalu pilih satu laporan untuk membaca ceritanya.', 'Tulis "Ringkasan kasus", lalu ketuk "Buat kasus".', 'Catat tiap langkah penanganan di kasus itu.', 'Selesai ditangani? Pilih "Tutup kasus".'],
    ['Setiap kali laporan dibuka, sistem mencatatnya. Jangan membagikan isinya kepada yang bukan penerima.'],
  ),
  t(
    'tppk-tim',
    'Menunjuk penerima pengaduan',
    'Siapa yang menerima dan menangani pengaduan.',
    ['Centang guru atau staf yang menerima pengaduan, lalu ketuk "Simpan penerima".', 'Pastikan tiap penerima punya nomor WhatsApp agar mendapat pemberitahuan.', 'Cetak poster kode QR dan tempel di tempat yang mudah dilihat siswa.'],
    [recipientGuideTip()],
  ),
  t('penghubung', 'Buku penghubung', 'Pesan antara sekolah dan orang tua.', ['Ketuk "Tulis ke orang tua" dan cari siswa yang Anda ajar.', 'Tulis pesan, lalu kirim.', 'Salah kirim? Gunakan "Tarik pesan".']),
  t('ujian', 'Menyelenggarakan ujian', 'Syarat ikut ujian, ruang, dan daftar hadir.', [
    'Wakasek atau admin membuat ujian beserta syaratnya (kehadiran dan tagihan).',
    'Atur ruang, pengawas, dan isi ruang dengan rombel.',
    'Pengawas membuka ruangnya, lalu memindai kartu siswa atau mengetuk "Catat hadir".',
  ]),
  t('tagihan-siswa', 'Tagihan siswa', 'SPP dan biaya lain beserta pembayarannya.', ['Bendahara atau admin membuat jenis tagihan.', 'Ketuk "Terbitkan tagihan": pilih jenis, periode, dan rombel atau angkatan.', 'Pantau yang belum lunas di daftar tagihan dan "Rekap pembayaran".'], ['Menerbitkan ulang periode yang sama tidak membuat tagihan ganda.']),
  t('notifikasi', 'Memantau pesan WhatsApp', 'Apakah kabar ke orang tua sampai.', ['Lihat jumlah pesan hari ini.', 'Periksa "Gagal terkirim" beserta alasannya.', 'Untuk hal penting yang gagal, telepon orang tuanya.']),
  t('tagihan', 'Tagihan Absah', 'Biaya langganan sekolah.', ['Buka tagihan untuk melihat rinciannya.', 'Admin membayar lewat Virtual Account atau QRIS.']),
  t('ekspor-data', 'Mengunduh seluruh data sekolah', 'Salinan semua data dalam satu berkas ZIP.', ['Ketuk "Siapkan berkas".', 'Tunggu sampai statusnya siap, lalu ketuk "Unduh".'], ['Berkas berisi data semua siswa. Simpan di tempat aman dan jangan dibagikan sembarangan.']),
  t('integrasi', 'Menghubungkan aplikasi lain', 'Untuk dinas atau aplikasi sekolah lain. Biasanya dikerjakan tenaga IT.', ['Buat "Kunci API" dan serahkan ke pengelola aplikasi tujuan.', 'Tambahkan webhook bila aplikasi itu perlu diberi kabar otomatis.', 'Cabut kunci yang tidak dipakai lagi.']),
];

/** The staff guide for this person: the basics, then one topic for each page in their menu, in menu order. */
export function staffGuide(ctx: MenuContext): GuideSection[] {
  const menu: VisibleGroup[] = visibleMenu(ctx);
  const items = menu.flatMap((g) => g.items);
  const topics: GuideTopic[] = STAFF.flatMap((topic) => {
    const item = items.find((i) => i.key === topic.menu);
    if (!item || (topic.only && !topic.only(ctx))) return [];
    const { menu: key, only: _only, ...rest } = topic;
    return [{ ...rest, key: topic.key ?? key, where: `Menu ${item.label}`, href: item.href }];
  });
  return [
    { key: 'mulai', title: 'Mulai di sini', topics: START },
    { key: 'tugas', title: 'Tugas Anda', topics },
  ].filter((s) => s.topics.length > 0);
}

/** Menu entries a staff topic exists for. */
export const GUIDED_MENU_KEYS: ReadonlySet<string> = new Set(STAFF.map((s) => s.menu));

export interface PortalGuideInput {
  parent: boolean;
  /** Whether the school switched a feature on. */
  on: (cap: 'pkl.enabled' | 'portal.liaison' | 'exam.enabled' | 'student.billing' | 'gate.pickup' | 'religious.memorization' | 'habits.kaih') => boolean;
}

/** Parents and students: only what their school switched on and their role can open. */
export function portalGuide({ parent, on }: PortalGuideInput): GuideSection[] {
  const start: GuideTopic[] = [
    {
      key: 'masuk',
      title: 'Masuk ke aplikasi',
      summary: 'Memakai nomor WhatsApp, tanpa kata sandi.',
      steps: parent
        ? ['Buka Absah, pilih "Orang tua".', 'Ketik nomor WhatsApp yang didaftarkan ke sekolah, lalu ketuk "Kirim kode".', 'Ketik 6 angka yang masuk ke WhatsApp.']
        : ['Buka tautan atau kode QR dari wali kelas.', 'Cukup sekali; kartu digital tersimpan di HP.'],
      tips: ['Jangan bagikan kode 6 angka kepada siapa pun.', 'Nomor ganti atau kode tidak masuk? Hubungi wali kelas.'],
    },
    {
      key: 'pasang',
      title: 'Menaruh Absah di layar utama HP',
      summary: 'Supaya dibuka seperti aplikasi biasa.',
      steps: ['Android (Chrome): ketuk tombol titik tiga, lalu "Tambahkan ke layar utama".', 'iPhone (Safari): ketuk tombol Bagikan, lalu "Tambah ke Layar Utama".'],
    },
  ];
  const daily: GuideTopic[] = [
    {
      key: 'kehadiran',
      title: parent ? 'Melihat kehadiran anak' : 'Melihat kehadiran saya',
      summary: 'Status hari ini dan riwayatnya.',
      href: '/portal',
      steps: parent
        ? ['Buka beranda.', 'Punya lebih dari satu anak? Pilih namanya di "Pilih anak".', 'Lihat status hari ini, lalu pilih rentang riwayat.']
        : ['Buka beranda.', 'Lihat status hari ini, lalu pilih rentang riwayat.'],
    },
    {
      key: 'kartu',
      title: 'Memakai kartu QR di HP',
      summary: 'Kartu untuk scan saat datang dan pulang.',
      href: '/portal',
      steps: ['Di beranda, ketuk "Aktifkan kartu di HP ini".', 'Di gerbang, tunjukkan kartunya ke tablet scan.', 'Naikkan kecerahan layar bila sulit terbaca.'],
      tips: ['Kartu hanya aktif di satu HP. Mengaktifkan di HP lain mematikan yang lama.', 'Kartu tetap tampil tanpa internet, sampai tanggal yang tertulis di bawahnya.'],
    },
  ];
  const add = (show: boolean, topic: GuideTopic) => {
    if (show) daily.push(topic);
  };
  add(parent, { key: 'izin', title: 'Mengajukan izin anak', summary: 'Saat anak sakit atau berhalangan.', steps: ['Buka tautan di pesan WhatsApp dari sekolah.', 'Pilih Sakit atau Izin, isi tanggal dan alasan.', 'Ketuk "Kirim ke wali kelas", lalu tunggu persetujuan.'], tips: ['Satu tautan hanya untuk satu izin. Selebihnya hubungi wali kelas.'] });
  add(parent, { key: 'pesan', title: 'Memilih pesan WhatsApp', summary: 'Atur kabar apa yang ingin diterima.', href: '/portal/preferensi', steps: ['Buka "Pesan WhatsApp".', 'Centang yang ingin diterima, lalu ketuk "Simpan".'], tips: ['Pesan keselamatan dan kode masuk selalu dikirim.'] });
  add(parent && on('gate.pickup'), { key: 'penjemput', title: 'Mendaftarkan penjemput', summary: 'Siapa saja yang boleh menjemput anak.', href: '/portal/penjemput', steps: ['Buka "Penjemput anak", lalu "Tambah penjemput".', 'Isi nama, hubungan, nomor WhatsApp, dan foto wajahnya.', 'Ketuk "Kirim untuk disetujui" dan tunggu wali kelas.'] });
  add(on('portal.liaison') && parent, { key: 'penghubung', title: 'Mengirim pesan ke guru', summary: 'Lewat buku penghubung.', href: '/portal/penghubung', steps: ['Buka "Buku penghubung", pilih anak.', 'Tulis pesan, lalu ketuk "Kirim".'], tips: ['Balasan mengikuti jam layanan sekolah.'] });
  add(on('habits.kaih'), { key: 'kebiasaan', title: 'Mengisi 7 Kebiasaan Anak Indonesia Hebat', summary: 'Jurnal kebiasaan harian.', href: '/portal/kebiasaan', steps: ['Buka menu 7 Kebiasaan.', 'Centang kebiasaan yang dilakukan, lalu ketuk "Simpan".'], tips: ['Sekolah menentukan siapa yang mengisi: siswa atau orang tua. Hari lama tidak bisa diubah.'] });
  add(on('religious.memorization'), { key: 'hafalan', title: 'Melihat setoran hafalan', summary: 'Riwayat hafalan dan nilainya.', href: '/portal/hafalan', steps: ['Buka "Hafalan Al-Qur’an".', 'Lihat surah, ayat, dan nilai tiap setoran.'] });
  add(on('exam.enabled'), { key: 'ujian', title: 'Kartu ujian', summary: 'Ruang, tempat duduk, dan syarat ujian.', href: '/portal/ujian', steps: ['Buka "Kartu ujian".', 'Bila tertulis belum boleh ujian, baca alasannya dan hubungi sekolah.', 'Pada hari ujian, tunjukkan kartu ke pengawas.'], tips: ['Aktifkan dulu kartu di beranda pada HP yang sama.'] });
  add(on('student.billing'), { key: 'tagihan', title: 'Membayar tagihan sekolah', summary: 'Lewat Virtual Account atau QRIS.', href: '/portal/tagihan', steps: ['Buka "Tagihan sekolah".', 'Pilih "Bayar lewat Virtual Account" atau "Bayar lewat QRIS".', 'Bayar sebelum batas waktu yang tertulis. Status berubah sendiri setelah uang diterima.'] });
  add(!parent && on('pkl.enabled'), { key: 'pkl', title: 'Absen dan jurnal PKL', summary: 'Selama magang di tempat PKL.', href: '/portal/pkl', steps: ['Saat tiba, ketuk "Absen datang sekarang" dan izinkan lokasi.', 'Saat selesai, ketuk "Absen pulang".', 'Isi "Jurnal hari ini", lalu ketuk "Kirim jurnal".'], tips: ['Lokasi hanya dibaca saat tombol ditekan.'] });
  return [
    { key: 'mulai', title: 'Mulai di sini', topics: start },
    { key: 'tugas', title: parent ? 'Untuk orang tua' : 'Untuk siswa', topics: daily },
  ];
}

/** The industry supervisor has three pages; no menu or capability to filter on. */
export function industryGuide(): GuideSection[] {
  return [
    {
      key: 'tugas',
      title: 'Untuk pembimbing industri',
      topics: [
        { key: 'masuk', title: 'Masuk', summary: 'Memakai nomor WhatsApp, tanpa kata sandi.', steps: ['Buka tautan dari pesan WhatsApp sekolah.', 'Ketik nomor WhatsApp Anda, lalu kode 6 angka yang masuk.'] },
        { key: 'kehadiran', title: 'Mengonfirmasi kehadiran siswa', summary: 'Setiap hari kerja.', href: '/dudi', steps: ['Periksa daftar siswa dan jam datangnya.', 'Bila benar, ketuk tombol "Konfirmasi … siswa hadir".', 'Bila tidak benar, ketuk "Sanggah" pada nama siswa dan tulis alasannya.'], tips: ['Absen yang tidak disanggah dalam 24 jam dianggap benar.'] },
        { key: 'jurnal', title: 'Memeriksa jurnal siswa', summary: 'Catatan kegiatan harian siswa.', href: '/dudi/jurnal', steps: ['Baca jurnal dan lampirannya.', 'Ketuk "Setujui", atau "Minta revisi" dan tulis yang perlu diperbaiki.'] },
        { key: 'nilai', title: 'Mengisi penilaian', summary: 'Nilai akhir dari tempat PKL.', href: '/dudi/penilaian', steps: ['Pilih nama siswa.', 'Isi angka 0 sampai 100 untuk tiap aspek, lalu simpan.'], tips: ['Formulir hanya bisa diisi pada masa yang ditentukan sekolah.'] },
      ],
    },
  ];
}

export const GLOSSARY: readonly (readonly [string, string])[] = [
  ['Rombel', 'Rombongan belajar: satu kelompok kelas, misalnya VII A.'],
  ['Sesi', 'Satu kali presensi: satu jam pelajaran, atau satu hari untuk presensi harian.'],
  ['Alat scan', 'Tablet atau HP di gerbang yang membaca kartu QR siswa.'],
  ['Alpa', 'Tidak hadir tanpa kabar.'],
  ['Koreksi', 'Permintaan mengubah presensi yang sudah dikunci.'],
  ['Dapodik / EMIS', 'Sumber data siswa resmi: Dapodik untuk sekolah, EMIS untuk madrasah.'],
  ['Wakasek, Kepsek, Piket', 'Wakil kepala sekolah, kepala sekolah, dan guru yang sedang bertugas jaga.'],
  ['PKL / DUDI', 'Praktik Kerja Lapangan (magang) dan tempat usaha atau industri penerimanya.'],
  ['BK / UKS', 'Bimbingan Konseling dan Usaha Kesehatan Sekolah.'],
  ['Pokja', 'Kelompok Kerja Budaya Sekolah Aman dan Nyaman, dibentuk pemerintah daerah.'],
  ['PIC', 'Orang yang bertanggung jawab menerima kabar.'],
];
