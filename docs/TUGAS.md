successfully downloaded text file (SHA: 64155ad95b47ee221dfb23c61243c673b52c3504)
# Urutan kerja Osela
[PRD](PRD.md) · [Alur](UX_FLOWS.md) · [Desain](DESIGN_SYSTEM.md) · [Arsitektur](ARCHITECTURE.md) · [Rencana uji](TESTING.md)

## Pelaksanaan 1 Januari 2027

D1–D4 selesai disusun pada 724b8d2. Pemilik mengarahkan pelaksanaan tugas sesuai pembagian. Gunakan acuan tersebut untuk pengerjaan dan pengujian di branch pengembangan dengan data terpisah. Usulan angka dan batas layanan tetap perlu dibuktikan.

Tahap aktif F0, menunggu bukti. Syahbandar mencatat kondisi layanan dan pengalihan serta kesiapan cadangan tanpa membuka data pribadi. Juru Jaga memeriksa pemulihan terisolasi dan mencatat hasil per butir. Bedakan simulasi dengan bukti produksi.

Bukti Syahbandar untuk F0 ada di [laporan_f0_syahbandar.md](laporan_f0_syahbandar.md): layanan dan pengalihan normal, CORS masih terbuka, header keamanan belum ada, TLS minimum 1.0, dan pengambilan cadangan tertahan karena belum ada jalan masuk ke server C.

Saat bukti memenuhi kriteria, langsung lanjut ke tahap berikutnya tanpa menunggu instruksi ulang. Jika gagal, pemilik tugas memperbaiki lalu menyerahkan bukti ulang. Jika tertahan, catat penyebab dan lanjutkan bagian yang tidak bergantung padanya. Untuk F1 buktikan batas hari WIB sebelum mengubah rumus.

|Urut|Pemilik|Hasil dan syarat selesai|Menunggu|
|---|---|---|---|
|D1|Nakhoda|PRD, alur dan daftar tugas tersedia|Selesai|
|D2|Juru Hias|Desain 08–12, keadaan gagal, contoh gerak dan aksesibilitas|D1|
|D3|Juru Rancang|Arsitektur, data, API, keamanan, pemulihan dan batas layanan email|D2|
|D4|Juru Jaga|Matriks uji, data contoh, kriteria berhenti dan bukti per tahap|D3|
|F0|Juru Jaga dan Syahbandar|Rencana cadangan dan simulasi pemulihan terisolasi, pemeriksaan konfigurasi sesi dan admin, pemantauan situs dan pengalihan, inventaris serta contoh tautan lama|D4 dan izin lingkungan terkait|
|F1|Juru Bangun lalu Juru Jaga|Pemeriksaan otomatis tiap perubahan, uji cepat setelah pemasangan uji, grafik WIB 23.59, 00.00, 06.59, 07.00|F0 lulus|
|08|Juru Bangun|Permintaan, email uji, ubah sandi, cabut sesi, integrasi login|F1|
|09|Juru Bangun|Pilihan QR, ubah, riwayat dan pulihkan|08 lulus|
|10|Juru Bangun|Jalur QR, hitungan dan perbandingan|09 lulus|
|11|Juru Bangun|Kontrol waktu dan halaman pengunjung|10 lulus|
|12|Juru Bangun|Pembuatan kelompok dan laporan|11 lulus|

Setiap tahap 08–12 diakhiri uji mandiri, verifikasi independen Juru Jaga dan pencocokan PRD oleh Nakhoda. Catat revisi, lingkungan, hasil aktual dan bukti. Uji tiga peran, dua pemilik berbeda, pembaca layar, tombol minimal 44 px, kontras, HP nyata bila tersedia, pemasangan aplikasi dan QR cetak. Laporkan yang belum diuji. Nakhoda menyiapkan panduan dan catatan rilis setelah perilaku terbukti. Tidak ada penggabungan ke main, perubahan produksi atau penggantian email admin dalam tugas ini.
