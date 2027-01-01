# Laporan pemeriksaan mandiri F1 — Juru Jaga

2 Januari 2027 · branch `fitur/PRD-07-11-pengembangan-osela` · kode yang diperiksa `8150cf4` · laporan F0 `e4ffd01` (F0 masih **TAHAN**) · commit `38bccc1` berisi keputusan F0-08, implementasi dan verifikasi Full-nya belum ada · lingkungan terpisah di `/var/tmp/opencode/f0-verify` · Bun 1.5.0. Tidak ada perubahan produksi, DNS, email, akun admin, atau data nyata. Tidak ada penggabungan ke `main` dan tidak ada penerapan.

## Keputusan

**F1 belum lulus penuh.** Inti yang diminta Nakhoda, yaitu pemeriksaan otomatis dan grafik empat batas WIB, sudah dijalankan dengan data fiktif. F1-03, F1-04, dan F1-06 **LULUS**. F1-02 **LULUS di pemasangan lokal terisolasi**, belum pada pemasangan/rilis nyata. F1-01 **TAHAN** pada syarat "berjalan pada tiap perubahan" karena repo belum punya CI atau hook. F1-05 **TAHAN** pada cakupan parsial karena penandanya belum ada di kode dan kontraknya belum diputuskan.

**F0 tetap TAHAN dan tidak berubah statusnya.** Commit `38bccc1` menetapkan acuan sumber status akun F0-08, tetapi dokumen itu sendiri menyatakan implementasi dan verifikasi Full masih diperlukan; Juru Jaga belum memverifikasinya. Laporan ini tidak menyatakan F0 lulus dan tidak membuka tahap 08–12.

| ID | Status | Ringkas |
|---|---|---|
| F1-01 | **TAHAN** | Pemeriksaan lokal berjalan dan menolak tiga mutasi rusak; tidak mencetak rahasia. Belum ada CI/hook, jadi "tiap perubahan" belum terbukti. |
| F1-02 | **LULUS (lokal)**, TAHAN (pasang nyata) | Server lokal dari revisi yang sama, basis data sementara, 17/17 uji cepat lulus. Bukan paket/rilis terpasang. |
| F1-03 | **LULUS** | Empat batas WIB, total, grafik, tabel, dan label cocok. Selisih 0 pada tiap batas. |
| F1-04 | **LULUS (tiga zona simulasi)** | Zona WIB, UTC, dan New York memberi hasil sama; pergantian 31 Jan–1 Feb 2027 benar. Bukan dua perangkat fisik. |
| F1-05 | **TAHAN** | Kosong dan gagal baca terbukti; cakupan parsial belum punya penanda di kode/API. |
| F1-06 | **LULUS** | Rumus geser 7 jam dipertahankan dengan bukti; tidak ada rumus baru. |

## Lingkungan dan revisi

- HEAD yang diperiksa: `8150cf4` (`F1: tambah uji batas hari WIB untuk grafik 7 hari`). F0 tetap pada `e4ffd01`; `main` tetap `2afdc89`.
- Berkas uji baru: `src/stores/wib-boundaries.test.ts` (9 uji). Alat uji pasang: `server/f1-smoke.sh`.
- Basis data uji: SQLite sementara di `/var/tmp/opencode/...`, dibuat dan dihapus per proses. Tidak memakai `DATABASE_PATH` produksi.
- Data fiktif: `a@f1.invalid`, `b@f1.invalid`, tujuan `https://tujuan.invalid/...`, PIN acak per proses. Sandi, PIN, dan kunci sesi dibuat saat uji dan tidak ditulis ke repo atau laporan.
- Tangkapan layar peramban belum diambil; bukti grafik/tabel memakai markup server dan atribut aksesibilitas.

## Bukti empat batas WIB

Waktu dibekukan dengan `setSystemTime`. Enam kejadian ditanam 1 ms sebelum dan sesudah tiap batas:

- `2027-01-06T16:59:59.998Z` dan `.999Z` → 6 Jan 23.59.59.998/.999 WIB (klik)
- `2027-01-06T17:00:00.000Z` dan `.001Z` → 7 Jan 00.00.00.000/.001 WIB (pindai)
- `2027-01-06T23:59:59.999Z` → 7 Jan 06.59.59.999 WIB (klik)
- `2027-01-07T00:00:00.000Z` → 7 Jan 07.00.00.000 WIB (klik)

| Batas WIB | Waktu sumber UTC | Jendela 7 hari | Tanggal berjalan | 6 Jan (klik/pindai) | 7 Jan (klik/pindai) | Total | Selisih |
|---|---|---|---|---|---|---|---|
| 23.59.59.999 | `2027-01-06T16:59:59.999Z` | 31 Des–6 Jan | 6 Jan | 2/0 | di luar jendela | 2 | 0 |
| 00.00.00.000 | `2027-01-06T17:00:00.000Z` | 1–7 Jan | 7 Jan | 2/0 | 2/2 | 6 | 0 |
| 06.59.59.999 | `2027-01-06T23:59:59.999Z` | 1–7 Jan | 7 Jan | 2/0 | 2/2 | 6 | 0 |
| 07.00.00.000 | `2027-01-07T00:00:00.000Z` | 1–7 Jan | 7 Jan | 2/0 | 2/2 | 6 | 0 |

Hasil aktual sama dengan harapan pada keempat batas; tidak ada kejadian yang masuk tanggal salah. Pergantian hari terjadi tepat pada 17.00 UTC (00.00 WIB), bukan pada tengah malam waktu perangkat.

Pergantian bulan:

| Batas | Waktu sumber UTC | Jendela | Hasil | Selisih |
|---|---|---|---|---|
| 31 Jan 23.59.59.999 → 1 Feb 00.00.00.000 | `2027-01-31T16:59:59.999Z` → `2027-01-31T17:00:00.000Z` | 26 Jan–1 Feb | 31 Jan (Min) 2/0; 1 Feb (Sen) 0/1; total 3; 2 Feb tidak ada | 0 |

Pembanding independen: kalender `Asia/Jakarta` lewat `Intl.DateTimeFormat`, bukan aritmetika +7 jam. Lebih dari 700 titik waktu antara 3 Jan 00.00 WIB dan 8 Jan 23.59.59.999 WIB diuji; tujuh hari dan seluruh hitungannya cocok, termasuk empat titik batas yang disisipkan.

Grafik dan tabel pada batas 00.00: tombol grafik berlabel `Rab, 2 klik, 0 pindai` dan `Kam, 2 klik, 2 pindai`; tabel berisi 7 baris dengan `Rab 2/0` dan `Kam 2/2`; keterangan tanggal menampilkan `Kam, 7 Jan`; total 6.

## Pemeriksaan otomatis dan mutasi

| Pemeriksaan | Hasil |
|---|---|
| `bun test` seluruh suite, `TZ=Asia/Jakarta` | **234 lulus, 0 gagal**, 1971 `expect`, 34 berkas, 22,30 detik |
| Uji batas saja, `TZ=Asia/Jakarta` / `UTC` / `America/New_York` | 9/9 lulus di ketiga zona |
| `bun run lint` (`oxlint`) | keluar 0 |
| `bun run build` (`tsc --noEmit && vite build`) | keluar 0; peringatan ukuran bundel 859 kB, bukan kegagalan |
| Rahasia di log uji/server | tidak ditemukan sandi, token, atau kunci |

Tes statistik 7 hari yang pada F0 disaring kini dijalankan dan lulus. Tidak ada tes yang disaring pada putaran ini.

Mutasi dijalankan pada salinan terpisah `/var/tmp/opencode/f1-mutation` (tanpa `.git`, tidak di-commit) untuk membuktikan uji benar-benar menangkap kesalahan:

| Mutasi | Hasil | Arti |
|---|---|---|
| Hapus geser 7 jam (`Math.floor(timeMs / dayMs)`) | 7 gagal, 1 lulus | Batas WIB benar-benar diuji, bukan kebetulan zona perangkat |
| Geser batas 1 ms (`+7 jam − 1 ms`) | 7 gagal, 1 lulus | Batas 17.00 UTC diperiksa sampai milidetik |
| Geser nama hari (`Sen…Min`) | 3 gagal, 5 lulus | Label hari dan tanggal ikut diperiksa |

## Uji pasang terisolasi (F1-02)

`bash server/f1-smoke.sh` menjalankan server dari revisi `8150cf4` dengan basis data sementara dan `dist` hasil build revisi itu. Hasil: **17 lulus, 0 gagal, 2 catatan**.

Yang lulus: kesehatan sebelum/sesudah, daftar dan sesi akun A, buat tautan, pengalihan `302` ke tujuan, tepat satu kejadian klik, buat QR ber-PIN, halaman PIN, PIN salah ditolak `401`, PIN benar dialihkan `302`, akun B tidak melihat kejadian/tautan A, keluar menghapus cookie, dan log server tidak memuat rahasia. Revisi terpasang cocok: `HEAD=8150cf4`, `dist/assets/index-LynAoMg1.js` `sha256 e7cdc7c5…ae531`.

Catatan yang tidak dihitung lulus:

1. **QR ber-PIN masih tercatat dua kali.** Satu alur menghasilkan dua kejadian (pindai saat `GET /qr/:slug`, lalu klik saat verifikasi PIN). Ini cacat yang sudah tercatat di temuan D3 dan menjadi syarat tahap 10, bukan kegagalan baru F1.
2. **Token lama masih sah setelah keluar.** `POST /api/auth/logout` menghapus cookie di peramban, tetapi token yang dikirim manual masih diterima (`200`). Perilaku JWT tanpa daftar cabut; perlu keputusan apakah F1/08 menuntut pencabutan di server.

## Temuan untuk Juru Bangun dan pemilik dokumen

| Kode | Temuan | Pemilik | Dampak |
|---|---|---|---|
| F1-T1 | Belum ada `.github/workflows` maupun hook git; pemeriksaan hanya berjalan saat dipanggil manual | Juru Bangun | F1-01 belum memenuhi "tiap perubahan"; usul: alur CI yang menjalankan tes, lint, dan build |
| F1-T2 | `GET /qr/:slug` mencatat pindai sebelum PIN selesai, lalu verifikasi mencatat klik | Juru Bangun | Satu alur QR ber-PIN = 2 kejadian; menahan tahap 10, bukan F1 |
| F1-T3 | Tidak ada penanda cakupan parsial/waktu aktivasi di `/api/events` maupun tampilan | Juru Rancang (kontrak), Juru Bangun (kode) | F1-05 TAHAN; nilai tidak diketahui tidak boleh menjadi nol |
| F1-T4 | Token lama masih diterima setelah keluar | Juru Rancang (keputusan), Juru Bangun (bila diputuskan) | Catatan keamanan; belum menjadi syarat F1 |

## Yang belum diuji atau belum diklaim

- CI yang berjalan pada setiap perubahan (tidak ada CI/hook).
- Pemasangan paket/rilis nyata dan pencocokan versi pada lingkungan terpasang; yang diuji hanya server lokal dari revisi dan `dist` yang sama.
- Perangkat fisik, peramban nyata, tangkapan layar, dan pembaca layar. Zona perangkat disimulasikan lewat `TZ`.
- Cakupan parsial, data lama tanpa `route_kind`, dan waktu aktivasi (belum ada di kode).
- Hitungan tepat satu untuk QR ber-PIN (justru terbukti dua).
- Seluruh F0-07 dan F0-08; keduanya tetap TAHAN.

## Cara mengulang

```sh
bun run build
TZ=Asia/Jakarta bun test src/stores/wib-boundaries.test.ts
TZ=UTC bun test src/stores/wib-boundaries.test.ts
TZ=America/New_York bun test src/stores/wib-boundaries.test.ts
TZ=Asia/Jakarta bun test --timeout 20000
bun run lint
bash server/f1-smoke.sh
```

Di lingkungan ini `bun` berada di `/var/tmp/opencode/bin/bun`.

## Berkas

- `src/stores/wib-boundaries.test.ts` — 9 uji batas WIB, pergantian bulan, jendela, grafik/tabel, dan pembanding kalender.
- `server/f1-smoke.sh` — uji pasang terisolasi dua akun; tidak menyentuh produksi.
- `docs/laporan_f1_juru_jaga.md` — laporan ini.
- `docs/TESTING.md` — status pelaksanaan diperbarui.

Tidak ada merge, deploy, perubahan data asli, email, atau biaya dalam pekerjaan ini.
