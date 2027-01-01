# Osela | Pengembangan setelah redesain
Draf 1 Januari 2027 · [Alur](UX_FLOWS.md) · [Pembagian kerja](TUGAS.md)

Tujuan utama adalah memulihkan akses secara mandiri dan mempertahankan nilai QR yang sudah dicetak. PRD-01–06 mencakup redesain dan akses. PRD-07 sudah dipakai untuk domain. Nama branch awal tidak menentukan penomoran.

## Batas bersama
Tamu tetap bisa memakai fitur publik dengan batas lama. Member dan admin hanya mengelola tautan sendiri dalam fitur baru. Periksa pemilik pada setiap operasi. Saat akun berganti, kosongkan data dan abaikan respons sesi lama. Pertahankan kode lama, pengalihan okus.me, PIN, masa aktif dan riwayat. Tanpa migrasi domain, perubahan email admin, biaya, atau rilis produksi.

## PRD-08 | Lupa password
Dari login, pemilik akun bersandi dapat menerima tautan email sekali pakai dan masuk kembali dengan sandi baru. Respons permintaan sama untuk alamat dikenal dan tidak dikenal. Batasi permintaan berulang. Usulan masa berlaku 15 menit. Permintaan baru membatalkan tautan sebelumnya. Membuka email tidak menghabiskan tautan. Setelah berhasil, tolak pemakaian ulang, sandi lama dan sesi lama. Jangan mengaktifkan akun nonaktif atau membuat sandi untuk akun khusus Google. Gunakan kotak email uji terisolasi. Kesiapan pengiriman produksi dan biaya belum diketahui.

## PRD-09 | Ganti tujuan
Pemilik meninjau alamat lama dan baru, menyimpan tujuan yang lolos aturan pembuatan tautan, melihat waktu perubahan dan bisa kembali ke tujuan sebelumnya. Simpan riwayat per perubahan. Tolak perubahan bersamaan yang menimpa versi terbaru. QR pendek yang sama membuka tujuan baru setelah penyimpanan, lalu tujuan lama setelah pemulihan. QR langsung tidak dapat diubah. Kegagalan tidak mengubah tujuan.

## PRD-10 | Statistik per tautan
Prasyarat semua grafik adalah pergantian tanggal pada 00.00 WIB, termasuk klik sampai 06.59. Tampilkan tujuh hari termasuk hari ini, hari kosong bernilai nol. Hitung satu kunjungan berhasil sekali. Bedakan jalur QR baru, tautan biasa baru dan gabungan lama tanpa menebak asal. Jumlah bagian sama dengan total. Tandai perubahan tujuan dan pisahkan angka sebelum dan sejak perubahan terakhir berdasarkan waktu kejadian.

## PRD-11 | Jeda dan jadwal
Pemilik bisa menjeda, melanjutkan dan menetapkan rentang WIB. Awal termasuk, akhir tidak. Tolak akhir sebelum atau sama dengan awal. Jeda manual mengalahkan jadwal. Melanjutkan tidak menghapus PIN, batas kedaluwarsa atau jadwal. Di luar waktu aktif jangan buka tujuan atau tambah hitungan.

## PRD-12 | Kampanye
Masukkan satu tujuan dari HP, pilih WhatsApp, Instagram dan poster. Hasil berupa dua tautan dan satu QR dengan tiga kode berbeda. Simpan bersama atau batalkan seluruhnya jika gagal. Cegah duplikasi saat mencoba ulang. Bandingkan angka per kode, total dan tren harian. Label mengikuti kode meski diteruskan. Contoh uji 3 + 2 + 1 menghasilkan 6. Uji acara nyata menyusul terpisah.

## Verifikasi
Minimal untuk tampilan rutin sesuai acuan lama. Medium untuk grafik, jadwal dan kampanye karena kesalahan memengaruhi keputusan pengguna. Full untuk pemulihan, akses, integritas perubahan tujuan dan data karena risiko pengambilalihan akun atau kehilangan data. Volume nyata belum diketahui. Data salah, akses keliru atau alur utama gagal menahan kelulusan.

## Riwayat perubahan
1 Januari 2027 · Permintaan penyusunan berurutan sampai pembagian tugas, tanpa konfirmasi lanjutan. Rincian di atas usulan kerja untuk branch uji. Implementasi dan hasil tes belum tercatat.
