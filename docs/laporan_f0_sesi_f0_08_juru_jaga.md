# Laporan verifikasi independen ulang F0-04 dan F0-08 — Juru Jaga

2 Januari 2027 · branch `fitur/PRD-07-11-pengembangan-osela` · HEAD dan kode yang diperiksa `e261e8a` · perbaikan sesi `6051bd1` · acuan `38bccc1`. Lingkungan terpisah di `/var/tmp/opencode/f0-jaga-e261` dan worktree bersih `/var/tmp/opencode/f0-e261` (Bun 1.5.0, SQLite 3.45.1). Semua akun, tautan, sandi, token, dan berkas uji bersifat fiktif dan sementara. Tidak ada produksi, email, DNS, biaya, merge ke `main`, atau deploy yang disentuh.

## Keputusan

**F0 tetap TAHAN dan F0-08 belum dapat diluluskan.** Perilaku sesi, status akun, migrasi, perlombaan perubahan, dan kelayakan pemulihan pada basis data yang sedang berjalan **lulus** pemeriksaan independen. Namun uji yang diminta Nakhoda **gagal**: cadangan yang diambil **sebelum** pencabutan, ketika dipulihkan dan dibuka aplikasi, menerima kembali sesi yang sudah dicabut dan menghidupkan kembali akun yang sudah dinonaktifkan.

| Bidang | Status | Ringkas |
|---|---|---|
| F0-04 · keluar mencabut sesi di server | LULUS (lokal) | Cookie dan Bearer yang keluar ditolak 401; sesi lain akun yang sama tetap 200; format lama ikut dicabut; pencabutan bertahan setelah inisialisasi ulang. |
| F0-08 · sumber status, akses, migrasi, perlombaan, kelayakan | LULUS (lokal) | Status palsu dari klien diabaikan; nonaktif/unknown tanpa pengecualian ditolak di semua jalur; perubahan status menaikkan versi sekali; hanya A, B, ADM layak dengan bukti kotak uji. |
| F0-04/F0-08 · pulihkan cadangan **lebih tua dari pencabutan** | **GAGAL** | Salinan sebelum keluar menerima sesi yang dicabut 200, termasuk sesi admin dan jalur admin. Salinan sebelum penonaktifan mengembalikan akun menjadi `active` dan menerima sesinya. |
| F0-08 · pulihkan cadangan terbaru sesudah pencabutan | LULUS | Sesi dicabut 401, akun nonaktif 401, admin pembanding 200. |
| F0 · status keseluruhan | **TAHAN** | F0-07 dan F0-08 belum tertutup; F0-01 bagian produksi masih menunggu izin pemilik. |

## Pemeriksaan otomatis dan statis

| Pemeriksaan | Hasil |
|---|---|
| `bun test server/access.test.ts server/accounts.test.ts server/migration.test.ts --timeout 20000` | **23 lulus, 0 gagal**, 329 `expect`, 3 berkas |
| `TZ=Asia/Jakarta bun test --timeout 20000` | **248 lulus, 0 gagal**, 2.232 `expect`, 35 berkas, 26,13 detik |
| `bun run lint` | keluar 0 |
| `tsc -b --pretty false` | keluar 0 (dijalankan lewat Bun karena shim `node` tidak tersedia) |
| `tsc --ignoreConfig --noEmit ... --strict server/{index,db,accountPolicy,accounts.test,access.test,migration.test,t1.test,t2.test,testApp}.ts` | keluar 0 |
| `bun run build` | keluar 0; hanya peringatan ukuran chunk di atas 500 kB |
| `PORT=21681 bash server/f1-smoke.sh` | **17 lulus, 0 gagal, 2 catatan**: satu alur QR ber-PIN masih mencatat 2 kejadian (temuan F1 yang masih terbuka); token lama yang dikirim ulang manual sesudah keluar = 401 |

Kedua file uji baru dan perubahan `testApp.ts`/`t1.test.ts`/`t2.test.ts` tidak menghapus pemeriksaan lama. `server/accountPolicy.ts` hanya dipasang di uji: tidak diimpor oleh `server/index.ts`, tidak ada rute publik untuk mengubah `account_status`, `legacy_login`, atau `auth_version`, dan tidak ada penambahan pustaka atau pengiriman email.

## Uji independen perilaku sesi dan F0-08

Skrip independen (`/var/tmp/opencode/f0-jaga-e261/indep.ts`, SQLite `:memory:`, 80 pemeriksaan) **lulus 80, gagal 0**:

- **Pendaftaran dan status palsu.** Pendaftaran dengan `account_status`, `legacy_login`, `auth_version`, `role`, dan `verified` palsu tetap menghasilkan status `active`, `legacy_login=0`, `role=user`, versi 0. Respons tidak memuat kolom status. Sandi salah 401 tanpa cookie dan tanpa bocoran status; ganti sandi biasa mempertahankan status dan role.
- **Matriks status.** `active` dan `unknown + legacy_login=1` dapat masuk dengan sandi benar dan ditolak dengan sandi salah; `unknown + legacy_login=0` dan `inactive` ditolak 401 dengan bentuk respons sama seperti alamat/sandi salah dan tanpa cookie. Sesi format lama tanpa versi hanya sah bila akun masih versi 0 dan lolos `canSignIn`. Nilai status rusak di DB (melewati CHECK) tetap ditolak kode aplikasi. Akun baru tanpa status bukan aktif dan bukan kandidat aktivasi.
- **Keluar.** Cookie dan Bearer dari sesi yang keluar ditolak 401 pada `auth/me`, `links`, `events`, `analytics`, `admin/categories`, serta `auth/set-password`. Sesi kedua akun yang sama tetap 200; akun lain tidak terpengaruh; keluar diulang 200; keluar dengan Bearer mencabut cookie dan Bearer-nya; token format lama dicabut; tanda tangan salah ditolak; pencabutan bertahan setelah `initDatabase()` diulang.
- **Perubahan status.** `unknown` → `inactive` → `unknown` → `active` menaikkan versi tepat satu tiap perubahan, mengosongkan `legacy_login` permanen, dan mematikan sesi lama bahkan setelah akun aktif kembali. Keputusan identik versi sama mengubah 0 baris; versi basi ditolak; batch berisi satu keputusan batas basi dibatalkan utuh.
- **Perlombaan.** Penonaktifan saat verifikasi sandi login menghasilkan 401 tanpa cookie. Penonaktifan saat hash sandi baru diproses menghasilkan 401, sandi lama utuh, versi naik sekali. Keluar saat hash sandi baru diproses membatalkan simpan (401, tanpa cookie, sesi mati). Kegagalan baca `userRepo.findById` menutup semua jalur privat 401 tanpa turun menjadi tamu atau mengklaim tautan. Akun nonaktif yang menyertakan token tamu tetap 401 dan tautan tamu tidak berpindah.
- **Kelayakan pemulihan.** Hanya A, B, dan ADM yang layak dengan bukti kendali kotak uji; NON, GGL, MIX, KOSONG, TANPA_BUKTI, AKT, UNMAPPED, dan PENDING tidak layak. Mencabut lalu memulihkan kendali kotak menaikkan versi dan membatalkan versi bukti lama. Perubahan email bolak-balik dan perubahan penyedia bolak-balik tetap menaikkan versi. Nonaktif lalu aktif kembali tidak menghidupkan versi bukti lama. Baris aktivasi menghalangi kelayakan.

## Uji migrasi independen

Dijalankan pada berkas SQLite sementara (`/var/tmp/opencode/f0-jaga-e261/migrate.ts`), dua bentuk skema lama dan satu skema sebagian:

| Kasus | Hasil aktual |
|---|---|
| Skema lama tanpa `auth_version` berisi member dan admin bersandi | Keduanya menjadi `unknown`/`legacy_login=1`/versi 0; `integrity_check` ok; login sandi benar 200; ganti sandi biasa 200, status dan pengecualian tetap, versi 1; sesi lama 401, sesi baru 200; `users` tetap 2 baris |
| Skema e4ffd01 dengan `auth_version=4` | Menjadi `unknown`/`legacy_login=1`/versi 4 (versi dipertahankan); login 200; ganti sandi menaikkan ke versi 5; sesi lama 401, sesi baru 200; inisialisasi ulang berikutnya tidak mengubah status, versi, atau jumlah baris |
| Skema sebagian: `account_status` ada tanpa `legacy_login`/batasan | Proses menolak start (keluar 1, tidak hidup); skema berkas tidak berubah, tidak ada kolom `legacy_login` yang ditambahkan diam-diam |

Jumlah pemeriksaan ini melengkapi 248 tes suite, termasuk 10.010 baris fiktif dan kegagalan tulisan di tengah migrasi pada `server/migration.test.ts`.

## Temuan penghambat: cadangan lebih tua dari pencabutan menghidupkan sesi

Skenario dijalankan pada `/var/tmp/opencode/f0-jaga-e261/restore-risk.ts`: akun A fiktif dengan dua sesi, akun admin ADM, dan akun C aktif. Salinan `pre` diambil **sebelum** A1 keluar, sebelum ADM keluar, dan sebelum C dinonaktifkan. Lalu A1 keluar, ADM keluar, dan C dinonaktifkan. Salinan `post` diambil sesudah semua perubahan. Masing-masing salinan dipulihkan ke berkas terpisah dan dibuka oleh proses aplikasi baru dengan kunci sesi yang sama.

| Keadaan | Sesi | Hasil harapan | Hasil aktual | Status |
|---|---|---|---|---:|
| Basis data hidup sesudah perubahan | A1 cookie / Bearer, `auth/me` dan `links`; ADM `auth/me` dan `admin/categories`; C `auth/me` | 401 semua | 401 semua | LULUS |
| Basis data hidup sesudah perubahan | A2 (sesi baru hasil login ulang) | 200 | 200 | LULUS |
| Cadangan **post** (sesudah pencabutan), `revoked_sessions` 3 baris | A1 cookie/Bearer dan ADM | 401 | 401 | LULUS |
| Cadangan **post** | C (`inactive/0/versi 1`) | 401 | 401, status `inactive/0/v1` utuh | LULUS |
| Cadangan **post** | A2 | 200 | 200 | LULUS |
| Cadangan **pre** (sebelum pencabutan), `revoked_sessions` 0 baris | A1 cookie yang sudah dicabut, `/api/auth/me` | 401 | **200** | **GAGAL** |
| Cadangan **pre** | A1 Bearer yang sudah dicabut, `/api/auth/me` | 401 | **200** | **GAGAL** |
| Cadangan **pre** | A1 cookie yang sudah dicabut, `/api/links` | 401 | **200** | **GAGAL** |
| Cadangan **pre** | ADM yang sudah keluar, `/api/auth/me` dan `/api/admin/categories` | 401 | **200 dan 200** | **GAGAL** |
| Cadangan **pre** | C yang sudah dinonaktifkan, `/api/auth/me` | 401 | **200**, status kembali `active/0/v0` | **GAGAL** |
| Cadangan **pre** | A2 (tidak dicabut) | 200 | 200 | LULUS |

Kedua salinan lolos `integrity_check` (`ok`) dan `foreign_key_check` (0 pelanggaran). Kegagalan bukan karena berkas rusak, melainkan karena isi pencabutan memang tidak ada di cadangan lama.

### Penyebab

- `server/index.ts` mencatat keluar hanya sebagai satu baris `revoked_sessions` lewat `userRepo.revokeSession(fingerprint, exp)`. Pemeriksaan sesi di `readSession` menolak token bila sidiknya ada di tabel itu.
- `revoked_sessions` berada di berkas SQLite yang sama dengan `users` (`server/db.ts`). Cadangan yang diambil sebelum keluar tidak memuat baris tersebut; saat dipulihkan tabelnya kosong.
- Keluar sengaja tidak menaikkan `users.auth_version` karena sesi lain pada akun yang sama harus tetap sah. Akibatnya tidak ada penanda apa pun di baris pengguna atau di luar berkas yang bisa membuktikan bahwa sesi sudah dicabut setelah cadangan diambil.
- Tidak ada penjaga saat aplikasi dibuka terhadap basis data hasil pulih, tidak ada pemeriksaan cap waktu/versi pemulihan di luar berkas, dan tidak ada alat rekonsiliasi. `docs/DATABASE.md` baris 43 sudah mewajibkan “Tahan akses bila hasil pemulihan tidak bisa mempertahankan pencabutan terbaru”, tetapi kewajiban itu belum ditegakkan kode maupun prosedur yang dapat dijalankan. Serah terima Juru Bangun juga mengakui cadangan lebih tua “masih membutuhkan rekonsiliasi atau penutupan sesi sebelum dibuka”; bagian itu belum dibuat atau diuji.
- Masalah yang sama berlaku untuk status akun: salinan sebelum penonaktifan mengembalikan C ke `active`, versi 0, dan menerima sesi lamanya kembali. Salinan sebelum ganti sandi juga akan mengembalikan hash dan versi lama.

### Dampak

Memulihkan cadangan yang diambil sebelum keluar membuka kembali seluruh token yang sudah dicabut selama masa berlakunya (sampai 30 hari), termasuk token admin, dan dapat mengaktifkan kembali akun yang sudah dinonaktifkan. Ini melanggar titik uji yang diminta Nakhoda (“cadangan lebih tua dari pencabutan harus tetap menolak sesi yang dicabut”), kriteria F0-08 “pulihkan cadangan mempertahankan status dan pencabutan”, serta syarat `docs/DATABASE.md`. Jalur ini hanya terjadi saat pemulihan dilakukan; basis data hidup dan cadangan yang diambil sesudah pencabutan lulus.

### Arah perbaikan untuk Juru Bangun

Juru Jaga tidak mengubah kode aplikasi. Sebelum F0-08 dapat diluluskan, perbaikan perlu:

1. Menyimpan bukti pencabutan di batas yang tidak ikut terpulihkan oleh cadangan basis data, atau menegakkan penjaga pemulihan yang menahan seluruh akses privat (termasuk admin) sampai sesi lama benar-benar dicabut dan status terbaru direkonsiliasi. Memeriksa `revoked_sessions` di dalam berkas yang baru dipulihkan saja tidak cukup.
2. Menangani pemulihan mundur status akun dan versi sandi dengan prinsip yang sama: jangan membuka akses sebelum keadaan terbaru terbukti atau sesi/sandi lama ditutup.
3. Menambah tes otomatis yang mengambil salinan sebelum keluar dan sebelum penonaktifan, memulihkannya ke proses terpisah, lalu mewajibkan penolakan/penahanan untuk cookie, Bearer, admin, seluruh jalur privat, dan akun nonaktif. Uji juga cadangan dari skema sebelum `e261e8a`.
4. Memperbarui prosedur pemulihan dan serah terima dengan langkah yang benar-benar dijalankan dan dapat diperiksa operator, bukan hanya catatan bahwa rekonsiliasi diperlukan.

## Batas dan yang belum diuji

- Fitur lupa password PRD-08 (permintaan, token, email, jeda, kuota, halaman reset) belum dibuat; yang diuji hanya kelayakan internal `recoveryVersion` dengan bukti kotak uji fiktif. Tidak ada klaim kelulusan tahap 08.
- Tidak ada uji peramban/perangkat, produksi, cadangan volume nyata, email keluar, DNS, atau perubahan admin. Semua data fiktif.
- F0-07 tetap TAHAN: inventaris N=2 dan akses Console dilaporkan Syahbandar, tetapi pengujian satu tautan lama nyata sampai tujuan belum diizinkan/dilakukan.
- F0-01 bagian produksi tetap TAHAN: izin berkas dan cadangan volume belum diubah.
- QR ber-PIN masih mencatat 2 kejadian (catatan uji cepat; temuan F1 terbuka, bukan bagian F0-04/F0-08).
- Uji pemulihan ini memakai salinan `db.serialize()` yang konsisten dan berkas terpisah, bukan SQLite Online Backup saat WAL aktif. Untuk cadangan konsisten sebelum pencabutan, hasilnya sama karena tabel `revoked_sessions` memang belum berisi baris pencabutan.

## Serah terima

**Juru Bangun.** Perbaiki risiko pemulihan cadangan lebih tua dari pencabutan/penonaktifan dan tambahkan bukti otomatis yang mewajibkan penolakan atau penahanan akses. F0-08 tetap TAHAN sampai perbaikan diverifikasi ulang.

**Nakhoda.** Perilaku F0-04/F0-08 pada basis data hidup dan cadangan terbaru sudah terbukti lokal, tetapi titik uji cadangan lebih tua **GAGAL**, sehingga F0 belum lulus dan tahap 08–12 tetap tertahan. F0-07 dan F0-01 produksi juga masih TAHAN.

**Syahbandar.** Izin pemilik untuk menguji satu tautan lama sampai tujuan, membuat cadangan volume, dan mengetatkan izin berkas masih diperlukan. Tidak ada perubahan produksi dari tugas ini.
