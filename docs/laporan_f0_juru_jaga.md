# Laporan verifikasi independen F0 — Juru Jaga

1 Januari 2027 · branch `fitur/PRD-07-11-pengembangan-osela` · HEAD `1235375` · perbaikan yang diperiksa `922373d` · acuan `66d7858` dan simulasi `d4e42c5`. Lingkungan terpisah: Bun 1.5.0, SQLite 3.45.1, Python 3.12.3, semua berkas uji di `/var/tmp/opencode/f0-independent` dengan izin `0600`. Tidak ada perubahan produksi, DNS, akun admin, email, atau data nyata. Tidak ada penggabungan ke `main`.

## Keputusan

**F0 TAHAN, belum lulus.** F0-01 sampai F0-06 terbukti pada salinan terpisah. F0-07 dan F0-08 belum tertutup. Gerbang D4 menahan F1 dan 08 selama F0-08 TAHAN, dan baris Full yang belum diuji menahan kenaikan tahap.

| ID | Status | Ringkas |
|---|---|---|
| F0-01 | LULUS (lokal), TAHAN (produksi) | Jalur, lingkungan, WAL, dan tujuan terpisah terbukti di salinan. Izin berkas salinan produksi belum dapat diperiksa. |
| F0-02 | LULUS | Cadangan dan pulih utuh, termasuk masuk akun pada salinan hasil pulih. |
| F0-03 | LULUS | Sumber/tujuan gagal dilaporkan; salinan baik tidak tertimpa. Ruang habis belum diuji. |
| F0-04 | LULUS | Asal asing ditolak, cookie HTTPS, sesi lama dicabut, lintas pemilik ditolak. |
| F0-05 | LULUS | Admin tanpa sandi tidak bisa masuk; bukti aktivasi tidak dapat dikarang. |
| F0-06 | LULUS (pengalihan), TAHAN (bukti rutin) | Kesehatan dan pengalihan `okus.me` benar. Rutin pemantauan belum terverifikasi dari akun ini. |
| F0-07 | TAHAN | Mekanisme terbukti dengan kode fiktif; inventaris dan contoh tautan lama nyata belum ada. |
| F0-08 | TAHAN | Tidak ada sumber status akun; aplikasi menyimpulkan "aktif" dari adanya sandi. |

## Pemeriksaan kode dan otomatis

- Riwayat yang diperiksa memuat `66d7858`, `d4e42c5`, dan `922373d`; HEAD `1235375`.
- `bun test`: **224 lulus, 1 disaring, 0 gagal**, 1924 `expect`, 33 berkas, 50,89 detik. Satu tes statistik 7 hari disaring karena bukan bagian F0.
- `tsc -b`: keluar 0. `oxlint`: keluar 0. `vite build`: keluar 0 (bundel 859,25 kB, peringatan ukuran, bukan kegagalan).
- Bundel klien tidak memuat `JWT_SECRET` atau sandi admin. `.env.example` tidak lagi memuat nilai rahasia; kunci sesi wajib diisi operator, minimal 32 karakter, dan nilai contoh ditolak saat mulai.

## F0-01 · Jalur, lingkungan, tujuan

- Salinan memakai jalur absolut, basis data dan tujuan cadangan di berkas berbeda dalam direktori uji, jurnal WAL, `synchronous=NORMAL`, dan pemeriksaan relasi aktif.
- Jalur produksi tercatat di laporan Syahbandar: `/app/data/sniplink-production.db`, tujuan salinan terpisah. Izin dan kepemilikan berkas salinan produksi belum dapat diperiksa tanpa akses server, jadi bagian produksi tetap TAHAN.

## F0-02 · Cadangan dan pemulihan

Dua kali dijalankan, keduanya pada skema terbaru (7 tabel termasuk `admin_activations`).

**Uji volume.** 20.000 kejadian ditulis, lalu satu transaksi tambahan masuk ketika pencadangan sedang berjalan dan satu lagi sesudahnya.

| Titik | Akun | Tautan | Kejadian | Pengaturan | Kategori | Bingkai | Aktivasi |
|---|---:|---:|---:|---:|---:|---:|---:|
| Sebelum | 1 | 3 | 20.000 | 1 | 4 | 4 | 1 |
| Cadangan | 1 | 3 | 20.001 | 1 | 4 | 4 | 1 |
| Hasil pulih | 1 | 3 | 20.001 | 1 | 4 | 4 | 1 |

`integrity_check` `ok` pada cadangan dan hasil pulih, `foreign_key_check` 0 baris. Tulisan selama pencadangan ikut; tulisan sesudahnya tidak. Waktu salin 38 ms untuk sampel ini. Bukti aktivasi admin dan `auth_version` ikut utuh.

**Uji masuk akun.** Sumber berisi 3 akun, 3 tautan (satu ber-PIN milik A, satu milik B, satu tautan tamu), 5 kejadian. Sesudah dipulihkan: jumlah sama, `integrity_check` `ok`, relasi 0 pelanggaran. Masuk A dan B berhasil (200); A melihat `menu-a` dengan pin, sematan, dan 5 klik utuh; B hanya melihat `menu-b`; tamu melihat `tamu-f0`. Tidak ada sesi yang dihidupkan; `auth_version` tetap 0.

## F0-03 · Kegagalan cadangan

| Percobaan | Hasil |
|---|---|
| Tujuan di direktori yang tidak ada | `OperationalError`, tidak ada klaim sukses |
| Sumber tidak ada (mode baca saja) | `OperationalError` |
| Sidik salinan baik sebelum/sesudah | `952b106d…` sama, `integrity_check` `ok` |

Ruang habis di tengah penyalinan belum diuji; dicatat sebagai batas bukti.

## F0-04 · Sesi, penandatanganan, asal, mutasi

Uji langsung pada server dengan basis data terpisah, 23 dari 23 pemeriksaan lulus:

- Asal asing `https://jahat.example` ditolak 403 tanpa header asal; asal tepercaya diterima 200.
- Cookie pendaftaran: `HttpOnly`, `Secure`, `SameSite=Lax`, tanpa `Domain`; respons privat `Cache-Control: private, no-store`.
- Mutasi berbasis cookie tanpa `Origin`, atau dengan `Content-Type: text/plain`, ditolak 403; JSON dengan asal tepercaya diterima.
- Ganti sandi: cookie lama dan Bearer lama ditolak 401; sesi baru diterima dan tetap melihat tautan; akun lain tidak terpengaruh.
- Hapus dan semat tautan milik orang lain menghasilkan 404.
- Kenaikan peran di basis data tidak menaikkan hak sesi lama; sesi itu wajib masuk ulang.
- Token karangan berstatus `pending`, `verified` tanpa sandi, dan gaya lama tanpa `auth_version` ditolak 401.
- Uji otomatis menutup matriks asal, preflight, kunci lingkungan lain, dan pencabutan sesi.

Catatan: mutasi `DELETE`/`PATCH` wajib membawa `Content-Type: application/json`; klien aplikasi sudah melakukannya. Tanpa header itu server menolak lebih dulu, sesuai aturan CSRF.

## F0-05 · Admin dan jalur darurat

- Akun `admin@okus.me` bawaan dibuat tanpa sandi. Masuk dengan sandi kosong, tebakan, atau sandi umum ditolak 401 tanpa cookie.
- Tidak ada penerbit bukti aktivasi publik di produksi; hanya pembantu uji. Tanpa bukti yang disiapkan operator, aktivasi admin tertutup.
- Alamat admin tidak diubah. Jalur darurat terdokumentasi di `docs/SECURITY.md` dan mensyaratkan bukti kepemilikan melalui saluran terverifikasi.

## F0-06 · Kesehatan dan pengalihan (baca saja)

| Periksa | Hasil |
|---|---|
| `https://osela.id/health` | 200, `status: ok`, `domain: osela.id` |
| `https://okus.me/abc?dari=qr` | 301 ke `https://osela.id/abc?dari=qr` |
| `https://okus.me/` | 301 ke `https://osela.id/` |
| `http://okus.me/abc` | 301 ke `https://osela.id/abc` |
| `https://retribusi.okus.me/`, `https://undian.okus.me/` | 200, tidak dialihkan |
| Sertifikat `osela.id` | sah 1 Januari–1 April 2027 |
| TLS 1.2 dan 1.3 | berhasil |

Pengalihan berasal dari tepi Cloudflare (`server: cloudflare`), tanpa cookie aplikasi, sehingga lompatan `okus.me` tidak dapat menambah kejadian aplikasi. Jumlah kunjungan tautan tujuan tidak dapat diperiksa tanpa akses basis data produksi.

Rutin "Pantau Osela dan pengalihan okus.me" disebut di laporan Syahbandar. Dari proyek ini `automation.list` kosong, jadi keberadaan rutin itu **belum terverifikasi independen**. Klaim TLS minimum 1.0 juga tidak dapat direproduksi dari klien ini (TLS 1.0 tidak tersedia di sisi klien), sehingga temuan itu tetap catatan, bukan hasil uji.

Temuan produksi yang masih terbuka (kode lama, bukan cabang): asal asing masih dipantulkan dengan kredensial, dan header keamanan (HSTS, CSP, dan lain-lain) belum dikirim. Ini penghambat rilis, bukan kegagalan F0 pada cabang.

## F0-07 · Inventaris dan contoh tautan lama

Mekanisme terbukti: kode lama di `okus.me` mempertahankan jalur dan kueri ke `osela.id`, lalu aturan aplikasi (jeda, PIN, kedaluwarsa) berlaku. Namun inventaris tautan nyata — jumlah, pemilik, PIN, masa aktif, bentuk jalur — dan satu contoh kode milik pengguna sampai tujuan akhir belum diperoleh. Sumbernya hanya basis data produksi atau masuk akun admin, dan keduanya tidak dibuka dalam tugas ini. **TAHAN.**

## F0-08 · Sumber status akun

- Kolom `users` pada skema terbaru: `id, email, password_hash, name, avatar_url, role, auth_provider, google_id, created_at, updated_at, auth_version`. Tidak ada `account_status`, `is_active`, atau `email_verified_at`.
- Masuk hanya memeriksa kecocokan sandi dan peran. Akun tanpa pemetaan status tetap dapat masuk selama sandinya cocok, jadi "aktif" masih disimpulkan dari adanya sandi — persis yang diperingatkan `docs/DATABASE.md`.
- `docs/DATABASE.md` sudah menetapkan pemetaan khusus data fiktif (A, B, ADM layak; NON, GGL, AKT, UNMAPPED, AS tidak) dan menyatakan pemetaan itu tidak berlaku di luar uji.
- Keputusan sumber status untuk akun nyata dan pemetaan akun lama belum ada di kode maupun dokumen keputusan. **TAHAN.** Gerbang D4 menahan F1 dan 08 sampai butir ini tertutup.

## Serah terima

**Juru Bangun.** F0-08 butuh keputusan lalu implementasi: sumber status `active`/`inactive`/`unknown` yang berwenang, pemetaan akun lama tanpa menonaktifkan massal login yang ada, dan pemulihan yang tidak menyimpulkan aktif dari adanya sandi. Ikuti `docs/DATABASE.md` dan `docs/SECURITY.md`. Setelah itu serahkan bukti ulang untuk F0-08.

**Syahbandar.** Diperlukan akses baca untuk inventaris tautan lama (jumlah, pemilik, ada/tidak PIN, masa aktif, bentuk jalur) dan satu contoh kode nyata sampai tujuan, tanpa membuka data pribadi berlebih. Sekaligus verifikasi rutin pemantauan, izin berkas salinan di server, dan pemeriksaan TLS minimum dari klien yang mendukung TLS 1.0.

**Nakhoda.** F0 TAHAN pada F0-07 dan F0-08. F1 belum dimulai sesuai gerbang D4. Bagian F1 yang tidak bergantung pada dua butir itu (pemeriksaan otomatis dan batas WIB) dapat dimajukan bila diputuskan, tetapi keputusan itu milik Nakhoda dan pengguna.

## Izin

Tidak ada merge ke `main`, deploy, rollback, perubahan DNS, penggantian email admin, pengiriman email, atau perubahan data nyata. Semua akun, tautan, PIN, dan kejadian dalam laporan ini fiktif dan terisolasi.
