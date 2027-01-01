# Data Osela · Akun, tautan dan kampanye

**D3 · Draf 1 Januari 2027.** Sesuai [PRD](PRD.md) dan [tahapan](TUGAS.md). Semua tambahan, batas waktu dan nama di bawah adalah **usulan, BELUM DIPUTUSKAN**. Belum ada migrasi. Baca bersama [arsitektur](ARCHITECTURE.md), [API](API.md) dan [keamanan](SECURITY.md).

## Dasar yang dibaca

[server/db.ts pada 14286ff](https://github.com/blinkihc/shortlink-okus/blob/14286ff19b528b49d3744d6eaa2ee80888b6db0e/server/db.ts) memilih `DATABASE_PATH` lebih dahulu, lalu nama berkas sesuai lingkungan. SQLite memakai jurnal WAL dan `synchronous = NORMAL`. Temuan ini dari sumber aplikasi, bukan pemeriksaan berkas produksi.

| Tabel | Makna yang tetap |
|---|---|
| `users` | `id`, email unik, `password_hash` boleh kosong, `auth_provider`, `google_id` dan peran. Skema yang dibaca tidak mendefinisikan status aktif akun. |
| `links` | `short_slug` unik, `original_url`, pemilik atau penanda tamu, klaim, batas waktu, `is_active`, PIN akses di `pin_code`, sematan daftar di `is_pinned`, desain QR dan penghitung. Alamat pendek dibentuk saat dibaca. |
| `analytics_events` | `id`, `link_id`, `timestamp`, `event_type` berupa `click` atau `qr_scan` dalam penulis saat ini, kategori perujuk dan perangkat. |
| `app_settings`, `kategori`, `frame_aksi` | Pertahankan pengaturan, kategori dan bingkai. Jangan simpan rahasia pengiriman di pengaturan publik. |

## Konvensi usulan

Gunakan ID teks buram, angka versi bulat tidak negatif, waktu UTC ISO 8601 dengan milidetik dan akhiran `Z`. Konversi WIB hanya di batas masukan, pengelompokan dan tampilan. Periksa format lama sebelum membandingkan waktu. Nilai tak dapat diurai dilaporkan sebagai keterbatasan. Jangan tebak waktunya.

Setiap penulisan memeriksa keadaan akun dan pemilik dalam transaksi singkat yang sama dengan perubahannya. Kegagalan satu langkah membatalkan semuanya. Jangan menunggu email, jaringan atau gambar sambil mengunci basis data. Indeks berikut kandidat untuk ditinjau dengan volume data uji, tanpa janji kapasitas.

## PRD-08 · Pemulihan akun

| Tambahan | Aturan |
|---|---|
| `users.auth_version` | Bilangan mulai 0. Naik saat penggantian sandi, perubahan kelayakan atau pencabutan menyeluruh. Jangan gunakan `updated_at` sebagai versi sesi. |
| `users.account_status` | Usulan jika tidak ada sumber status lain. Nilai aktif, nonaktif atau belum dipastikan. Data lama perlu pemetaan dari sumber sah. Jangan menyimpulkan aktif dari keberadaan sandi. Tanpa pemetaan, tahan pemulihan dan peluncuran kebijakan status, jangan mengunci semua login lama lewat nilai bawaan. |
| `password_resets` | Satu baris terkini per `user_id` yang merujuk pengguna. `request_id` unik, `token_digest` unik selama tersedia, `auth_version` saat terbit, `issued_at`, `expires_at`, `used_at`, `revoked_at`. Indeks waktu kedaluwarsa. Tidak menyimpan token asli atau salinan sandi. |
| `recovery_limits` | Kunci samaran berjangka menurut lingkup, waktu kejadian dan jenis tindakan untuk hitungan bergulir. Indeks lingkup, kunci dan waktu. Berlaku sama untuk email dikenal maupun tidak. Batas di [SECURITY](SECURITY.md). |

**Terbit.** Setelah pemeriksaan batas secara atomik, ganti baris lama untuk akun layak. Simpan hanya sidik token. Permintaan yang ditahan tidak mengganti baris. Jika pengiriman gagal, cabut hanya baris dengan `request_id` yang sama. Jangan menghidupkan kembali token terdahulu.

**Pakai.** Periksa awal, siapkan hash sandi baru di luar kunci tulis. Dalam transaksi baca ulang status, versi, identitas permintaan, sidik, masa berlaku dan status pakai. Syarat waktu `issued_at ≤ sekarang < expires_at`. Tandai dipakai tepat satu baris, hapus sidik, ganti hash dan naikkan versi akun tepat satu kali. Jika dua penyimpanan bersaing, hanya satu menang. Kegagalan mengembalikan kedua baris. Perubahan sandi melalui jalur lain juga membatalkan bukti lama. Usulan bersihkan bukti tak berlaku dan catatan pembatas setelah jendela pemeriksaan berakhir, paling lambat 24 jam sesudahnya.

## PRD-09 · Tujuan dan riwayat

- Tambah `links.destination_version` mulai 0, tanpa membuat perubahan palsu bagi tautan lama. Klik, pindai dan sematan mengubah `updated_at` hari ini, sehingga kolom itu tidak cocok menjadi versi edit.
- `destination_changes` menyimpan `id`, `link_id`, `version`, `before_url`, `after_url`, `changed_at`, `kind` (ubah atau pulihkan) dan `source_change_id` opsional dari tautan yang sama. Unik per pasangan tautan dan versi. Indeks per tautan, waktu dan versi. Tidak ada PIN, token tamu atau data pelacak tambahan.
- Cocokkan `user_id` dan versi yang diminta, validasi tujuan, ubah `original_url`, naikkan versi dan simpan satu entri. Perubahan nol baris memerlukan pemeriksaan hak atau konflik. Bila penulisan riwayat gagal, alamat juga batal. Tolak alamat identik tanpa menambah entri.
- Pemulihan mengambil `before_url` dari entri terpilih milik tautan itu, memvalidasi ulang dan menambah versi berikutnya. Contoh A → B di versi 1, pulihkan entri 1 menghasilkan B → A di versi 2. Ambil waktu terbaru dari versi terakhir. Pertahankan riwayat selama tautan ada. Gunakan identitas tautan untuk relasi, jangan kode yang mungkin dipakai ulang.

## PRD-10 · Kejadian dan tujuh hari

1. Tambah `analytics_events.route_kind` yang boleh kosong. Baris tanpa penanda tetap gabungan lama. Penulis baru menetapkan `standard` atau `qr` dari jalur server saat pengalihan disetujui. Pertahankan `event_type` untuk pembaca lama. Simpan `destination_version` saat kunjungan baru untuk penelusuran. Indeks `link_id, timestamp`. Catat waktu aktivasi penulis baru di catatan migrasi. Usulan tambah `links.analytics_since` kosong secara bawaan untuk mencatat awal cakupan baru bila ada reset sah. Jika penulis lama masih hidup setelah aktivasi, tandai cakupan tidak lengkap.
2. Usulan `pin_challenges` untuk formulir baru menyimpan sidik bukti unik, tautan, jalur, waktu akhir dan waktu konsumsi. Bersihkan setelah kedaluwarsa. Verifikasi sukses mengonsumsi satu bukti dalam transaksi yang memeriksa ulang akses, mengambil tujuan terbaru, menambah **satu** kejadian dan memperbarui satu penghitung. Tanpa PIN, gunakan transaksi yang sama tanpa bukti. Tidak ada baris untuk formulir, PIN salah, akses tertutup atau pratinjau.
3. Ambil satu waktu acuan server per laporan dan satu pembacaan konsisten. Periode mulai 00.00 WIB enam hari sebelum hari ini hingga sebelum 00.00 besok, tanpa kejadian setelah waktu acuan. Contoh 1–7 Januari 2027 WIB memakai batas UTC 31 Desember 2026 pukul 17.00 hingga sebelum 7 Januari 2027 pukul 17.00. Urutkan tujuh tanggal. Isi hari tanpa kejadian dengan nol hanya bila data tersedia.
4. Untuk setiap hari dan seluruh periode, total = biasa + QR + gabungan lama. Jangan tambahkan penghitung sepanjang masa. Beri penanda semua perubahan dalam rentang. Cari juga versi terakhir hingga waktu acuan, meski di luar rentang. Hitung sebelum jika waktu kejadian lebih kecil, sejak jika sama atau lebih besar. Jika beberapa perubahan tepat semilidetik, urutkan dengan versi dan pakai versi terbesar sebagai penanda terakhir. Pembagian mengikuti waktu PRD, bukan dugaan urutan dalam satu milidetik.
5. Tanpa perubahan, kembalikan pembagian kosong. Bila waktu kurang teliti untuk membedakan sisi, gunakan nilai tidak diketahui dan jelaskan. Data PIN lama mungkin memuat hitungan sebelum verifikasi. Jangan menghapus, membagi ulang atau memalsukan kepastian. Jika sumber terputus atau jumlah tidak cocok, hentikan perbandingan. Periksa juga dampak `resetAnalytics` lama yang dapat menghapus kejadian. Tandai batas cakupan saat reset sah terjadi dan jangan menyajikan periode yang hilang sebagai nol terukur.

## PRD-11 · Waktu efektif

Tambah `links.paused` (0 atau 1, awal 0), `starts_at` dan `ends_at` (keduanya kosong atau keduanya terisi, akhir lebih besar), serta `schedule_version` mulai 0. Tidak ada perubahan terhadap `expires_at` dan `is_active`. Tulisan jadwal hanya menyentuh rentang, perintah jeda hanya menyentuh `paused`. Keduanya mensyaratkan versi jadwal terkini dan menaikkannya bila nilai berubah. Status dihitung saat baca sesuai [urutan akses](API.md), tidak disimpan sebagai salinan yang bisa basi.

## PRD-12 · Kampanye

- `campaigns` menyimpan `id`, `user_id`, `request_key`, sidik masukan baku, `created_at` dan gunakan cakupan tiap tautan untuk laporan kelompok. Unik pada pemilik dan kunci. Indeks pemilik, waktu dan ID. Tujuan aktif tetap milik masing-masing tautan.
- `campaign_variants` mengikat kampanye, label tetap (`whatsapp`, `instagram` atau `poster`), urutan tampilan dan `link_id` unik. Satu label per kampanye. Setiap tautan harus dimiliki pemilik kampanye. Pertahankan label meski kode diteruskan atau tujuan salah satu kode berubah.
- Dalam satu transaksi cari kunci milik akun. Bandingkan tujuan tervalidasi dan pilihan unik dalam urutan baku. Bila sama, baca hasil terdahulu. Bila berbeda, tolak. Jika baru, simpan kelompok, tautan dan relasi lengkap. Benturan kode memerlukan kode lain atau pembatalan seluruh transaksi. Jangan mengandalkan pemeriksaan awal saja. Percobaan serentak yang kalah pada batas unik membaca ulang hasil pemenang.
- Simpan kunci selama kelompok ada. Usulan lindungi relasi dari hapus fisik per kode hingga aturan penghapusan kelompok diputuskan. Beri penjelasan sebelum aksi dan di API lama. Kode di luar kelompok tetap mengikuti aturan lama. Laporan menghitung kejadian sekali per kode dalam pembacaan yang sama dengan 10.

## Migrasi, cadangan dan kembali ke versi aman

| Tahap | Langkah dan syarat berhenti |
|---|---|
| F0 | Pastikan jalur absolut, lingkungan, volume dan tujuan cadangan berbeda. Hentikan bila sumber ambigu. Gunakan salinan konsisten dengan [SQLite Online Backup](https://www.sqlite.org/backup.html). Menyalin berkas utama saja ketika WAL aktif tidak cukup. Batasi akses dan lindungi salinan. |
| Simulasi | Pulihkan ke lokasi terisolasi tanpa email keluar. Periksa integritas, relasi, jumlah per tabel, pemilik, kode, PIN dengan data uji, histori, jadwal, angka dan kelompok. Catat waktu pemulihan dan selisih data. Target kehilangan data dan durasi masih terbuka. |
| Sebelum tiap fitur | Catat versi migrasi, waktu, pemeriksaan prasyarat dan hasil. Dahulukan tambahan yang kompatibel. Periksa relasi yatim serta efek hapus lama. Periksa [foreign keys](https://www.sqlite.org/foreignkeys.html) di tiap koneksi sebelum transaksi. Kode lama memuat `CASCADE` dan `SET NULL`. Jangan mengaktifkan penghapusan berantai tanpa meninjau dampak. Hindari penanganan galat kosong saat mengubah skema. |
| Sesudah | Bandingkan data lama dan perilaku pembaca lama serta baru. Hentikan jika ada jumlah tak terjelaskan, akun berubah hak, masa berlaku hilang atau migrasi ulang menggandakan baris. |
| Kegagalan | Batalkan transaksi yang belum selesai. Sesudah ada tulisan baru, hentikan fitur bermasalah dan pertahankan kolom baru. Ikuti [pemulihan versi](ARCHITECTURE.md). Bila salinan harus dipakai, simpan keadaan terkini, pulihkan terpisah, rekonsiliasi tulisan sesudah cadangan dan jangan hidupkan sesi, sandi yang diganti atau bukti reset lama. Jika tidak bisa dibuktikan, tahan akses terkait. Pemulihan produksi memerlukan izin tersendiri. |

## F0 · Bukti teknis untuk cabang uji

Pemeriksaan terpisah oleh Juru Rancang, 1 Januari 2027 pukul 15.39 UTC. Sumber [definisi tabel dan indeks](https://github.com/blinkihc/shortlink-okus/blob/66d785889a95c03e07456a5533171855a1e6173c/server/db.ts#L75-L173), revisi `66d7858`. Bukti untuk [F0-01 sampai F0-03 dan F0-08](TESTING.md). Penetapan lulus seluruh tahap tetap mengikuti matriks D4.

### Simulasi pemulihan SQLite

Proses `d4-20270101-882ae8d5` memakai Python sqlite3 dengan SQLite 3.45.1, jurnal WAL, sinkronisasi NORMAL dan pemeriksaan relasi aktif. Tiga berkas baru berada di lokasi absolut terpisah dalam satu direktori sementara privat. Direktori hanya untuk pemilik, berkas hasil 0600. Aplikasi, jaringan pengiriman dan akun nyata tidak dipakai.

1. Bentuk enam tabel dan sembilan indeks dari deklarasi `CREATE` pada revisi acuan. Isi tujuh akun fiktif, lima tautan termasuk tamu dan satu ber-PIN, satu kejadian klik, satu pengaturan, satu kategori dan satu bingkai. Nilai sandi hanya penanda uji acak, tidak dipakai untuk masuk.
2. Ambil SQLite Online Backup satu halaman per langkah. Setelah halaman pertama tersalin, ketika 26 dari 27 halaman masih tersisa, simpan kejadian QR, kenaikan penghitung dan penanda baru melalui koneksi kedua dalam satu transaksi. Pastikan cadangan memuat transaksi ini.
3. Setelah pencadangan selesai, ubah lagi penanda pada sumber untuk memastikan titik pemulihan dapat dibedakan. Coba buka tujuan baru dalam direktori yang tidak ada. Pembukaan ditolak dengan `SQLITE_CANTOPEN`. Salinan baik tetap identik secara logis. Kasus ini menguji tujuan gagal dibuka, belum menguji ruang habis di tengah penyalinan.
4. Pulihkan cadangan ke berkas ketiga. Hitung sidik dari isi enam tabel dalam urutan di bawah, baris diurutkan menurut kolom pertama, diserialisasi sebagai JSON lalu SHA-256 dipendekkan menjadi 16 karakter heksadesimal. Nilai acak berubah pada pengulangan. Bandingkan antarhasil dalam satu proses.

| Titik pembacaan | Akun | Tautan | Kejadian | Pengaturan | Kategori | Bingkai | Sidik isi |
|---|---:|---:|---:|---:|---:|---:|---|
| Awal | 7 | 5 | 1 | 1 | 1 | 1 | `ed78490802fb4512` |
| Sesudah transaksi saat penyalinan | 7 | 5 | 2 | 1 | 1 | 1 | `8e139d80011f39a0` |
| Cadangan baik setelah percobaan gagal | 7 | 5 | 2 | 1 | 1 | 1 | `8e139d80011f39a0` |
| Hasil pemulihan | 7 | 5 | 2 | 1 | 1 | 1 | `8e139d80011f39a0` |

**Hasil simulasi.** `integrity_check` menghasilkan `ok`, `foreign_key_check` tidak menemukan pelanggaran. PIN fiktif cocok tanpa dicetak. Satu klik dan satu pindai tersimpan. Selisih terhadap sumber tepat setelah transaksi kedua adalah nol. Perubahan yang sengaja dibuat setelah pencadangan selesai tidak ikut. Waktu salin 17.31 ms dan pulih 6.818 ms untuk sampel kecil ini saja. Semua berkas uji sementara sudah dibersihkan.

**Batas bukti.** Tidak menguji volume server, login sesudah pemulihan atau data produksi. Riwayat tujuan, jadwal dan kelompok belum terdapat di skema acuan. Ulangi pemeriksaan saat tabel itu tersedia. Hasil ini tidak menyatakan semua kemungkinan tulisan serentak selalu tercakup. Catat titik akhir dan cocokkan transaksi terakhir pada setiap pemulihan.

### F0-08 · Sumber status untuk data fiktif

Pemeriksaan kolom `users` pada salinan membuktikan tidak ada `account_status`, `is_active`, `auth_version` atau `email_verified_at`. Definisi peran dan keberadaan sandi tidak cukup untuk menetapkan status. Tabel `links` menyimpan status tautan saja.

Untuk pemeriksaan data lokal, gunakan **daftar akun fiktif D4 yang diberi status eksplisit oleh pembuat data uji**. Salin status lewat ID internal dalam proses yang sama. Sumber ini tidak berlaku di luar lingkungan uji. Saya menyimulasikannya dengan relasi sementara berisi ID unik, status dan penanda kendali kotak fiktif. Tidak ada perubahan permanen pada tabel akun. Jangan membaca penanda kelayakan dari permintaan pengguna.

| Kasus | Pemetaan uji | Layak menerima bukti pemulihan dalam simulasi |
|---|---|---|
| A, B, ADM | Lokal aktif, bersandi, kotak uji dikuasai | Ya |
| NON | Lokal nonaktif meski memiliki penanda sandi | Tidak |
| GGL | Khusus Google, tanpa sandi lokal | Tidak |
| AKT | Aktivasi awal, tanpa sandi | Tidak |
| UNMAPPED | Memiliki penanda sandi, tidak ada keputusan status | Tidak |
| AS | Tidak memiliki baris akun | Tidak ada penerima |

Ambil irisan akun yang punya pemetaan aktif, kendali kotak terkonfirmasi, penyedia lokal, tanpa identitas Google dan memiliki penanda sandi. Hasil awal tepat A, B dan ADM. Sesudah A dinonaktifkan dan konfirmasi kotak B dicabut di relasi sementara, hanya ADM memenuhi syarat. Sidik isi enam tabel utama tetap sama. Ini pemeriksaan aturan data, belum pengujian API, surat atau sesi.

**Untuk implementasi di branch.** Gunakan status `active`, `inactive` dan `unknown` dari sumber server yang berwenang. Akun lama tanpa pemetaan menjadi `unknown` untuk pemulihan. Kendali kotak yang belum terbukti juga menahan pemulihan. Jangan mengaktifkan akun atau menonaktifkan massal login lama saat menambah kolom. Periksa kembali saat Simpan, termasuk bila status berubah sesudah permintaan. Di luar data fiktif, asal status dan kendali kotak belum terbukti. Jangan memindahkan daftar uji ke produksi atau menganggap F0-08 lulus dari simulasi ini saja.
