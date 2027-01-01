---
name: Osela
description: Draf D2 untuk PRD-08 sampai PRD-12. Sela, Kunyit, Familjen Grotesk dan logo A · Celah.
colors:
  canvas: "#F7F7F5"
  surface: "#FFFFFF"
  ink: "#1C1A14"
  muted: "#5C5E63"
  line: "#DEDED9"
  border: "#85868A"
  soft: "#EFEDE4"
  field: "#FFD84A"
  field-muted: "#4F4517"
  primary: "#1C1A14"
  pressed: "#3A362A"
  on-primary: "#FFFFFF"
  error: "#A3261B"
  error-bg: "#FAEBE8"
typography:
  display: { fontFamily: "Familjen Grotesk", fontSize: 36px, fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.045em" }
  heading: { fontFamily: "Familjen Grotesk", fontSize: 22px, fontWeight: 700, lineHeight: 1.273 }
  body: { fontFamily: "Familjen Grotesk", fontSize: 17px, fontWeight: 400, lineHeight: 1.412 }
  label: { fontFamily: "Familjen Grotesk", fontSize: 15px, fontWeight: 600, lineHeight: 1.333 }
spacing: { xs: 4px, sm: 8px, md: 16px, form: 18px, lg: 24px, section: 32px }
rounded: { input: 16px, sheet: 28px, dialog: 32px, pill: 999px }
components:
  button-primary: { backgroundColor: "{colors.primary}", textColor: "{colors.on-primary}", rounded: "{rounded.pill}", height: 56px }
  input: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", rounded: "{rounded.input}", height: 52px }
---

# Osela · Panduan desain pengembangan

**D2 · Draf 1 Januari 2027 · Juru Hias.** Acuan D1 di [b768e6e](https://github.com/blinkihc/shortlink-okus/commit/b768e6eab3e64017824d77718515c5c0f4ba2ef3) · [PRD](PRD.md) · [Alur](UX_FLOWS.md) · [Urutan kerja](TUGAS.md).

## Overview

Pemilik kedai yang lupa sandi perlu masuk kembali dari HP, mengganti menu tanpa mengganti stiker, lalu membaca hasilnya. Panitia acara perlu menutup pendaftaran tepat waktu dan membandingkan kode yang dibagikan. Satu alamat pendek yang tetap terlihat menghubungkan pekerjaan itu. Seluruh alamat, angka dan waktu di bawah adalah contoh.

Arah Sela, Kunyit, Familjen Grotesk dan logo A · Celah mengikuti redesain yang sudah dipilih. **Alur baru masih usulan.** Dokumen ini tidak menyatakan fitur sudah terpasang atau teruji. PRD-07 untuk domain. Ikuti D2 → D3 → D4 → F0 → F1 → 08 → 09 → 10 → 11 → 12 sesuai syarat tiap tahap di TUGAS. Selesaikan batas hari WIB di F1 sebelum memakai grafik.

**Batas peran.** Pemulihan dimulai dari Masuk. Tamu mempertahankan fitur publik dan jatah lama, termasuk Salin dan “Masuk untuk lanjut”. Pertahankan akses Studio yang sudah ada. Dalam fitur baru, member dan admin hanya mengelola dan melihat rincian milik sendiri. Pada milik orang lain jangan tampilkan pintasan baru, riwayat atau angka privat. Jika halaman privat dibuka tanpa hak, tampilkan “Data ini tidak tersedia untuk akunmu.” dan jalan kembali. Sertakan pemeriksaan pemilik di server dalam rancangan D3.

**Akun berganti atau sesi berakhir.** Segera kosongkan panel, data, isian, hasil salin di layar dan status sementara akun sebelumnya. Abaikan balasan yang datang terlambat. Pada layar privat, tampilkan “Sesimu berakhir. Masuk lagi untuk melanjutkan.” saat sesi putus. Setelah masuk, muat hak akses dan data baru sebelum membuka kembali bagian privat. Jangan menjalankan ulang tindakan lama.

## Colors

Padanan dari [warna aplikasi](../src/index.css). Nama utama di atas mengikuti peran. `primary` dan `on-primary` merujuk ke `action` dan `on-action` di aplikasi. Tabel ini menetapkan nilai desain. Kontras aktual perlu diperiksa saat implementasi.

| Peran | Terang | Gelap | Pemakaian |
| --- | --- | --- | --- |
| Latar / bidang | #F7F7F5 / #FFFFFF | #151411 / #201E19 | Halaman / panel dan isian |
| Teks / keterangan | #1C1A14 / #5C5E63 | #FAF9F4 / #ABADB3 | Judul, alamat, angka / penjelasan pada bidang |
| Garis / tepi | #DEDED9 / #85868A | #35322A / #74767D | Pemisah baris / batas isian |
| Lembut | #EFEDE4 | #2E2A1D | Tombol kedua dengan warna teks utama |
| Ladang / keterangan | #FFD84A / #4F4517 | #332A0A / #CFC59C | Latar bagian atas / keterangan khusus di atasnya |
| Aksi / teks tombol | #1C1A14 / #FFFFFF | #FFD84A / #1C1A14 | Satu aksi utama per langkah |
| Aksi ditekan | #3A362A | #EDC22C | Hanya selama ditekan |
| Pesan gagal / alas | #A3261B / #FAEBE8 | #FFB4A8 / #3A211E | Ikon peringatan, kalimat penyebab dan pemulihan |

Di Analitik, pakai teks utama di atas bidang untuk label kecil. Hindari tulisan putih di atas Kunyit. Angka nol tetap memakai warna teks utama. Tampilkan status dengan kata, ikon dan posisi yang konsisten pada kedua tema.

## Typography

Gunakan Familjen Grotesk yang sudah tersedia di aplikasi, bobot 400–700. Judul halaman Tautan dan laporan 36 px, 30 px hingga lebar 340 px, 52 px di desktop. Studio mempertahankan 32 dan 44 px. Judul panel 22/28 px. Isi dan tombol 17/24 px, label serta bantuan 15/20 px, sumbu 13/16 px. Angka sejajar per digit. Tulis “1.280 kunjungan”, “7 Jan 2027, 09.30 WIB”. Saat membandingkan kejadian dalam satu menit, sertakan detik bila tersedia. Urutan mengikuti waktu kejadian penuh.

## Layout

| Ruang | HP sampai 599 px | Tablet 600–899 px | Desktop mulai 900 px |
| --- | --- | --- | --- |
| Isi | Tepi 16 px sampai 360 px, lalu 20 px. Satu kolom | Tepi 20 px. Formulir maks. 560 px di tengah | Tepi 24 px, isi maks. 1.080 px, sela 32 px antarkolom |
| Navigasi | Kepala 60 px. Sisakan 69 px dan area aman bawah | Sama dengan HP | Kepala 64 px, menu pekat bergaris 1 px di atas |
| Dialog singkat | Lembar bawah maks. 94% tinggi layar yang tersedia. Isi 24 px vertikal dan 20 px horizontal | Lembar bawah, isi dipusatkan | Dialog tengah 440 px, isi 32 px. Perbandingan dua alamat maks. 760 px |
| Rincian panjang | Halaman dengan Kembali di atas dan satu area gulir | Sama, grafik dapat melebar | Grafik dan rincian berdampingan jika keduanya muat. Kembali ke satu kolom saat diperbesar |

Urutan baca tetap dari atas ke bawah, lalu kiri ke kanan. Biarkan alamat, judul dan label panjang turun baris. Jika papan ketik terbuka, gulir isian aktif dan pesan terkait ke area yang terlihat. Hindari tombol tetap yang menutup isi. Jika alamat perlu disalin secara manual, sediakan teks yang bisa dipilih dengan papan ketik. Pertahankan posisi gulir, pencarian dan saringan saat kembali dalam akun yang sama.

## Elevation & Depth

Bidang warna datar memisahkan pembuka dan ruang kerja. Pisahkan baris dengan garis 1 px. Pakai satu dialog di atas latar yang diredupkan seperti [dialog akun](../src/components/auth/account.css). Ganti isi saat berpindah langkah. Jangan menumpuk dialog, memudarkan menu atau menambahkan bayangan tebal.

## Shapes

Pertahankan logo Celah 78 × 24 px, arang saat terang dan Kunyit saat gelap. Ambil ilustrasi dari bentuk cincin Osela yang sudah ada. Dua ujung terpisah menandai langkah pemulihan, satu garis keluar dari O menuju alamat baru pada pratinjau, tiga garis berkode menandai hasil kampanye. Letakkan satu motif saja di tepi pembuka atau ruang kosong. Hilangkan dahulu saat ruang sempit. Biarkan area putih QR, alamat, isian dan grafik bebas hiasan. Sudut lembar atas 28 px, dialog desktop 32 px, isian 16 px.

## Motion & Micro-interaction

Contoh berikut berupa urutan tampilan untuk implementasi nanti. Waktu gerak tidak menentukan waktu proses. Hormati preferensi minim gerak perangkat sejak tampilan pertama.

| Pemicu | Awal → perubahan → akhir | Saat gerak dikurangi |
| --- | --- | --- |
| Buka panel | HP naik 48 px dalam 220 ms. Desktop naik 12 px dari skala 98% dalam 220 ms. Perlambat menjelang akhir | Langsung pada posisi akhir |
| Tekan Simpan | Selama 120 ms warna tombol menjadi warna tekan. Ganti label menjadi “Menyimpan…” sampai dijawab. Setelah berhasil, ganti dengan centang dan ringkasan nyata | Label dan hasil sama, tanpa perpindahan |
| Salin satu versi | Setelah penyalinan berhasil, ikon salin berganti centang selama transisi 120 ms. “Tersalin” bertahan 2 detik, lalu kembali ke “Salin”. Lebar tombol tetap | Ganti tulisan seketika. Pesan tetap diumumkan |
| Gagal | Hentikan penanda proses. Buka pesan dekat penyebab tanpa menggoyang isian. Pesan bertahan sampai diperbaiki | Sama |

Jangan menjalankan animasi berulang, menghitung angka dari nol atau mengganti fokus karena waktu habis. Status penting tetap terlihat setelah gerak selesai.

## Voice & Content Strategy

Gunakan kalimat singkat yang menjelaskan apa yang terjadi dan tindakan yang tersedia. “Belum ada kunjungan” hanya setelah data berhasil dimuat. Saat hasil simpan belum pasti, tulis “Hasil penyimpanan belum diketahui. Periksa lagi.” Jangan menjanjikan perubahan berhasil atau gagal sebelum ada kepastian. Tulis “WIB” di dekat isian dan angka yang dipengaruhi waktu.

## Components

- **Navigasi.** Pertahankan Beranda, Studio QR, Tautan, Analitik dan Profil. Di baris Tautan, pertahankan Salin, QR dan Lainnya. Usulan pintu masuk untuk pemilik di Lainnya adalah Ganti tujuan, Statistik dan Atur waktu, dikelompokkan sebelum Hapus. Riwayat ada di Ganti tujuan. Kampanye diusulkan sebagai bagian Tautan. Semua jalur baru memakai nama yang sama di HP dan desktop.
- **Isian.** Label terlihat 8 px di atas isian, jarak antarkelompok 18 px. Tinggi awal 52 px, tepi 1 px, ruang dalam horizontal 16 px. Saat salah, beri tanda, teks penyebab dan cara memperbaiki, lalu arahkan fokus ke isian salah pertama. Pesan memakai alas gagal, ruang dalam 12 × 16 px. Sediakan ruang untuk alamat utuh saat meninjau.
- **Tombol.** Bentuk kapsul. Utama minimal 56 px tinggi, kedua 48 px, sela 12 px. Batal mendahului Simpan. Tumpuk jika sempit. Bila perlu pengelompokan, gunakan judul dan baris pemisah. Batasi kartu pada hasil yang perlu disalin atau diunduh. Saat disorot, gunakan bidang Lembut untuk aksi netral dan garis bawah pada tautan. Fokus tetap terlihat saat diproses. Nonaktifkan hanya tindakan yang belum bisa dilakukan, tuliskan alasannya dan cegah ketukan ganda termasuk Enter berulang. Ikon garis 20–24 px mengikuti ikon aplikasi.
- **Pemuatan dan pemulihan.** Saat membuka, beri judul tetap dan “Memuat…”. Saat menyegarkan data akun yang sama, tandai angka sebelumnya sebagai belum diperbarui. Bila jaringan putus, simpan isian nonrahasia selama langkah dan sesi yang sama, tawarkan **Coba lagi**. Bila hasil perubahan belum pasti, periksa keadaan terbaru sebelum mengirim ulang. Jangan menyimpan sandi, PIN atau tautan pemulihan sebagai draf.

## Aksesibilitas

1. Satu judul utama per halaman, urutan subjudul sesuai alur. Gunakan tautan untuk berpindah, tombol untuk tindakan, pilihan tunggal untuk jenis QR dan kotak centang untuk versi kampanye. Setiap kelompok punya judul. Nama ikon mencakup objeknya, misalnya “Salin tautan Instagram”. Ilustrasi dekoratif diabaikan pembaca layar.
2. Semua sasaran interaktif minimal **44 × 44 px**. Bisa dijangkau dengan Tab dan Shift+Tab, diaktifkan dengan papan ketik dan dipakai tanpa menyeret atau mengarahkan tetikus. Fokus 3 px warna aksi berjarak 3 px, pada isian 2 px di tepi. Gunakan pemisah kontras bila latar sama dengan warna fokus.
3. Dialog bernama menahan fokus di dalamnya. Awali pada judul untuk perbandingan, isian pertama untuk formulir, Batal untuk konfirmasi pemulihan. Esc atau Tutup membatalkan sebelum pengiriman dan mengembalikan fokus ke pemicu. Saat proses berjalan, tutup tidak boleh diartikan sebagai pembatalan transaksi. Jika pemicu hilang, arahkan fokus ke judul daftar.
4. Hubungkan petunjuk dan kesalahan dengan isian. Umumkan status proses dan hasil sekali secara sopan. Gunakan peringatan segera untuk kegagalan yang menghalangi langkah. Jangan membacakan hitung mundur tiap detik. Ikon, pola dan teks melengkapi warna.
5. Target kontras teks biasa minimal 4,5 banding 1. Teks besar, grafik bermakna, tepi kontrol dan fokus minimal 3 banding 1 terhadap latarnya. Pertahankan fungsi saat teks diperbesar 200% dan lebar 320 px. Berikan tabel teks setara untuk setiap grafik. Ini kriteria pemeriksaan mendatang.

## PRD-08 · Lupa password

**Masuk → Lupa password? → Email → Kirim → Kembali ke Masuk.** Di tab Masuk, letakkan “Lupa password?” di bawah Kata sandi dan sebelum tombol Masuk. Pertahankan petunjuk aktivasi awal di tempatnya. Pisahkan pemulihan dari Daftar.

| Langkah | Yang dilihat pengguna | Penanganan |
| --- | --- | --- |
| Permintaan | “Pulihkan akses”, Email, Kirim, Kembali ke Masuk | Jika kosong atau format keliru, “Masukkan alamat email yang lengkap.” Pertahankan email ketika memperbaiki. |
| Menunggu | “Mengirim…” lalu **“Jika akun memenuhi syarat, petunjuk akan dikirim.”** | Teks, aksi, tampilan dan alur sama untuk alamat dikenal, tidak dikenal, akun nonaktif dan khusus Google. Tidak ada petunjuk status akun. |
| Kirim ulang | “Kirim ulang” dengan keterangan kapan tersedia. “Gunakan tautan dari permintaan terakhir.” | Ikuti jeda layanan tanpa mengungkap status akun. Setelah jeda, aktifkan tombol dan umumkan sekali. Jika jaringan gagal, beri Coba lagi sesuai batas layanan. |
| Email uji | Subjek “Atur ulang kata sandi Osela”. Tombol “Buat kata sandi baru”. “Jika kamu tidak meminta ini, abaikan email ini.” | Satu kolom, teks terbaca tanpa gambar. Beri tahu bahwa tautan sekali pakai. Tampilkan masa berlaku yang disepakati, jangan mengunci usulan 15 menit. |
| Dari email | “Kata sandi baru”, “Ulangi kata sandi baru”, Simpan. Tampilkan syarat yang berlaku sebelum mengisi | Membuka surat atau layar ini tidak menghabiskan tautan. Izinkan pengelola sandi dan tempel. Tombol tampilkan atau sembunyikan bernama sesuai kolom. |
| Koreksi | “Kedua kata sandi belum sama.” di bawah konfirmasi | Tetap di langkah ini, fokus ke konfirmasi. Jika jaringan gagal, minta isi ulang rahasia yang dibersihkan. |
| Tidak berlaku | “Tautan ini tidak berlaku. Minta tautan baru.” | Satu tampilan untuk tautan rusak, kedaluwarsa, digantikan atau terpakai. Sediakan Minta tautan baru dan Kembali ke Masuk. |
| Berhasil | “Kata sandi diperbarui. Masuk dengan kata sandi baru.” → Masuk | Bersihkan isian sandi. Akhiri sesi lama, tolak sandi dan tautan lama. Pengguna perlu masuk lagi. Akun nonaktif tetap nonaktif dan akun khusus Google tidak memperoleh sandi. |

**HP dan desktop.** Gunakan lembar akun di HP dan dialog 440 px di desktop. Tautan dari email membuka halaman mandiri satu kolom, maks. 440 px, tanpa daftar akun di belakangnya. Pada HP pendek, hilangkan ilustrasi agar tombol dan kesalahan mudah dicapai.

**Contoh gerak dan fokus.** Saat “Lupa password?” ditekan, ganti isi panel sekali, arahkan fokus ke Email. Setelah Kirim diterima, kedua ujung cincin di atas judul mendekat 4 px selama 180 ms untuk semua pemohon. Umumkan pesan netral. Dalam mode minim gerak, tampilkan langsung posisi akhir.

## PRD-09 · Ganti tujuan

**Studio QR → jenis → pratinjau → unduh.** Tempatkan dua pilihan di atas isian alamat. Tampilkan jenis dan alamat yang akan dimuat QR sebelum unduhan.

| Jenis | Petunjuk di dekat pilihan | Saat mengunduh |
| --- | --- | --- |
| Langsung | “Alamat tersimpan di QR. Jika alamat berganti, buat QR baru.” | Tampilkan alamat tetap. Jangan menawarkan perubahan tujuan dari gambar ini. |
| Lewat Osela | “QR berisi tautan pendek. Pemilik tautan dapat mengganti tujuannya.” | Bedakan alamat pendek yang dicetak dari tujuan saat ini. Jika ada batas masa aktif, tampilkan sebelum unduh. Tamu tidak mendapat hak edit baru. |

Saat dibuka dari tautan sendiri, gunakan kode yang dipilih. Jangan membuat kode baru ketika berganti pilihan, memuat pratinjau atau memulihkan tujuan. Bila belum ada kode, beri petunjuk untuk menyiapkan tautan pendek terlebih dahulu. Jika alamat berubah, singkirkan QR lama sampai pratinjau yang sesuai siap. Bila gagal, “QR belum siap. Coba lagi.” Unduhan tidak aktif sampai gambar cocok. Pertahankan desain pilihan pengguna. HP memakai pratinjau di atas, kontrol di bawah. Desktop mengikuti [Studio](../src/components/qr/studio.css) dengan pratinjau di kiri dan kontrol maks. 520 px di kanan.

**Tautan → Lainnya → Ganti tujuan.** Contoh tetap di atas formulir adalah `osela.id/menu`. Di bawahnya tampilkan “Tujuan sekarang” dengan `https://example.com/menu-desember.pdf` dan “Tujuan baru” dengan `https://example.com/menu-januari.pdf`. Bandingkan keduanya secara utuh sebelum **Batal** atau **Simpan**. Beri keterangan “Tautan dan QR yang memakai kode ini akan membuka tujuan baru.” Kode, PIN, masa aktif, statistik, riwayat dan pengalihan tautan lama tetap utuh.

- **HP** menumpuk kedua alamat. **Desktop** memakai dua kolom sama lebar dalam dialog 760 px. Perlihatkan nama host sejak awal dan seluruh jalur sampai akhir, termasuk perbedaan kecil. Urutan baca selalu sekarang lalu baru.
- **Kosong atau tidak valid.** “Masukkan tujuan baru.” Gunakan aturan yang sama dengan pembuatan tautan. Tampilkan alasan penolakan di tempat dan pertahankan tujuan sekarang. Batal mengembalikan fokus ke pemicu tanpa perubahan.
- **Simpan.** Setelah server mengonfirmasi, tampilkan “Tujuan diperbarui” dengan waktu WIB. Kegagalan yang terkonfirmasi mempertahankan tujuan lama. Jika ditolak, “Tujuan belum diubah. Periksa alamat dan coba lagi.” Jika versi berubah, “Tujuan sudah berubah di tempat lain. Muat ulang untuk membandingkan.” Hentikan Simpan dan Pulihkan sampai data terbaru dimuat. Pertahankan usulan lokal secara terpisah untuk ditinjau ulang. Jangan menimpa otomatis.
- **Riwayat.** Terbaru di atas. Tiap entri memuat waktu WIB, tujuan sebelum dan sesudah. Beri tanda “Saat ini”. Jika kosong, “Belum ada perubahan tujuan.” Jika gagal, “Riwayat belum bisa dimuat.” dan Coba lagi. **Pulihkan** menampilkan perbandingan tujuan sekarang dan tujuan sebelumnya, Batal lalu **Pulihkan tujuan**. Terapkan pemeriksaan versi yang sama. Pemulihan berhasil menambah entri baru tanpa menghapus riwayat.
- **Contoh gerak dan fokus.** Setelah Simpan atau Pulihkan berhasil, garis pada motif Celah beralih ke alamat aktif dalam 180 ms. Alamat tetap diam. Umumkan “Tujuan diperbarui” atau “Tujuan dipulihkan” beserta waktunya. Minim gerak langsung menampilkan status baru. Kembali ke baris kode yang sama.

## PRD-10 · Statistik per tautan

**Tautan → Statistik → total → tujuh hari → jalur → perubahan tujuan.** Tampilkan alamat pendek dan tanggal awal hingga hari ini dalam WIB di dekat judul. Labeli total dengan rentang yang sama seperti grafik dan tabel. Jangan menjumlahkan total sepanjang waktu dengan angka tujuh hari.

1. **Hari.** Urutkan dari enam hari lalu sampai hari ini. Tandai hari ini “Berjalan”. Hari dimulai pada 00.00 WIB. Dalam contoh 1–7 Jan 2027, kejadian 6 Jan 23.59 masuk tanggal 6. Kejadian 7 Jan 00.00, 06.59 dan 07.00 masuk tanggal 7. Hari tanpa kunjungan bernilai 0 bila pemuatan selesai.
2. **Jalur.** Satu kunjungan berhasil masuk tepat satu bagian. Contoh “Tautan biasa baru 4”, “QR baru 3”, “Gabungan lama 2” memberi total 9. Jelaskan “Data lama belum memisahkan klik dan pindai.” Jangan mengubah gabungan lama menjadi perkiraan klik atau pindai. Jangan menyimpulkan aplikasi asal dari jalur.
3. **Perubahan.** Tandai perubahan dengan garis dan label waktu WIB. Tampilkan waktu lengkap dalam daftar teks, termasuk jika ada beberapa perubahan pada hari yang sama. Untuk perubahan terakhir pukul 09.30, kejadian 09.29 masuk “Sebelum”, kejadian tepat 09.30 dan sesudahnya masuk “Sejak”. Gunakan waktu kejadian yang sebenarnya. Contoh 5 sebelum dan 4 sejak memberi total yang sama, 9. Ini cara kedua membaca sembilan kunjungan tersebut. Jika belum pernah berubah, tulis “Tujuan belum pernah diganti.” Jika perubahan di luar rentang, sebutkan tanggalnya dan batasi kedua hitungan ke rentang grafik.
4. **Data.** Sediakan “Lihat tabel” dengan judul periode, kolom Tanggal WIB, Tautan biasa baru, QR baru, Gabungan lama, Total dan baris jumlah. Tunjukkan perubahan pada tanggal terkait. Jika data tidak cukup untuk memisahkan waktu, jelaskan keterbatasannya. Jangan gunakan nol untuk nilai yang belum diketahui.

**HP dan desktop.** Di HP, angka utama diikuti satu batang total per hari setinggi area 200 px, rincian jalur dalam baris berlabel lalu tabel. Pada lebar plot di bawah 308 px, letakkan tombol hari berselang dua baris mengikuti urutan tanggal. Gunakan rincian vertikal per tanggal jika kolom tabel tidak muat. Desktop memakai plot 260 px, rincian di kanan dan tabel penuh di bawah. Pertahankan penanda tanggal tanpa bergantung pada sorotan tetikus.

**Menunggu, kosong dan gagal.** “Memuat statistik…” → “Belum ada kunjungan selama 7 hari ini.” dengan tujuh nol bila terkonfirmasi. Saat gagal awal, “Statistik belum bisa dimuat.” dan Coba lagi. Saat penyegaran gagal, beri tanda “Data terakhir” dan waktu, lalu Coba lagi. Jika jumlah bagian berbeda dari total, tandai data tidak lengkap dan jangan tampilkan perbandingan yang menyesatkan.

**Contoh gerak dan fokus.** Tekan tanggal untuk memperbarui rincian tanpa memindahkan fokus. Penanda berpindah dalam 180 ms, angka langsung berubah. Umumkan tanggal, total dan rincian hari terpilih sekali. Minim gerak langsung memilih hari. Grafik tidak tumbuh ulang saat memilih.

## PRD-11 · Jeda dan jadwal

**Tautan → Atur waktu → awal dan akhir WIB → pratinjau → Simpan.** Letakkan alamat pendek dan “Status saat ini” di atas. Pisahkan tombol **Jeda** atau **Lanjutkan** dari formulir jadwal. Beri label “Mulai (WIB)” dan “Berakhir (WIB)” pada kelompok tanggal serta jam. Di bawahnya tampilkan kalimat “Setelah disimpan” yang menyebut hasil efektif, termasuk jeda manual dan batas masa aktif yang sudah ada.

Contoh rentang pada 8 Jan 2027, pukul 08.00 sampai 17.00 WIB, untuk tautan yang masa berlakunya masih cukup.

| Keadaan | Pemilik | Pengunjung |
| --- | --- | --- |
| Sebelum 08.00 | Belum dibuka · Mulai 08.00 WIB | “Tautan belum dibuka.” |
| Tepat 08.00 hingga sebelum 17.00 | Aktif · Berakhir 17.00 WIB | Ikuti alur yang berlaku, termasuk PIN bila ada |
| Dijeda secara manual dalam rentang | Dijeda · Lanjutkan | “Tautan sedang dijeda.” |
| Tepat 17.00 atau sesudahnya tanpa jeda | Berakhir | “Tautan sudah berakhir.” |
| Lanjutkan saat belum mulai atau sudah berakhir | Tampilkan hasil sesuai waktu, jangan langsung menulis Aktif | Tetap tertutup sampai syarat akses terpenuhi |

Jeda manual mengalahkan jadwal. Jika jadwal berubah saat dijeda, tulis “Jadwal disimpan. Tautan masih dijeda.” Lanjutkan hanya melepas jeda. Pertahankan PIN, jadwal dan kedaluwarsa. Bila masa aktif berakhir lebih awal, sebutkan batas efektif itu sebelum menyimpan. Halaman pengunjung yang tertutup hanya berisi identitas Osela dan status umum, tanpa alamat tujuan, tombol buka, rincian akun atau hitungan kunjungan. Akses yang tertahan tidak menambah statistik.

**HP dan desktop.** HP menyusun Mulai di atas Berakhir. Tanggal dan jam dapat dipisah ke baris sendiri. Desktop menyejajarkan dua kelompok dan menaruh pratinjau selebar keduanya. Jika salah satu isian rentang belum lengkap, tandai bagian yang perlu dilengkapi sebelum menyimpan. Pemilih waktu dapat digunakan lewat papan ketik. Nama tiap isian menyertakan awal atau akhir dan WIB. Pengunjung mendapat satu kolom maks. 440 px dengan ikon jeda atau jam serta judul yang dibaca lebih dahulu.

**Keadaan.** Bedakan “Memuat jadwal…” dari “Belum ada jadwal.” Jika gagal membaca, sediakan Coba lagi tanpa menawarkan perubahan dari nilai kosong. Untuk waktu sama atau terbalik, “Waktu berakhir harus setelah waktu mulai.” Fokus ke akhir. Bila penyimpanan gagal, pertahankan input dan status terkonfirmasi, tampilkan Coba lagi. Setelah Jeda, Lanjutkan atau Simpan, perbarui status berdasarkan hasil layanan. Hindari perubahan bersamaan selama permintaan belum selesai.

**Contoh gerak dan fokus.** Setelah Jeda disetujui, ikon jam berganti dua garis jeda dalam 120 ms. Fokus tetap di tombol yang menjadi Lanjutkan. Umumkan status efektif dengan teks. Minim gerak mengganti ikon langsung. Jangan menggerakkan jam atau membacakan waktu setiap detik.

## PRD-12 · Kampanye

**Kampanye → Baru → tujuan → pilih versi → Buat → hasil → Bandingkan.** Buka dengan penjelasan “Satu tujuan, kode berbeda untuk tiap versi.” Jika belum ada kampanye, tampilkan “Belum ada kampanye.” dan **Baru**. Bila daftar gagal dimuat, tampilkan Coba lagi.

**Contoh dari HP.** Panitia mengisi `https://example.com/daftar` sekali. Di bawah “Pilih versi”, tampilkan WhatsApp, Instagram dan Poster dengan keterangan jenis keluaran. Tiap baris dapat diketuk untuk mengubah pilihan. Tanpa pilihan, beri petunjuk “Pilih sedikitnya satu versi.” sebelum mengirim. Validasi tujuan di tempat. Ringkas pilihan di dekat Buat, misalnya “2 tautan dan 1 QR”. Jangan meminta alamat tujuan lagi.

| Versi contoh | Hasil setelah satu kelompok tersimpan | Aksi | Kunjungan contoh |
| --- | --- | --- | ---: |
| WhatsApp | osela.id/daftar-wa | Salin tautan WhatsApp | 3 |
| Instagram | osela.id/daftar-ig | Salin tautan Instagram | 2 |
| Poster | QR berisi osela.id/daftar-poster | Unduh QR poster | 1 |
| **Total** | **3 kode berbeda** | **Bandingkan** | **6** |

- **HP.** Satu kolom. Tampilkan tiap kode dekat aksi miliknya. QR poster memiliki ruang putih sendiri. Hasil diurutkan sama dengan pilihan. **Desktop.** Tampilkan ringkasan tujuan di kiri, versi dan hasil di kanan. Laporan memakai lebar penuh dengan judul tanggal dan zona waktu.
- **Pembuatan.** Setelah Buat, tahan pilihan dan cegah kirim ganda. Tulis “Menyiapkan versi…”. Tampilkan hasil hanya setelah semua kode tersimpan. Bila kelompok dibatalkan, “Kampanye belum dibuat. Pilihanmu masih ada.” Jika koneksi putus sebelum ada jawaban, “Memeriksa hasil pembuatan…”. Coba lagi harus memeriksa permintaan yang sama dan mengembalikan hasil yang sudah ada tanpa menggandakan kode. Jangan memperlihatkan keberhasilan sebagian.
- **Salin dan unduh.** Jika salin ditolak, pilih teks versi itu dan tampilkan “Salin alamat yang dipilih secara manual.” Bila berkas QR gagal dibuat setelah kelompok tersimpan, “QR belum bisa diunduh. Coba lagi.” Ulangi unduhan untuk kode yang sama. Pertahankan dua tautan lainnya.
- **Bandingkan.** Tampilkan total, angka per kode dan tren per hari dengan batas WIB serta tabel teks seperti PRD-10. Gunakan label kode dan jumlah di tiap baris. Tulis di dekat angka “Label mengikuti kode yang dibagikan. Jika tautan WhatsApp diteruskan ke Instagram, kunjungannya tetap masuk WhatsApp.” Pisahkan jalur kunjungan dari label versi. Bedakan “Belum ada kunjungan” dari “Laporan belum bisa dimuat.” Jika laporan gagal, hasil salin dan unduh yang sudah terkonfirmasi tetap tersedia bagi pemilik.
- **Contoh gerak dan fokus.** Saat ketiga kode siap, tiga garis pada motif pembuka terbuka bersama selama 180 ms. Pindahkan fokus sekali ke judul “2 tautan dan 1 QR siap”. Gunakan jumlah aktual. Salin hanya mengubah tombol versi terkait dan menyebut nama versinya saat diumumkan. Minim gerak langsung menampilkan hasil.

## Do's and Don'ts

- Bedakan alamat yang dicetak, alamat tujuan dan kode versi. Tunjukkan dampaknya sebelum pengguna menyimpan atau mengunduh. Pertahankan pengalihan `okus.me`, kode lama dan QR yang sudah beredar.
- Pertahankan formulir di layar saat memperbaiki kesalahan. Jangan tampilkan sandi, PIN atau isi tautan pemulihan dalam ringkasan, pemberitahuan atau contoh bukti.
- Jangan membuat dua menu utama untuk fitur yang sama, menambah tab keenam, menaruh tulisan di atas pola QR atau menyajikan angka contoh sebagai hasil produksi.

## Serah terima D3 dan D4

**BELUM DIPUTUSKAN.** Rincian berikut perlu dicocokkan dengan Nakhoda dan Juru Rancang sebelum implementasi. Urutan fitur tetap mengacu ke TUGAS.

| Fitur | D3 perlu menjelaskan | Bukti visual yang direncanakan untuk D4 |
| --- | --- | --- |
| 08 | Masa berlaku final, jeda kirim, aturan sandi, status netral, pencabutan sesi dan batas layanan email. Hanya kotak uji terisolasi | Permintaan identik, koreksi sandi, tautan tidak berlaku, masuk kembali dan sesi lama ditolak |
| 09 | Cara memilih atau memperoleh kode lewat Osela, hak pemilik, versi terbaru, riwayat dan waktu pemulihan | QR langsung dibandingkan QR pendek, konflik dua penyunting, tujuan sebelum, sesudah dan setelah dipulihkan pada QR cetak yang sama |
| 10 | Batas data lama dan baru, ketelitian waktu saat kejadian bersamaan, pemisahan jalur dan waktu perubahan | Empat batas WIB di F1, hari kosong, total per jalur, perbandingan sebelum dan sejak serta tabel yang setara |
| 11 | Sumber status efektif, ketelitian waktu dan pesan ketika jeda bertepatan dengan kedaluwarsa | Awal termasuk, akhir dikecualikan, jeda dan lanjut di luar rentang, halaman tertutup tanpa membuka tujuan atau menambah kunjungan |
| 12 | Kombinasi versi yang diizinkan, penyimpanan bersama, pengenalan percobaan ulang dan periode laporan | Tiga kode, putus jaringan tanpa duplikasi, salin per versi, QR poster dan 3 + 2 + 1 = 6. Acara nyata terpisah |

**Cakupan pemeriksaan nanti.** Minimal untuk tampilan rutin, Medium untuk grafik, jadwal dan kampanye, Full untuk pemulihan akun, hak akses, integritas perubahan tujuan dan data. Sertakan tamu, dua pemilik berbeda, admin, pergantian akun saat memuat, tema terang dan gelap, papan ketik, pembaca layar, gerak normal dan minim. Usulan ukuran 320 × 568, 390 × 844, 768 × 1024, 900 × 700 dan 1440 × 900. Catat HP fisik bila tersedia, pemasangan aplikasi dan QR cetak secara terpisah. Data salah, akses keliru atau alur utama gagal menahan kelulusan.

**Status D2.** Dokumen saja. Tidak ada hasil tes, perubahan aplikasi, migrasi, penggantian email admin, pengiriman email, biaya atau rilis dalam tahap ini.
