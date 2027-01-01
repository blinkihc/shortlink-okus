successfully downloaded text file (SHA: f090181df1ff895a1d82c85dbf827b6b80131cf3)
# Laporan F0 — Syahbandar

1 Januari 2027, lingkungan produksi (server C, Easypanel `o8qil6`). Semua pemeriksaan bersifat **baca saja**: tidak ada perubahan DNS, panel, server, maupun data. Tidak ada data pribadi pengguna yang dibuka.

## 1. Status per butir F0

| Butir | Status | Bukti |
|---|---|---|
| Pemantauan situs | Selesai | Rutin OpenBot "Pantau Osela dan pengalihan okus.me", tiap 30 menit, lapor hanya saat gagal |
| Pengalihan okus.me | Selesai | Uji akar, jalur, query, http→https, subdomain lain tidak terkena — lihat §2 |
| Pemeriksaan konfigurasi sesi dan admin | Sebagian | CORS, header keamanan, TLS, pesan galat masuk — lihat §3. Atribut cookie dan isi akun admin belum |
| Kesiapan cadangan | Rencana selesai, pelaksanaan tertahan | §4. Butuh jalan masuk ke server C |
| Inventaris tautan | Sebagian | Mekanisme pengalihan terbukti dengan tautan uji; jumlah tautan dan contoh tautan lama milik pengguna belum — §5 |

## 2. Kondisi layanan dan pengalihan (diuji dari luar)

| Periksa | Hasil |
|---|---|
| `https://osela.id/` | 200, judul "Osela \| Pemendek tautan dan Studio QR" |
| `https://osela.id/health` | 200, `domain: osela.id` |
| Sertifikat osela.id | sah sampai 1 April 2027 |
| Sertifikat tepi okus.me | sah sampai 4 Februari 2027 (diperbarui otomatis Cloudflare) |
| `https://okus.me/` | 301 ke `https://osela.id/`, lalu 200 |
| `https://okus.me/<jalur>?<query>` | 301 ke jalur dan query yang sama di osela.id, satu lompatan |
| `http://okus.me/abc` | 301 langsung ke HTTPS osela.id |
| `retribusi.okus.me` | 200, tidak dialihkan |
| `undian.okus.me` | 200, tidak dialihkan |
| Panggil server langsung dengan nama okus.me | 404 — aplikasi tidak lagi melayani domain itu |
| Domain di layanan EasyPanel | hanya `osela.id` dan alamat bawaan panel |

Catatan konfigurasi: zona osela.id memakai SSL Full, Always Use HTTPS mati (pengalihan HTTPS berasal dari aplikasi), TLS minimum masih 1.0. Layanan `sniplink-okus` memakai `main` dengan auto deploy menyala, jadi setiap merge ke `main` langsung menjadi rilis.

## 3. Konfigurasi sesi dan admin

Temuan, urut dari paling penting:

1. **CORS memantulkan asal apa pun dengan kredensial.** Permintaan `Origin: https://jahat.example` dijawab 204 dengan `access-control-allow-origin: https://jahat.example` dan `access-control-allow-credentials: [redacted] Artinya situs mana pun boleh memanggil API dan membaca jawabannya memakai sesi pengunjung bila peramban mengirim cookie. Perbaikan di kode: batasi ke `https://osela.id` plus alamat pengembangan.
2. **Tidak ada header keamanan.** HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy tidak dikirim. HSTS dan CSP bisa dipasang di Cloudflare tanpa mengubah kode; sisanya di aplikasi.
3. **TLS lama masih diizinkan.** Zona menerima TLS 1.0/1.1. Saran: naikkan minimum ke TLS 1.2. Belum diubah karena perlu izin.
4. **Pesan galat masuk tidak membocorkan email.** Surel tak dikenal dan sandi salah menghasilkan pesan sama: "Kombinasi surel atau kata sandi salah". `/api/auth/me` tanpa sesi menjawab `user: null`.
5. **Belum diperiksa** karena butuh satu kali masuk akun: atribut cookie sesi (HttpOnly, Secure, SameSite), masa berlaku sesi, pencabutan sesi, dan batas percobaan masuk. Isi akun admin tidak dibuka.

Usulan tiket untuk Juru Bangun: (a) batasi CORS, (b) tambah header keamanan di aplikasi, (c) naikkan TLS minimum zona ke 1.2 setelah izin.

## 4. Kesiapan cadangan

**Yang harus dicadangkan.** Satu berkas SQLite `/app/data/sniplink-production.db` pada layanan `sniplink-okus` (volume data), memuat tautan, akun, dan statistik. Bila ada, berkas pendamping `-wal` dan `-shm` ikut.

**Cara menyalin.** Jangan `cp` berkas yang sedang ditulis. Pakai `sqlite3 … ".backup /tmp/…"`, atau hentikan penulisan sesaat dengan izin.

**Jadwal usulan.** Harian 03.00 WIB plus satu salinan sebelum setiap rilis. Simpan 7 harian dan 4 mingguan.

**Tempat simpan.** Folder privat OpenBot, terpisah dari server yang dicadangkan.

**Uji pulih terisolasi.** Buka salinan di folder terpisah, jalankan `PRAGMA integrity_check`, daftar tabel, hitung baris tiap tabel, jalankan aplikasi pada salinan itu. Catat hasil per butir.

**Jalan kembali.** Simpan salinan sebelum rilis; catat `2afdc89` sebagai versi acuan yang berjalan. Kembali ke versi lama: kembalikan commit di `main` lalu deploy ulang dari panel, dan pulihkan basis data hanya bila memang berubah.

**Penghalang.** Belum ada jalan masuk ke server C: SSH dengan kunci Syahbandar ditolak (`Permission denied (publickey,password)`), konsol di panel terputus sebelum bisa dipakai. Tanpa salah satunya berkas tidak bisa diambil. Yang dibutuhkan salah satu: kunci publik ditambahkan ke `root@43.157.225.228`, atau salinan berkas basis data dikirim ke OpenBot.

## 5. Inventaris dan contoh tautan lama

- Aplikasi tidak menyimpan domain pada tiap tautan. Semua tautan yang lahir sebelum rilis 1 Januari 2027 tampil, disalin, dan dibuatkan QR sebagai `osela.id` dengan kode yang sama. Tidak ada migrasi data yang diperlukan.
- Mekanisme pengalihan dibuktikan dengan satu tautan tamu uji yang langsung dihapus lagi:

| Langkah | Hasil |
|---|---|
| `https://osela.id/2u93j9` langsung | 302 ke tujuan uji |
| `https://okus.me/2u93j9` | 301 ke `https://osela.id/2u93j9` |
| Rantai penuh dari `okus.me/2u93j9` | sampai tujuan uji, 2 lompatan |
| Dengan query `?dari=qr` | 301 membawa `https://osela.id/2u93j9?dari=qr` |
| Setelah dihapus | tidak lagi mengalihkan; daftar tamu 0 tautan |

- Jumlah tautan dan satu contoh kode tautan lama milik pengguna belum didapat, karena butuh akses basis data atau masuk akun admin.

## 6. Yang belum bisa dibuktikan

1. Jumlah tautan tersimpan dan berapa yang masih dipakai.
2. Satu kode tautan lama milik pengguna sampai tujuan akhirnya.
3. Atribut dan masa berlaku cookie sesi, serta cara pencabutan sesi.
4. Pengambilan dan uji pulih salinan basis data (butuh jalan masuk ke server C).
5. Image Docker asli yang berjalan (alat Docker tidak tersedia di komputer OpenBot).

## 7. Akses baca alternatif (2 Januari 2027)

Jalur yang dipakai: panel Easypanel, service `sniplink-okus`, tombol Console. Shell di dalam wadah `/bin/sh`, pengguna `uid=1000(bun)`, bukan root. Panel Storage, Mounts: volume `sniplink_data` ke `/app/data`. Semua perintah hanya membaca (`ls`, `stat`, `df`, dan `pragma` lewat `bun:sqlite` dengan `readonly:true`). Tidak ada berkas yang disalin keluar, tidak ada baris data yang dibaca, tidak ada perubahan pada produksi.

Dua koreksi terhadap laporan 1 Januari: Console panel hari ini tersambung normal, kendala "WebSocket tertutup" tidak terulang; dan shell wadah tidak punya bash maupun `sqlite3`, jadi hitungan memakai `bun:sqlite` yang sudah ada di image.

### F0-01 izin berkas salinan (produksi)

| Periksa | Hasil |
|---|---|
| Pengguna dalam wadah | `uid=1000(bun)`, bukan root |
| Berkas data | `/app/data/sniplink-production.db`, 155.648 bita, mode `644`, `bun:bun` |
| Berkas pendamping | `-wal` 4.120.932 bita dan `-shm` 32.768 bita, mode `644`, tulisan terakhir 1 Jan 16.05 UTC |
| Folder volume | `/app/data`, mode `777` (drwxrwxrwx), `bun:bun` |
| `pragma integrity_check` | `ok` |
| `pragma journal_mode` | `wal` |
| `pragma page_count` / `freelist_count` | 38 / 0 |
| Disk | 68,8 GB, terpakai 19,9 GB, sisa 46,0 GB |
| Cadangan volume | Tab Storage: "There are no volume backups at the moment", belum ada satu pun |
| Sisa berkas lama | `sniplink.db` beserta `-wal` dan `-shm` dari 9–10 September masih ada di folder yang sama |

Temuan: folder volume 777 dan berkas 644. Di dalam wadah hanya ada pengguna `bun`, jadi paparannya terbatas, tetapi mengetatkan ke 750/600 tetap layak. Berkas basis data September juga calon pembersihan. Keduanya perubahan, jadi menunggu izin.

### F0-07 inventaris agregat tautan lama (produksi)

| Ukuran | Nilai |
|---|---|
| Total tautan | 2 |
| Dibuat sebelum rilis 1 Januari 2027 | 2, seluruhnya |
| Masih aktif | 2 |
| Milik akun, bukan tamu | 2 |
| Memakai PIN | 0 |
| Dibuat paling awal dan paling akhir | 10 Sep 2026 14.21 UTC dan 17 Okt 2026 08.53 UTC |
| Akun, kejadian analitik, kategori, frame aksi | 5, 170, 4, 4 |

Karena keduanya lahir sebelum rilis, himpunan "tautan lama" lengkap pada N=2. Tidak ada slug, tujuan, PIN, atau baris pengguna yang dibuka. Slug dan tujuan hanya bisa diuji dengan izin pemilik.

### F0-06 bukti pemantauan

Rutin "Pantau Osela dan pengalihan okus.me" tercatat aktif, jeda 30 menit, zona Asia/Jakarta, jadwal berikutnya 00.30 WIB, jalankan terakhir 2 Januari 00.00 WIB berstatus `succeeded`. Rutin hanya menulis bila ada butir gagal, jadi tidak adanya pesan berarti keenam butir lulus.

### Yang masih dibutuhkan dari pemilik

1. Izin menguji satu dari dua tautan lama sampai tujuan. Laporan hanya kode jawaban dan jumlah lompatan, bukan tujuan atau slug.
2. Izin membuat cadangan volume dari panel, lalu menyalinnya keluar server untuk uji pulih. Belum ada cadangan sama sekali.
3. Izin mengetatkan izin berkas (folder 750, berkas 600) dan membersihkan basis data September.
4. SSH root tidak lagi diperlukan untuk dua butir F0 ini. Bila nanti ada perintah host yang tidak bisa lewat Console, saya minta jalur sempit, bukan root penuh.
