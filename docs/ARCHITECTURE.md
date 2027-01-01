# Arsitektur Osela untuk pemulihan akun dan tautan yang dapat dikelola

**D3 · Draf untuk branch uji · 1 Januari 2027**  
Acuan [PRD](PRD.md), [alur](UX_FLOWS.md), [desain D2](DESIGN_SYSTEM.md) dan [urutan tugas](TUGAS.md) pada [14286ff](https://github.com/blinkihc/shortlink-okus/tree/14286ff19b528b49d3744d6eaa2ee80888b6db0e). PRD-07 sudah dipakai domain. Nomor di nama branch tidak membatasi PRD-12.

**Status keputusan.** Bagian “Saat ini” merangkum pembacaan kode. Seluruh rancangan D3, termasuk nama, angka, urutan konflik dan kontrak baru, adalah **usulan, BELUM DIPUTUSKAN** kecuali ketentuan yang sudah tertulis di PRD. Belum ada perubahan aplikasi, tes, email, migrasi atau rilis. Rincian [penyimpanan](DATABASE.md), [kontrak layanan](API.md) dan [keamanan](SECURITY.md) dibaca bersama dokumen ini.

**F0-08 · Keputusan untuk cabang uji, 2 Januari 2027.** Server membaca status dari `users.account_status`. Hanya akun lama tanpa keputusan yang dapat mempertahankan jalur masuk lama lewat penanda terpisah. Akses itu tidak membuka pemulihan atau hak baru. Lihat [pemetaan dan simulasi](DATABASE.md#f0-08--status-akun), [pemeriksaan akses](SECURITY.md#f0-08--akses-akun) dan [kontrak](API.md#aturan-bersama). Keputusan ini menggantikan usulan D3 terkait sumber status. Implementasi dan verifikasi Full masih diperlukan.

## Saat ini

| Titik di kode | Yang perlu diperhitungkan |
|---|---|
| [Paket](../package.json) dan [Dockerfile](../Dockerfile) | Rentang di manifest mencakup React ^19.2.8, Zustand ^5.0.15, Dexie ^4.4.5, Vite ^8.2.2 dan Hono ^4.13.7. Citra memakai Bun 1-alpine. Salinan untuk menjalankan server hanya membawa sebagian berkas dari `src`. Periksa setiap modul bersama dalam paket akhir. |
| [Server](../server/index.ts) dan [data](../server/db.ts) | Satu aplikasi melayani halaman, API, PIN dan pengalihan. SQLite menyimpan kode, tujuan dan kejadian. Domain berasal dari `VITE_APP_DOMAIN`. Pengaturan saat membangun dan menjalankan aplikasi perlu sama. |
| [Sesi](../src/stores/useAuthStore.ts) dan [daftar](../src/stores/useLinkStore.ts) | Ada penjaga respons lintas sesi. Pilihan QR bergantung pada kecocokan alamat pendek. Hak admin lama dapat meliputi tautan lain. |
| [Grafik](../src/stores/useAnalyticsStore.ts) dan [layar](../src/components/analytics/AnalyticsView.tsx) | `getDailyStats` sudah menggeser waktu tujuh jam dan memakai hari UTC untuk label. [Uji yang dibaca](../src/stores/useAnalyticsStore.test.ts) memakai hari berjalan. Batas jam spesifik tetap perlu dibuktikan. |
| [Hasil](../src/components/shortener/ResultCard.tsx), [Studio](../src/components/qr/QRStudioCanvas.tsx), [penyimpanan luring](../public/sw.js) | QR hasil memuat `shortUrl`. Studio menggambar alamat pilihan. Penangan luring mengecualikan API, tetapi juga dapat melayani navigasi dari simpanan lama. |

## Usulan bentuk sistem

Pertahankan aplikasi dan basis data yang sama agar perubahan, riwayat dan angka dapat disimpan dalam satu transaksi. Belum ada bukti volume yang memerlukan layanan baru. Pisahkan tanggung jawab di dalam server. Komponen layar membaca hasil layanan melalui penyimpanan sesi. Hanya lapisan data yang menulis SQLite. Pengiriman email berlangsung di luar transaksi.

```mermaid
flowchart TD
  A[Masuk dan pengaturan akun] --> B[Permintaan pemulihan]
  B --> C[(SQLite)]
  B --> D[Kotak uji terisolasi]
  D --> E[Halaman sandi baru]
  E --> F[Periksa dan cabut sesi]
  F --> C
  G[Tautan, Studio dan Kampanye] --> H[Periksa sesi dan pemilik]
  H --> I[Edit, jadwal, laporan dan kelompok]
  I --> C
  J[Kode biasa atau QR] --> K[Status efektif dan PIN]
  K -->|Tertutup| L[Halaman tanpa tujuan]
  K -->|Diizinkan| M[Catat satu kejadian dan baca tujuan]
  M --> C
  M -->|Tersimpan| N[Alihkan]
```

### Sebelum fitur

- **D4 → F0.** Rencanakan uji tiga peran dengan dua pemilik. Setelah izin lingkungan, pastikan basis data terisolasi, salinan dapat dipulihkan, konfigurasi admin dan sesi layak, pantauan kesehatan serta pengalihan tersedia. Inventaris kode lama dan contoh nyata perlu bukti tersendiri. Baris tautan tidak menyimpan domain asal.
- **F1.** Siapkan pemeriksaan otomatis dan uji cepat di lingkungan uji. Bekukan jam, uji 23.59, 00.00, 06.59 dan 07.00 WIB dengan zona perangkat berbeda dan bulan berganti. Cocokkan waktu sumber, label dan tabel. Jika lolos, pertahankan rumus. Jika gagal, perbaiki sebelum menggunakan grafik untuk laporan baru.
- **Setiap tahap.** Tunggu acuan disetujui sebelum implementasi. Ikuti urutan uji mandiri, pemeriksaan independen, pencocokan PRD dan penerimaan bukti sebelum lanjut. Jika sesi berganti, tutup rincian, kosongkan data dan isian, abaikan respons terlambat termasuk unduhan. Jangan melanjutkan tindakan sesi sebelumnya. Ketika hasil tulis meragukan, baca keadaan server lebih dulu. Menutup dialog tidak membatalkan transaksi.

## PRD-08 · Lupa password

Pisahkan pemulihan dari aktivasi pertama. Tampilkan balasan netral yang sama. Kirim hanya ke kotak uji bagi akun aktif bersandi yang berhak. Membuka email hanya memuat halaman mandiri. Saat Simpan, ubah sandi, konsumsi bukti sekali pakai dan batalkan seluruh sesi akun sebagai satu pekerjaan. Masuk lagi secara biasa. Jangan klaim tautan tamu saat reset.

Usulan untuk pertanyaan D2 tersedia di [batas pemulihan](SECURITY.md#prd-08--pemulihan-akun). Masa berlaku 15 menit, jeda 60 detik dan sandi baru 15–128 karakter masih usulan. Ambil kebijakan dari satu konfigurasi. Untuk produksi, keputusan per akun lama, kendali kotak admin dan kesiapan email nyata belum terbukti. Tahan pengiriman nyata.

## PRD-09 · Ganti tujuan

1. **Langsung** menggambar alamat persis yang dimasukkan. Studio tidak dapat menulis ulang isi gambar tercetak.
2. **Lewat Osela** memilih tautan dari daftar yang boleh diakses, memakai identitas tautan dan kode yang ada. Bila belum ada, arahkan ke pembuatan biasa lalu kembali dengan hasil pilihan. Tamu tetap mengikuti jatah lama tanpa hak edit. Jangan buat kode saat memilih, meninjau, mengunduh atau memulihkan.
3. Tampilkan alamat tercetak, tujuan yang boleh dilihat dan masa aktif. Ikat pratinjau ke sesi, jenis, identitas, alamat dan tampilan. Perubahan pilihan membatalkan pratinjau lama. Unduh hanya saat semuanya masih cocok. Pisahkan alamat QR dari `shortUrl` agar pilihan, hapus dan pemulihan antartab tidak rusak.
4. Pemilik membandingkan alamat lengkap. Simpan hanya jika versi tujuan masih sama. Usulan Pulihkan memilih nilai **sebelum** pada entri yang ditinjau. Tambahkan entri baru dengan waktu server. Bila konflik, muat ulang, pertahankan usulan terpisah dalam sesi yang sama, lalu minta tinjauan baru. Tautan dan QR memakai tujuan terbaru setelah transaksi berhasil.

## PRD-10 · Statistik per tautan

**Masalah yang terlihat di kode.** `GET /qr/:slug` mencatat pindai sebelum pemeriksaan PIN selesai. `POST /:slug/verify` mencatat klik. Satu alur QR ber-PIN dapat menambah dua hitungan. Pindahkan pencatatan ke satu titik setelah semua syarat lolos. Pakai titik ini juga untuk tautan biasa.

Usulan sejak aktivasi 10, semua pembuat QR lewat Osela, termasuk Beranda, Studio dan kelak poster, mengisi `/qr/:slug`. Salin tetap `/:slug`. Sebelum 10, pertahankan alamat cetak yang berlaku. QR lama berisi jalur biasa tetap berfungsi dan kunjungannya setelah aktivasi dibaca sebagai **jalur biasa**, tanpa kesimpulan tentang perangkat. Gambar langsung ke situs lain tidak menghasilkan kejadian Osela.

Bandingkan tujuh hari WIB dari kejadian yang sama untuk grafik dan tabel. Batas klasifikasi mengikuti penanda pencatatan baru, termasuk untuk kode lama. Jangan menyimpulkan asal dari tanggal pembuatan kode. Beri keterangan tentang kemungkinan hitungan PIN lama. Lihat [aturan angka](DATABASE.md#prd-10--kejadian-dan-tujuh-hari).

## PRD-11 · Jeda dan jadwal

Satu fungsi server menentukan pratinjau, status sesudah simpan dan izin pengunjung. Hitung ulang setiap permintaan, termasuk sesudah PIN. Tidak perlu pekerjaan terjadwal. Gunakan jam server, masukan sampai menit WIB, keputusan sampai milidetik. Jika kedaluwarsa dan jeda bersamaan, usulan tampilkan “Tautan sudah berakhir.” Jeda tetap tersimpan. Lanjutkan hanya melepas jeda. Rincian prioritas ada di [API](API.md).

## PRD-12 · Kampanye

Usulan satu hingga tiga pilihan berbeda dari WhatsApp, Instagram dan Poster. Satu tujuan tervalidasi menjadi satu kelompok dengan kode berbeda per pilihan. Simpan semua atau tidak satu pun. Bila jawaban hilang, periksa permintaan yang sama. Setelah tersimpan, kegagalan unduhan hanya mengulang pembuatan gambar. Gunakan tujuh hari WIB yang sama dengan 10. Label versi tetap mengikuti kode. Contoh poster D2 menampilkan kode singkat, usulan isi gambar memakai jalur QR lengkap yang juga ditampilkan sebelum unduh.

## Kompatibilitas dan pemulihan versi

- Pertahankan `osela.id`, aturan pengalihan jalur dan parameter `okus.me`, kode lama, verifikasi PIN, klaim tamu serta bentuk respons lama. Jangan mengubah DNS. Pengalihan domain tidak menghitung kunjungan. Uji sampai tujuan, bukan hanya respons halaman aplikasi.
- Usulan simpan luring hanya untuk aset statis yang diizinkan. Jangan simpan halaman reset, PIN, kode publik, respons privat atau pengalihan. Bersihkan entri dinamis versi terdahulu saat pembaruan penangan luring. Uji instalasi lama dan tab lama. Tanpa jaringan, tampilkan status tidak tersedia.
- Aktifkan per tahap sesudah migrasi tambahan dan pembaca yang kompatibel tersedia. Saat kegagalan, hentikan penulisan fitur terkait, simpan bukti, pertahankan data. Untuk 08 hentikan penerbitan dan batalkan permintaan terbuka. Pertahankan pemeriksaan sesi baru. Untuk 09 sembunyikan edit, layani tujuan terakhir yang sah. Untuk 10 sembunyikan laporan yang salah, pertahankan jalur QR dan pencatatan tunggal. Untuk 11 bekukan pengaturan, tetap tegakkan jam dan jeda. Untuk 12 hentikan pembuatan, pertahankan kode dan hasil percobaan ulang.
- Jangan kembali ke versi yang menerima sesi yang sudah dicabut atau membuka tautan tertutup. Bila versi aman tidak ada, tutup akses terdampak dan perbaiki ke depan. Pemulihan basis data adalah langkah terpisah di [DATABASE](DATABASE.md). Belum ada tindakan terhadap lingkungan aktif.

## Catatan serah terima untuk D4

Gunakan [tingkat uji PRD](PRD.md) per risiko. Minimal untuk tampilan rutin, Medium untuk grafik, jadwal dan kampanye, Full untuk pemulihan, izin, integritas dan data. Untuk setiap baris rencanakan hasil yang diharapkan, keadaan gagal, bukti sebelum dan sesudah, serta pemeriksaan setelah berganti akun. Rincian aksesibilitas, gerak dan ukuran layar mengikuti [D2](DESIGN_SYSTEM.md). Ini bahan matriks, belum hasil uji.

| Tahap | Pembeda yang perlu dibuktikan |
|---|---|
| F0 dan F1 | Salinan pulih tanpa kehilangan tulisan terakhir yang termasuk cadangan. Satu kode lama sampai tujuan sebenarnya. Empat batas WIB cocok di dua zona perangkat. |
| 08 | Bandingkan akun aktif, nonaktif, tanpa sandi, khusus Google dan alamat asing. Buka dua surat berurutan, ajukan dua Simpan serentak, uji batas waktu tepat dan sesi lama di perangkat lain. |
| 09 | Dua penyunting versi sama, satu pemenang. Sisipkan kunjungan di antara baca dan simpan. Periksa QR cetak yang sama sebelum, sesudah dan setelah pemulihan. |
| 10 | Buka QR ber-PIN, masukkan PIN salah lalu benar lalu kirim ulang. Hanya satu kejadian QR baru. Bandingkan 4 + 3 + 2 dengan 5 + 4 serta data yang waktunya tidak memadai. |
| 11 | Lakukan verifikasi PIN sesudah batas akhir. Coba jeda tepat saat kedaluwarsa. Pastikan halaman, header dan hitungan tidak membuka tujuan. |
| 12 | Gagalkan penyimpanan kode ketiga, hilangkan balasan setelah penyimpanan lengkap, ulangi kunci secara bersamaan, lalu gagalkan unduhan saja. Cocokkan 3 + 2 + 1 = 6. |

Keputusan untuk tinjauan sebelum implementasi meliputi kebijakan email dan sandi, pemilihan kode, pengelompokan kejadian lama, batas waktu bersamaan, kombinasi versi dan nasib tautan kampanye ketika dihapus. Acara nyata, volume, biaya dan lingkungan produksi berada di luar D3.
