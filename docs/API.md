# Kontrak layanan Osela · PRD-08–12

**D3 · Draf 1 Januari 2027.** Semua jalur, nama kolom respons, batas dan kode status baru adalah **usulan, BELUM DIPUTUSKAN**. Pembanding [server pada 14286ff](https://github.com/blinkihc/shortlink-okus/blob/14286ff19b528b49d3744d6eaa2ee80888b6db0e/server/index.ts). Tujuan layar mengikuti [alur](UX_FLOWS.md) dan [desain](DESIGN_SYSTEM.md). Rincian [transaksi](DATABASE.md) dan [izin](SECURITY.md).

## Aturan bersama

**F0-08 · Cabang uji, 2 Januari 2027.** Ikuti [matriks akses](SECURITY.md#f0-08--akses-akun). Server membaca status dan pengecualian lama dari [data akun](DATABASE.md#f0-08--status-akun). Klien tidak dapat menetapkannya lewat pendaftaran, login, pengaturan sandi atau pemulihan. Jangan menambahkannya ke respons publik. Masuk biasa yang ditolak karena status memakai 401 dan pesan umum yang sama dengan kredensial salah. Sesi yang dicabut mendapat 401. Sesi lama yang masih sah tanpa hak fitur pemilik baru mendapat 403. Pertahankan 202 netral untuk permintaan pemulihan berformat sah yang tidak layak dan 400 `RESET_INVALID` untuk bukti yang kehilangan kelayakan. Balasan netral tidak membuat token, mengirim email atau mengubah akun yang tidak layak.

- Pertahankan jalur lama, termasuk `/api/auth/me`, `/api/auth/set-password`, `/api/links`, `/api/links/claim`, `/api/analytics` dan `/api/events`. Tambahkan jalur khusus agar laporan lama tidak berubah arti diam-diam. `/api/links/:id/pin` yang ada mengubah **sematan daftar**, bukan PIN akses.
- API memakai JSON. Sukses membawa `success=true` dan `data`, gagal membawa `success=false`, `code` dan `message` yang aman. Status bawaan sukses 200. Tolak kolom yang tidak dikenal pada operasi baru. Jangan menerima pemilik, peran, waktu kejadian atau penghitung dari klien. Waktu kejadian dari server memakai UTC dengan milidetik. Tanggal laporan dan isian jadwal memakai WIB.
- **Pemilik** berarti member atau admin aktif dengan sesi penuh dan identitas sama dengan pemilik sumber daya. Periksa lagi di server, termasuk ID anak. Gunakan 401 jika sesi tidak sah, 403 bila sesi belum lengkap atau hak fitur tidak ada, 404 yang sama untuk objek tak ada atau milik orang lain. Jangan turunkan sesi gagal menjadi tamu. Semua respons privat, PIN, status pengunjung dan pengalihan memakai `Cache-Control: private, no-store`.
- Bentuk permintaan rusak 400, nilai tidak sah 422 dengan nama isian tanpa menyalin nilai sensitif, benturan 409, batas umum 429 dengan `Retry-After`, layanan tidak tersedia 503. Pengecualian netral pada 08. Batas umum usulan untuk rute pemilik baru per akun adalah 60 baca dan 20 tulis per menit, ditinjau di D4. Daftar privat menerima `cursor` buram dan `limit` bawaan 20, maksimum 50. Urutan stabil terbaru dahulu. Balas `items` dan `nextCursor` kosong di akhir.
- Kirim mutasi sekali per tindakan. Kegagalan yang dipastikan server membatalkan transaksi. Putus jaringan sesudah kirim berarti hasil **belum diketahui**. Baca ulang dalam sesi yang sama sebelum mengulang. Tutup sesi lama, bersihkan panel, abaikan balasan terlambat. Jangan menjalankan ulang tindakan akun lama.

## PRD-08 · Lupa password

| Permintaan publik | Masukan dan keluaran usulan |
|---|---|
| `GET /api/auth/recovery/policy` | Tanpa alamat email. Beri `ttlMinutes`, `resendSeconds`, `minLength` dan `maxLength` sesuai kebijakan aktif untuk formulir dan email. |
| `POST /api/auth/recovery/request` | `email` lengkap, hapus spasi luar dan gunakan huruf kecil seperti login. Format keliru 422. Untuk semua format sah balas 202 dengan pesan “Jika akun memenuhi syarat, petunjuk akan dikirim.” dan `resendSeconds` tetap. Tidak mengirim ID akun, token, sisa jatah atau status kirim. |
| `GET /akun/pulihkan` | Halaman mandiri. Usulan token ada di fragmen URL tautan di email, diambil ke memori lalu dibuang dari bilah alamat. GET, pratinjau surat dan pemuatan ulang tidak memakai token. |
| `POST /api/auth/recovery/complete` | Isi `token`, `newPassword` dan `confirmation`. Periksa kesamaan dan kebijakan. Kesalahan isian 422. Bukti tidak sah, lewat waktu, diganti, terpakai atau akun tidak lagi layak mendapat 400 `RESET_INVALID` dengan “Tautan ini tidak berlaku. Minta tautan baru.” |
| Simpan berhasil | 200 dengan “Kata sandi diperbarui. Masuk dengan kata sandi baru.” Tanpa sesi otomatis. Cabut sesi lama dan kembali ke Masuk. Jika jawaban hilang, jangan ulang otomatis. Arahkan ke Masuk dengan sandi baru atau minta tautan baru. |

Permintaan baru yang diterima untuk diproses mengganti tautan sebelumnya. Ketukan saat jeda tidak memicu terbit ulang. Pembatas per alamat tetap 202. Penolakan infrastruktur menyeluruh sebelum pemeriksaan alamat dapat memberi 429 atau 503 yang sama bagi semua. Lihat [batas dan kegagalan email](SECURITY.md).

## PRD-09 · Ganti tujuan

Semua jalur tabel memerlukan pemilik. `:id` adalah ID internal tautan. `:slug` pada halaman publik adalah kode pendek. Jangan menukarnya.

| Metode dan jalur | Masukan | Hasil dan efek |
|---|---|---|
| `GET /api/links/:id/destination` | Tanpa isi | `shortUrl`, `qrUrl`, `originalUrl`, `expiresAt`, `destinationVersion` dan `changedAt` yang kosong jika belum berubah. |
| `PATCH /api/links/:id/destination` | `originalUrl` baru dan `expectedVersion` | Validasi seperti pembuatan, simpan tujuan dan satu entri. Balas keadaan terbaru dan `changeId`. |
| `GET /api/links/:id/changes` | Halaman daftar | Tiap entri berisi `id`, `version`, `beforeUrl`, `afterUrl`, `changedAt`, `kind` dan `isCurrent`. Terbaru berdasarkan versi. Daftar kosong sah. |
| `POST /api/links/:id/changes/:changeId/restore` | `expectedVersion` | Pulihkan `beforeUrl` entri yang telah ditinjau dari tautan ini. Validasi ulang. Balas seperti perubahan dengan versi dan waktu baru. |

Versi wajib. Benturan 409 `VERSION_CONFLICT` memerlukan baca ulang dan perbandingan baru. Tujuan sama 422 `UNCHANGED`. Ulangan versi lama tidak boleh menambah entri. Baca riwayat bila jawaban hilang. Kode, PIN, masa aktif, desain QR dan hitungan tetap.

QR langsung dibuat di perangkat tanpa operasi tulis. QR lewat Osela memilih tautan yang sudah tersedia dari daftar berizin. Untuk tamu, gunakan alamat pendek dari daftar tamunya sendiri tanpa membuka API edit. Bila kode belum ada, gunakan alur `POST /api/links` lama dengan persetujuan pengguna. Sebelum tahap 10 gunakan alamat pendek lama untuk gambar. Sejak 10, kembalikan `qrUrl` sebagai tambahan pada hasil pembuatan dan daftar yang berizin. Gunakan kode yang sama dengan jalur QR.

## PRD-10 · Statistik per tautan

### Kapan menghitung

| Jalur publik | Perilaku sejak penulis baru aktif |
|---|---|
| `GET /:slug` dan `GET /qr/:slug` | Periksa akses. Tanpa PIN dan diizinkan, satu transaksi untuk satu kunjungan lalu 302 ke tujuan. Jalur menentukan `standard` atau `qr`. Dengan PIN, 200 berupa formulir tanpa tujuan dan tanpa kejadian. |
| `POST /:slug/verify` | Pertahankan formulir lama. Formulir baru membawa PIN dan bukti berumur pendek sekali pakai yang mengikat kode dan jalur awal di server. Periksa ulang status dan PIN. Salah 401 tanpa hitungan. Sukses sekali lalu 302, tanpa hitungan kedua. |
| Bukti hilang, kedaluwarsa atau digunakan ulang | Muat ulang formulir lewat jalur semula bila diketahui. Untuk tab lama tanpa bukti, minta buka kembali kode. Jangan menebak QR atau meneruskan PIN dalam URL. |
| Akses ditutup, `HEAD`, pratinjau internal atau transaksi gagal | Tidak mencatat kunjungan. Bila pencatatan gagal, usulan 503 tanpa tujuan agar tidak ada keberhasilan yang tak tercatat. |

“Berhasil” berarti server menyetujui dan menerbitkan pengalihan. Tidak membuktikan situs tujuan termuat. Permintaan GET baru yang sah dihitung sendiri. Tidak menjanjikan hitungan orang unik. Penerusan domain lama terjadi sebelum aplikasi. Kode lama berisi `/:slug` tetap melalui jalur biasa walaupun asalnya gambar.

### Laporan pemilik

`GET /api/links/:id/stats` memakai periode tetap tujuh hari termasuk hari ini. Server mengembalikan satu hasil untuk grafik dan tabel.

| Data | Makna |
|---|---|
| `fromDate`, `toDate`, `timezone`, `asOf` | Dua tanggal lokal inklusif, `Asia/Jakarta` dan waktu baca server. |
| `days`, `totals` | Tujuh baris dari lama ke baru dengan `date`, `ongoing` dan angka `standard`, `qr`, `legacy`, `total`. Ringkasan memakai periode sama. |
| `changes`, `lastChangeAt`, `split` | Penanda waktu dan versi dalam periode tanpa alamat. Waktu terakhir boleh di luar periode. `before` menghitung waktu lebih awal dan `since` mencakup tepat saat perubahan. Tanpa perubahan, waktu terakhir dan pembagian kosong. |
| `coverage`, `reason` | `complete` atau `partial`. Nilai tak diketahui dikirim sebagai `null`. Jelaskan data lama atau keterbatasan waktu. Bila jumlah berbeda, sembunyikan perbandingan bermasalah. |

Contoh D4 dengan data lengkap, 4 biasa + 3 QR + 2 gabungan lama = 9. Pembagian 5 sebelum + 4 sejak juga 9. Kedua tampilan membaca sembilan kejadian yang sama. Tujuh nol hanya untuk periode kosong yang terkonfirmasi. Kegagalan baca tidak dikirim sebagai daftar kosong.

## PRD-11 · Jeda dan jadwal

| Jalur pemilik | Kontrak |
|---|---|
| `GET /api/links/:id/schedule` | Baca jadwal dan status. Tanpa jadwal kedua batas kosong. |
| `POST /api/links/:id/schedule/preview` | `startWib` dan `endWib` dengan tanggal, jam, menit serta `+07:00`. Tanpa perubahan data. Hitung hasil dengan jeda dan kedaluwarsa sebenarnya. |
| `PATCH /api/links/:id/schedule` | Kedua batas seperti pratinjau dan `expectedVersion` jadwal. Tolak tanggal mustahil, rentang tidak lengkap atau akhir ≤ awal dengan 422. |
| `PATCH /api/links/:id/pause` | `paused` boolean eksplisit dan `expectedVersion` jadwal. Jangan memakai perintah membalik nilai. Mengulang nilai sama pada versi yang sama tidak menambah perubahan. |

Balasan berisi `startWib`, `endWib`, `paused`, `expiresAt`, `effectiveEnd` (batas terawal yang ada), `status`, `scheduleVersion` dan `asOf`. Pratinjau juga memberi `proposedStatus`. Jadwal dan jeda berbagi versi. Konflik 409 mengharuskan baca ulang. Setelah menyimpan, gunakan status server.

**Urutan efektif usulan** berlaku juga saat verifikasi PIN. Tautan tidak ditemukan atau dinonaktifkan tetap tertutup. Untuk tautan yang ada dan diaktifkan, evaluasi dari atas sampai satu kondisi terpenuhi.

| Kondisi | Status | Halaman pengunjung |
|---|---|---|
| Batas kedaluwarsa asli tercapai | `expired` | 410 “Tautan sudah berakhir.” |
| Jeda manual | `paused` | 403 “Tautan sedang dijeda.” |
| Sebelum awal | `upcoming` | 403 “Tautan belum dibuka.” |
| Tepat atau sesudah akhir jadwal | `ended` | 410 “Tautan sudah berakhir.” |
| Lainnya | `active` | Ikuti PIN dan pengalihan tahap 10. |

Halaman tertutup tanpa alamat tujuan, header `Location`, waktu pribadi atau statistik. Bedakan kedaluwarsa dari kode tak dikenal di server sebelum halaman aplikasi umum mengambil alih. Jangan kirim objek internal ke pengunjung.

## PRD-12 · Kampanye

| Jalur pemilik | Kontrak |
|---|---|
| `POST /api/campaigns` | Header `Idempotency-Key` acak untuk satu tindakan. Isi `originalUrl` dan `variants` berisi 1–3 pilihan unik dari `whatsapp`, `instagram`, `poster`. Kosong, ganda, asing atau alamat tidak sah memberi 422. |
| `GET /api/campaigns/lookup` | Header kunci yang sama. 200 untuk hasil yang sudah tersimpan milik akun. 404 bila belum terlihat. Jangan menaruh kunci di alamat. Daftarkan sebelum jalur ID. |
| `GET /api/campaigns` dan `GET /api/campaigns/:id` | Daftar berhalaman dan hasil lengkap. Sertakan `id`, `createdAt` dan `variants` berisi label, `linkId`, `shortUrl`, `qrUrl` dan jenis keluaran. |
| `GET /api/campaigns/:id/stats` | Periode, tujuh hari dan cakupan sama dengan 10. Beri total harian dan seluruh periode untuk setiap label dan kelompok. Kelompokkan berdasarkan kode. Jangan memakai perujuk untuk mengganti label. |

Usulan pertahankan kunci tindakan di memori selama sesi dan tinjauan hasil. Balas 201 hanya sesudah semua kode tersimpan. Kunci dan isi sama memberi 200 dengan ID serta kode yang sama. Isi berbeda pada kunci sama memberi 409 `KEY_REUSED`. Jika jawaban hilang, periksa dahulu. Jika belum terlihat, ulang POST dengan **kunci yang sama**, termasuk ketika permintaan pertama masih berjalan. Bila kunci hilang, buka daftar dan tinjau hasil sebelum memulai tindakan baru. Keluar akun menghapus keadaan sementara.

Kegagalan penyimpanan tidak memberi hasil sebagian. Jika gambar gagal setelah transaksi, buat ulang dari `qrUrl` yang sama. Usulan `DELETE /api/links/:id` atas anggota kelompok yang masih terikat memberi 409 `CAMPAIGN_LINK` setelah izin diperiksa. Keputusan hapus kelompok dan pesan layar masih terbuka. Contoh D4, WhatsApp 3 + Instagram 2 + Poster 1 = 6, termasuk bila kode WhatsApp diteruskan.
