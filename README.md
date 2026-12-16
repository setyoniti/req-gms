# Setup
1. Buat Google Spreadsheet > Extensions > Apps Script, tempel `apps-script/Code.gs`.
2. Project Settings > Script Properties: isi `SECRET` dengan nilai yang sama seperti `APPS_SCRIPT_SECRET`.
3. Deploy > Web app: Execute as Me, Access Anyone. Setelah mengubah Code.gs, buka **Manage deployments**, edit deployment yang sudah ada, pilih **New version**, lalu deploy agar URL tetap sama. URL Apps Script yang dipakai aplikasi:
   `https://script.google.com/macros/s/AKfycbwcW8uShVIcDVuvh9GonIrU1dKGiMESHGISwhIHpjoRec288NoxrpE8Dge04LlmpDKi/exec`
4. Salin `.env.example` ke `.env.local` dan isi. Buat hash password admin dengan mengganti `PASSWORD_ANDA` dengan password pilihan Anda:
   `node -e "const c=require('crypto'),s=c.randomBytes(16).toString('hex');console.log(s+':'+c.scryptSync(process.argv[1],s,32).toString('hex'))" "PASSWORD_ANDA"`
5. Jalankan `npm install` lalu `npm run dev`.
6. Buka `/admin` dan login. Admin dapat membuat satu kode akses 4 digit yang berlaku 1 menit untuk semua kategori.
7. Vercel: push ke GitHub, import, lalu isi environment variables untuk **Production** sebelum deploy: `APPS_SCRIPT_URL`, `APPS_SCRIPT_SECRET`, `SESSION_SECRET`, `ADMIN_USERNAME`, dan `ADMIN_PASSWORD_HASH`. `ADMIN_PASSWORD_HASH` harus berisi hasil perintah `scrypt` di langkah 4, bukan password biasa. Buat `SESSION_SECRET` dengan `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Untuk akun admin lokal, username yang digunakan adalah `admin`. Jika environment diubah, redeploy deployment production.

# Hasil Tes dan Interview
1. Di dashboard, pilih tanggal tes lalu klik **Tampilkan hasil**. Nilai AN dan RA ditampilkan sebagai jumlah benar/total soal; GE sebagai total poin; KP sebagai persentase tertinggi per bagian.
2. Klik **Interview** pada kandidat untuk mengisi tanggal interview, jabatan, komunikasi, usia, soft skill, hard skill, motivasi, pengalaman, referensi, riwayat kesehatan, kesimpulan, catatan opsional, dan interviewer.
3. Satu hasil interview tersimpan per identitas nama+nomor HP. Membuka kembali formulir akan memuat data yang tersimpan untuk diperbarui. PDF dapat diunduh setelah data berhasil disimpan.
4. Sheet `Interview` dibuat otomatis oleh Apps Script. Pastikan deployment Web App menggunakan versi terbaru `apps-script/Code.gs` agar sheet `Interview` dikenali saat data interview dibaca untuk PDF. Jika muncul pesan bahwa data interview gagal diambil, buka **Manage deployments**, edit deployment yang digunakan, pilih **New version**, lalu deploy kembali dengan URL yang sama.
5. **Export Excel** menghasilkan sheet rekap nilai dan detail per bagian Tes Koran dengan judul, header berformat, filter, lebar kolom yang sesuai, dan baris judul/header yang dibekukan.

# Performa Pemanggilan Data
- Dashboard membaca sesi berdasarkan tanggal dan hanya mengambil bank soal jika perlu menyelesaikan sesi KP yang sudah melewati batas waktu.
- Saat memulai tes, sistem menggabungkan pencarian sesi kandidat dan soal kategori dalam satu pembacaan terfilter. Saat memuat sesi/menyimpan jawaban, hanya sesi kandidat tersebut dan soal kategori terkait yang dibaca.
- Pembacaan Apps Script tidak lagi menunggu lock tulis global. Perubahan data tetap memakai lock agar penyimpanan serentak aman.
- Untuk mengaktifkan pembacaan terfilter di Google Sheets, deploy versi terbaru `apps-script/Code.gs`. Aplikasi memakai fallback kompatibel saat deployment lama belum mendukung `listMany`.

# Format Excel
Pilih kategori pada bagian **Contoh format Excel soal** di dashboard admin untuk melihat tabel contoh dan mengunduh template `.xlsx`.

- KP: `bagian | nomor | angka1 | angka2 | kunci` (`kunci` opsional; jika kosong, digit terakhir dari jumlah `angka1 + angka2` digunakan).
- AN: `nomor | pertanyaan | a | b | c | d | kunci` (`kunci` harus A-D).
- RA: `nomor | pertanyaan | kunci` (kunci angka).
- GE: `nomor | pertanyaan | kunci_poin_2_1 | kunci_poin_2_2 | kunci_poin_2_3 | kunci_poin_1_1 | kunci_poin_1_2 | kunci_poin_1_3` (tepat tiga variasi jawaban untuk masing-masing nilai 2 dan 1; jawaban lainnya bernilai 0).
