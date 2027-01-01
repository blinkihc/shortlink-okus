# Urutan kerja Osela
Draf · [PRD](PRD.md) · [Alur](UX_FLOWS.md). Kerjakan satu tahap sampai bukti diterima sebelum tahap berikutnya. Semua pekerjaan aplikasi menunggu acuan produk, desain dan arsitektur disetujui. Tes nanti di branch baru dengan data terpisah.

|Urut|Pemilik|Hasil dan syarat selesai|Menunggu|
|---|---|---|---|
|D1|Nakhoda|PRD, alur dan daftar tugas tersedia|Draf ini|
|D2|Juru Hias|Desain 08–12, keadaan gagal, contoh gerak dan aksesibilitas|D1|
|D3|Juru Rancang|Arsitektur, data, API, keamanan, pemulihan dan batas layanan email|D2|
|D4|Juru Jaga|Matriks uji, data contoh, kriteria berhenti dan bukti per tahap|D3|
|F0|Juru Jaga dan Syahbandar|Rencana cadangan dan simulasi pemulihan terisolasi, pemeriksaan konfigurasi sesi dan admin, pemantauan situs dan pengalihan, inventaris serta contoh tautan lama|D4 dan izin lingkungan terkait|
|F1|Juru Bangun lalu Juru Jaga|Pemeriksaan otomatis tiap perubahan, uji cepat setelah pemasangan uji, grafik WIB 23.59, 00.00, 06.59, 07.00|F0 dan persetujuan acuan|
|08|Juru Bangun|Permintaan, email uji, ubah sandi, cabut sesi, integrasi login|F1|
|09|Juru Bangun|Pilihan QR, ubah, riwayat dan pulihkan|08 lulus|
|10|Juru Bangun|Jalur QR, hitungan dan perbandingan|09 lulus|
|11|Juru Bangun|Kontrol waktu dan halaman pengunjung|10 lulus|
|12|Juru Bangun|Pembuatan kelompok dan laporan|11 lulus|

Setiap tahap 08–12 diakhiri uji mandiri, verifikasi independen Juru Jaga dan pencocokan PRD oleh Nakhoda. Catat revisi, lingkungan, hasil aktual dan bukti. Uji tiga peran, dua pemilik berbeda, pembaca layar, tombol minimal 44 px, kontras, HP nyata bila tersedia, pemasangan aplikasi dan QR cetak. Laporkan yang belum diuji. Nakhoda menyiapkan panduan dan catatan rilis setelah perilaku terbukti. Tidak ada penggabungan ke main, perubahan produksi atau penggantian email admin dalam tugas ini.
