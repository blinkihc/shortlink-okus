# Keamanan Osela · PRD-08–12

**D3 · Draf 1 Januari 2027.** Di luar [acuan F0-08](#f0-08--akses-akun), pengamanan tambahan dan angka D3 adalah **usulan, BELUM DIPUTUSKAN**. [PRD](PRD.md) menentukan batas peran. [API](API.md) menentukan hasil yang perlu direncanakan di D4. Ini tinjauan [kode 14286ff](https://github.com/blinkihc/shortlink-okus/tree/14286ff19b528b49d3744d6eaa2ee80888b6db0e), tanpa pemeriksaan akun atau konfigurasi produksi.

## Batas kepercayaan

| Pelaku | Hak yang diusulkan |
|---|---|
| Pengunjung dan tamu | Mengajukan pemulihan publik, membuka kode sesuai status dan PIN, memakai Studio dan jatah tamu lama. Penanda tamu tidak memberi hak fitur pemilik. |
| Akun dalam aktivasi awal | Tetap di alur aktivasi. Jangan membuka pengelolaan, laporan atau pemulihan lewat sesi ini. |
| Member atau admin dengan sesi penuh | Mengubah, memulihkan, melihat statistik, menjadwalkan dan membuat kampanye **hanya atas data sendiri**. Hak admin lama tidak diwariskan ke fitur baru. |
| Pengiriman email | Hanya menerima alamat uji yang diizinkan dan isi pesan yang diperlukan. Tidak mendapat akses ke basis data, daftar akun atau sesi. |

[server/db.ts](../server/db.ts) memiliki `linkFilter` dengan cakupan luas bagi admin dan laporan lama dengan pilihan menyeluruh. Jangan pakai cabang tersebut untuk data baru. Periksa pemilik pada setiap baca dan tulis, termasuk riwayat, anak kampanye, pratinjau dan pencarian hasil. Jangan memperluas daftar, ekspor atau log lama dengan data privat baru. Uji akun A, B dan admin terhadap objek sendiri dan objek akun lain.

## F0-08 · Akses akun

**Acuan cabang uji, 2 Januari 2027.** Ikuti [sumber status, perubahan dan bukti](DATABASE.md#f0-08--status-akun). Pisahkan keputusan akses dari bukti identitas. Tetap periksa kredensial, peran, pemilik, asal permintaan, versi dan masa berlaku sesuai jalur yang digunakan.

| Status dari server | Masuk biasa, sesi dan hak lama | Lupa password dan fitur pemilik baru |
|---|---|---|
| `active` | Lanjutkan pemeriksaan biasa. Status saja tidak memberi akses. | Periksa syarat masing-masing fitur. |
| `inactive` | Tolak, termasuk aktivasi, sesi lama dan klaim tamu. | Tolak. |
| `unknown` dengan `legacy_login=1` | Pertahankan hanya hak yang tadinya lolos, termasuk sesi yang masih sah dan ganti sandi biasa dengan bukti yang dipersyaratkan. | Tolak. |
| `unknown` dengan `legacy_login=0` | Tolak akses biasa. | Tolak. |
| Akun hilang, nilai rusak atau pemeriksaan gagal | Tolak akses privat, tanpa beralih ke tamu. | Jangan terbitkan atau konsumsi bukti. |

**Aktivasi awal terpisah.** Untuk admin lokal bawaan tanpa sandi berstatus `unknown`, versi 0, tetap wajib bukti operator yang cocok, belum dipakai dan belum kedaluwarsa. Sesi terbatas hanya untuk menyelesaikan aktivasi. Periksa lagi saat menyimpan. Konsumsi bukti, simpan sandi, tetapkan `active`, nolkan pengecualian dan naikkan versi tepat sekali dalam satu transaksi. Tolak pengulangan. Perubahan status umum tidak boleh menggantikan aktivasi awal admin. Login biasa, ganti sandi biasa dan pemulihan tidak mengubah status.

**Tempat pemeriksaan pada [server e4ffd01](https://github.com/blinkihc/shortlink-okus/blob/e4ffd01fa034efe887094d153c73d3427c1f8088/server/index.ts).** Periksa saat login, sesudah verifikasi sebelum klaim otomatis atau penerbitan sesi, serta saat membaca sesi cookie dan Bearer termasuk format lama. Baca ulang dari basis data pada setiap akses privat. Periksa status dan versi di transaksi penulisan termasuk klaim manual, pengaturan sandi dan mutasi admin. Terapkan juga pada akses [tautan dan statistik](../server/db.ts). Jangan ubah tujuan, pemilik atau status tautan publik karena status akun.

**Kelayakan pemulihan.** Wajib `active`, penyedia `local`, tanpa `google_id`, sandi lokal sudah disetel, tidak dalam aktivasi, dan bukti kendali kotak untuk ID serta alamat terkini. Di cabang uji gunakan daftar terisolasi yang dikendalikan pembuat data. Tanpa bukti yang cocok, tahan. Jangan menerima status atau bukti kendali dari klien. Verifikasi saat permintaan, sebelum pengiriman dan saat Simpan dalam transaksi. Perubahan alamat, kendali kotak atau metode masuk membatalkan bukti lama dan menaikkan versi seperti perubahan status. Periksa versi meski akun sudah aktif kembali.

**Verifikasi Full yang masih wajib.** Uji setiap baris tabel dengan sandi benar dan salah, dua pemilik, admin dan tamu. Uji sesi lama serta baru, aktivasi kedaluwarsa, perubahan saat login atau Simpan berlangsung, masukan status palsu, kegagalan baca dan migrasi ulang. Pastikan permintaan yang ditolak tidak menaikkan hak, mengklaim tautan, mengirim surat, menerbitkan token atau mengubah data akun. Untuk PRD-08 bandingkan respons publik dan waktu pada alamat sah dengan seluruh status. Jadikan kegagalan sebagai penahan tahap terkait.

Rujukan untuk [pemeriksaan izin tiap permintaan](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) dan [pemulihan tanpa membocorkan akun](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html). Pengecualian akun lama merupakan keputusan khusus Osela.

## PRD-08 · Pemulihan akun

### Kelayakan dan batas email

[server/index.ts](../server/index.ts) memisahkan akun bersandi dari aktivasi awal, menonaktifkan jalur masuk Google dan menerima sandi baru mulai enam karakter pada pendaftaran serta pengaturan sandi. Skema `users` yang dibaca tidak mencantumkan penanda akun nonaktif. Untuk cabang uji berlaku [F0-08](#f0-08--akses-akun). Jangan menyamakan `links.is_active` dengan status akun.

Pemulihan layak hanya bila identitas lokal bersandi, status aktif terbukti dan alamat pemulihan benar-benar milik akun. Periksa saat permintaan dan Simpan. Akun tidak dikenal, status meragukan, tanpa sandi, nonaktif dan khusus Google tidak mendapat token. Jangan mengubah penyedia identitas, peran, email atau status aktif. Untuk identitas campuran tahan sampai aturan pemetaan jelas. F0 perlu memeriksa kendali alamat admin dan jalur pemulihan darurat secara terpisah, tanpa mengubah alamat admin. Jangan mengandalkan alamat bawaan sebagai bukti penerimaan surat.

| Kendali | Usulan awal untuk simulasi terisolasi |
|---|---|
| Masa berlaku | 15 menit sejak terbit menurut server. Tepat batas sudah tidak berlaku. |
| Kirim ulang | 60 detik antarpermintaan yang diproses per alamat normal. Tombol dan balasan netral memakai durasi tetap. |
| Permintaan | Maksimum 3 per alamat dalam 1 jam bergulir dan 20 per sumber dalam 1 jam. Hitung juga alamat tak dikenal. Pakai pembatas bersama lintas proses. |
| Percobaan menyimpan | Maksimum 10 percobaan per sumber dalam 15 menit. Pembatasan sementara tanpa mengunci login akun. |
| Kotak uji | Hanya penampung lokal terisolasi dan daftar penerima fiktif. Usulan maksimal 30 pesan per jam dan 100 per 24 jam untuk seluruh lingkungan, termasuk pemberitahuan sukses. Saat habis, hentikan pengiriman. Tidak ada pengalihan ke email sungguhan. |
| Layanan nyata | Pengiriman **mati**. Penyedia, batas harian, laju, biaya, domain pengirim, autentikasi pengirim, pantulan surat dan keterkiriman admin belum diketahui. Jangan menyebut angka simulasi sebagai kuota penyedia. |

Samarkan alamat normal dan sumber memakai sidik berkunci terpisah untuk pembatas sementara. Jangan simpan alamat jaringan mentah. Hanya percaya alamat asal yang disediakan perantara tepercaya dan sudah dikonfigurasi. Bila tidak tersedia, gunakan batas global konservatif dan tandai keterbatasan. Pengumpulan pengenal tambahan di lingkungan nyata menunggu keputusan privasi. Di D4 gunakan sumber fiktif.

### Dari permintaan sampai masuk kembali

1. Validasi format. Terapkan batas sebelum menerbitkan bukti. Alamat sah selalu memperoleh balasan netral sesuai [API](API.md), dengan bentuk, ukuran, jeda dan perilaku waktu yang sebanding. Pisahkan waktu pengiriman dari jawaban. Jangan bocorkan hasil pencarian lewat header atau jatah tersisa. Tidak mengubah sandi, sesi atau status akun saat meminta.
2. Buat token acak 32 byte dengan generator aman bawaan yang ditinjau saat implementasi. Simpan sidik saja. Permintaan baru yang lolos mengganti yang lama secara atomik. Dua permintaan bersamaan mengikuti urutan penyimpanan server. Tolak penerbitan kedua selama jeda. Antaran terlambat tidak menghidupkan token lama.
3. Gunakan alamat dasar HTTPS yang diizinkan untuk lingkungan itu. Jangan membentuk alamat dari header pengunjung. Isi pesan sesuai D2, termasuk masa berlaku aktual. Usulan pengiriman uji memakai antrean terbatas di memori setelah transaksi. Periksa permintaan masih berlaku sebelum kirim. Bila antrean gagal, cabut permintaan itu saja. Bila proses mati, pengguna dapat meminta ulang setelah jeda. Hindari pengiriman ulang otomatis dan pelacakan klik.
4. Halaman reset mandiri mengambil token dari fragmen lalu segera membersihkan alamat. Tanpa pelacak, konten pihak ketiga, simpanan luring atau rujukan keluar. Gunakan `Referrer-Policy: no-referrer`. Jangan mengonsumsi token saat GET, pratinjau atau pemindaian email. Hanya kirim di badan POST melalui HTTPS. Bersihkan isian dan token setelah selesai atau meninggalkan alur. Saat jaringan gagal, bersihkan sandi dan minta pengisian ulang.
5. Usulan sandi lokal baru 15–128 karakter Unicode, mendukung spasi, tempel dan pengelola sandi. Jangan memangkas atau memotong diam-diam. Cocokkan dua isian, tolak sandi lama serta sandi umum dari daftar lokal. Gunakan fungsi hash sandi aplikasi dengan parameter yang ditinjau. Samakan kebijakan pembuatan dan perubahan sandi sebelum aktivasi. Login lama tetap memeriksa sandi yang sah, tanpa memaksa pemulihan massal.
6. Satu transaksi sesuai [DATABASE](DATABASE.md) untuk konsumsi, penggantian dan kenaikan versi sesi. Pemeriksaan setelah transaksi harus menolak bukti yang sama, sandi lama dan semua sesi lama. Jangan masuk otomatis. Usulan pemberitahuan keberhasilan tanpa sandi atau token memakai kotak uji yang sama. Kegagalan pemberitahuan tidak menggagalkan penggantian yang telah tersimpan.

Dasar rancangan [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) dan [NIST SP 800-63B bagian kata sandi](https://pages.nist.gov/800-63-4/sp800-63b.html#passwords). Angka kapasitas, jeda dan masa berlaku di atas adalah perkiraan rancangan Osela.

### Sesi, permintaan lintas situs dan kegagalan

- Saat ini server membaca cookie dan Bearer, termasuk format member lama. [useAuthStore](../src/stores/useAuthStore.ts) juga menyimpan token di peramban. Menghapus cookie satu perangkat tidak cukup. Usulan masukkan versi akun ke sesi baru dan cocokkan dengan basis data pada **semua** jalur terlindungi, termasuk admin, klaim tamu, pengaturan sandi, analitik dan API lama. Token tanpa versi hanya mengikuti aturan kompatibilitas lama saat versi akun masih 0. Jangan beralih ke bukti lain ketika bukti utama ditolak.
- Saat login berjalan bersamaan dengan reset, ikat penerbitan sesi ke hash dan versi yang benar-benar diperiksa. Bila berubah, ulangi autentikasi. Sebelum tulisan privat disimpan pastikan sesi belum dicabut. Gangguan pemeriksaan versi menutup akses. Pada sesi putus, kosongkan data layar, cache privat, hasil QR dan status sementara di semua tab yang menerima perubahan. Periksa ulang saat tab kembali aktif. Jangan menyimpan token pemulihan di penyimpanan peramban.
- Server saat ini memantulkan asal permintaan pada konfigurasi CORS. Usulan batasi asal ke daftar tepercaya per lingkungan. Lindungi mutasi berbasis cookie dari permintaan lintas situs dengan validasi asal dan bukti antarpemalsuan. Cookie sesi hanya untuk host aplikasi, HTTPS dan tidak bisa dibaca skrip. Jangan menambahkan domain lama sebagai asal privat hanya karena ia mengalihkan tautan publik.
- Pastikan konfigurasi penandatanganan sesi terpisah per lingkungan dan tidak memakai nilai bawaan. Jangan menyalin rahasia ke klien, dokumentasi atau bukti. Sebelum domain lama digunakan ulang, periksa sesi dan sisa data lokal yang masih dapat memberi akses.

## PRD-09 · Tujuan dan pemulihan riwayat

[Formulir](../src/components/shortener/destination.ts) memeriksa alamat lebih ketat daripada pemeriksaan awalan `http` di server. Satukan validasi di server untuk buat, ubah, pulihkan dan kampanye. Usulan hanya URL absolut HTTP atau HTTPS dengan host sah. Tolak kredensial tertanam, karakter kontrol dan putaran ke kode sendiri termasuk melalui domain lama. Tampilkan hasil normalisasi lengkap untuk ditinjau, jaga parameter dan fragmen sah. Jangan mengambil isi tujuan dari server untuk membuat pratinjau.

Riwayat dapat memuat alamat sensitif. Tampilkan sebagai teks aman khusus pemilik, tanpa PIN atau token tamu. Jangan memasukkan alamat ke log, ekspor umum, pemberitahuan atau analitik. Periksa kepemilikan tautan dan entri secara bersamaan serta versi sebelum perubahan. Jika gagal, tidak boleh ada perubahan tujuan ataupun riwayat sebagian.

## PRD-10 · Angka yang dapat dipercaya

Jalur ditentukan server, bukan kolom dari peramban. Untuk PIN usulkan bukti acak terikat kode dan jalur, berlaku 5 menit, satu keberhasilan. Batasi kesalahan PIN per sumber dan kode, usulan 5 dalam 5 menit. Jangan simpan PIN dalam bukti, alamat, log atau tangkapan layar. Muat ulang untuk bukti yang sudah tidak berlaku. Akses gagal tidak mencatat kunjungan. Jangan tambahkan pelacakan individu untuk menebak sumber QR lama. Kembalikan hanya agregat dan waktu perubahan kepada pemilik. Data tidak lengkap mengikuti penanda di API.

## PRD-11 · Akses dan waktu

Periksa syarat akses sebelum menyajikan PIN dan sekali lagi dalam transaksi pengalihan. Uji pergantian status saat formulir PIN terbuka. Jika waktu server atau status tidak dapat dipercaya, tahan pengalihan. Halaman tertutup tidak membawa tujuan, metadata pratinjau, PIN, nama pemilik atau hitungan. Jangan izinkan cache, gambar lama atau tautan QR melewati aturan. Jeda hanya mengatur kunjungan berikutnya, tidak menarik alamat yang pernah diterima pengunjung.

## PRD-12 · Kepemilikan kelompok

Kunci percobaan ulang tidak menggantikan sesi. Batasi pada pemilik, cocokkan isi permintaan dan pastikan seluruh kode masih sah untuk pemilik yang sama. Tolak ID campuran. Jangan izinkan label bebas mengubah jalur laporan. Batasi hasil pada pilihan yang diizinkan. Saat izin berubah, hentikan pembacaan hasil dan unduhan. Jangan memasukkan alamat tujuan ke analitik per label.

## Bukti dan batas berhenti untuk D4

Catat revisi, lingkungan terpisah, waktu acuan, peran fiktif, tindakan, status dan hasil yang diharapkan. Samarkan isi email, alamat, PIN, cookie, token, kunci percobaan dan tujuan sensitif termasuk di keluaran pemeriksaan otomatis. Log aplikasi, perantara dan layanan surat hanya boleh berisi kategori hasil, waktu dan nomor korelasi buram. Periksa batas kebijakan log lama yang hanya menyaring bagian kueri.

**Tahan kelulusan** bila ada surat keluar dari lingkungan uji, kebocoran status akun, sesi lama masih sah, akses lintas pemilik, angka salah, kode ganda, perubahan sebagian, tautan tertutup terbuka atau simulasi pemulihan tidak meyakinkan. Saat pemulihan versi, pertahankan pemeriksaan sesi, PIN dan waktu. Jangan kembalikan cadangan langsung ke layanan aktif. Lihat [langkah pemulihan](ARCHITECTURE.md).

## F0 · Pemeriksaan akses dan pemulihan darurat

Pembacaan [server pada 66d7858](https://github.com/blinkihc/shortlink-okus/blob/66d785889a95c03e07456a5533171855a1e6173c/server/index.ts) untuk F0-04, F0-05 dan F0-08. Temuan kode berikut perlu ditutup di branch dan diverifikasi oleh penguji. Tidak ada pemeriksaan rahasia, akun nyata atau konfigurasi server aktif.

| Pemeriksaan | Temuan pada acuan | Bukti yang diperlukan |
|---|---|---|
| F0-04 · Asal permintaan | Baris 31–36 mengembalikan asal yang diajukan. Belum ada daftar asal tepercaya di fungsi ini. | Batasi ke asal uji yang sah. Periksa asal tepercaya dan asing untuk pembacaan dan mutasi berbasis cookie. Penolakan mutasi harus terbukti di server, termasuk saat permintaan sudah sampai. |
| F0-04 · Sesi | Baris 38–90 memakai cookie atau Bearer, umur awal 30 hari dan status verifikasi. Tidak ada pembandingan versi akun. Atribut Secure bergantung pada lingkungan. | Pisahkan bahan penandatanganan antarlingkungan. Uji HTTPS, cookie khusus host, penolakan lintas lingkungan dan penolakan sesi setelah pencabutan. Jangan mencetak nilainya. |
| F0-05 · Aktivasi | [Pembentukan admin](https://github.com/blinkihc/shortlink-okus/blob/66d785889a95c03e07456a5533171855a1e6173c/server/db.ts#L232-L248) dapat membuat akun tanpa sandi. Aktivasi harus dipisahkan dari pemulihan. | Pastikan hanya operator berwenang yang dapat menyelesaikan aktivasi awal. Jangan jadikan alur publik tanpa bukti kepemilikan sebagai jalan masuk darurat. |
| F0-08 · Kelayakan | Tidak ada status aktif akun atau konfirmasi kendali email dalam tabel pengguna pada acuan. | Ikuti [pemetaan dan hasil simulasi lanjutan](DATABASE.md#f0-08--status-akun). Hak admin tidak mengabaikan pemeriksaan status. |

### Jalur darurat admin yang diusulkan untuk F0-05

1. Operator server mencatat insiden dengan nomor korelasi dan memeriksa bukti kendali akun melalui saluran pemilik yang sebelumnya sudah terverifikasi. Alamat yang kebetulan ada di tabel tidak cukup. Bila bukti tidak tersedia, hentikan pemulihan berhak tinggi. Jangan memberi staf akses melalui akun orang lain.
2. Jika pemilik masih menguasai kotak terverifikasi dan pemulihan biasa sudah tersedia, gunakan jalur biasa dengan semua batasnya. Jika tidak, eskalasi ke pemilik melalui jalur terpisah. Untuk tindakan nyata perlu izin pemilik atas tindakan itu dan salinan yang sudah teruji. Jangan mengganti email admin, menghapus sandi, membuat admin kedua atau mengaktifkan akun sebagai jalan pintas.
3. Jika belum ada sarana pemulihan operator yang sah, tetap tutup jalur darurat. Ketika tersedia, batasi bukti ke satu tindakan dan satu akun, cabut sesi serta bukti lama, lalu periksa masuk kembali dan hak akun lain. Catat hanya waktu, peran pemeriksa, keputusan dan hasil. Jangan menyertakan isian rahasia.

### Batas simulasi untuk 08

Gunakan satu profil uji yang dapat diganti untuk formulir, pesan lokal dan pemeriksaan server. Angka usulan di atas menjadi data batas untuk rencana uji, bukan kuota layanan nyata. Periksa jeda tepat 59 dan 60 detik serta kedaluwarsa tepat 899 dan 900 detik. Periksa permintaan ke-3 dan ke-4 per alamat, ke-20 dan ke-21 per sumber, penyimpanan ke-10 dan ke-11 serta surat ke-30 dan ke-31 per jam, ke-100 dan ke-101 per 24 jam. Pisahkan skenario agar satu batas tidak menutupi batas lain. Pembatas alamat mempertahankan respons netral. Jangan mengirim pesan nyata. Tidak ada permintaan email atau penggantian sandi dalam pemeriksaan F0 ini.
