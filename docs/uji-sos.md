# Uji SOS dari pemicu sampai pesan diterima

Dokumen ini punya dua bagian: skenario yang bisa diulang, dan hasil uji yang sudah dijalankan. Tahap yang belum dijalankan ditulis apa adanya.

## Skenario

Alur yang diuji:

1. Pemicu uji ditekan.
2. Layar alarm muncul dan sirine berbunyi.
3. Server mencatat timer SOS.
4. Timer habis tanpa "Saya Aman".
5. Server mengirim pesan ke kontak Telegram.
6. Server mengirim pesan ke kontak WhatsApp.

### Persiapan

- Aplikasi berjalan di alamat HTTPS (lihat bagian Deploy produksi di README), atau di komputer sendiri untuk tahap 1 sampai 4.
- Akun baru, jangan akun yang sedang dipakai sungguhan.
- **Telegram:** bot dari BotFather, token disimpan di Pengaturan, dan kontak berisi Chat ID milik penerima yang sudah menekan Start pada bot.
- **WhatsApp:** kontak berisi API key CallMeBot, setelah pemilik nomor mengirim pesan aktivasi dari ponselnya.
- Siapkan stopwatch atau catat jam dinding tiap tahap.

### Langkah

| No | Aksi | Hasil yang diharapkan |
| --- | --- | --- |
| 1 | Pengaturan, kartu "Otomatisasi SOS (Dead Man's Switch)": pilih **30 Detik** (Mode Uji Cepat). | Teks "Jika dalam 30 detik..." muncul. Pilihan ini tidak disimpan sebagai durasi sungguhan. |
| 2 | Tekan **Uji Alarm** di baris BMKG (Pengaturan, "Uji Pemicu Otomatis Masuk"), atau "Uji Respon BMKG" di Beranda. Catat jamnya sebagai T0. | Layar alarm berjudul "Simulasi latihan", lokasi gempa diawali "SIMULASI:", sirine berbunyi. |
| 3 | Jangan tekan apa pun. | Banner di Beranda memakai label UJI COBA. Server mencatat timer 30 detik. |
| 4 | Tunggu sampai timer habis. | Pesan dikirim paling lambat sekitar 10 detik setelah batas, karena server memeriksa tiap 10 detik. |
| 5 | Periksa Telegram penerima. Catat jam pesan masuk. | Pesan diawali "UJI COBA MEGATRUST ALERT (bukan keadaan darurat)". |
| 6 | Periksa WhatsApp penerima. Catat jam pesan masuk. | Pesan yang sama. |
| 7 | Pengaturan, Riwayat Pengiriman SOS. | Baris berlabel "Uji coba", dengan status dan keterangan tiap kontak. |
| 8 | Tekan **Saya Sudah Aman Sekarang**. | Alarm berhenti dan timer berstatus aman. |

Cara membaca keterangan di riwayat:

- "Diterima Telegram." berarti Telegram menerima pesan dari server.
- "Masuk antrean CallMeBot." hanya berarti CallMeBot menerima permintaan. Pesan sampai atau tidak harus dipastikan di ponsel penerima.
- "Kontak manual, server tidak bisa mengirim ke kontak ini." berarti kontak itu belum disambungkan ke Telegram atau CallMeBot.

Pemicu uji memakai data gempa BMKG terbaru yang dilabeli simulasi. Pemicu gempa sungguhan (M 6,5 atau lebih, dalam 200 km, kurang dari 30 menit) tidak bisa dipancing, dan aturannya diuji di `server/quake.test.ts`.

## Hasil uji tanggal 9 Desember 2026

Lingkungan: server pengembangan di komputer sendiri (`localhost`), browser di dalam aplikasi Claude, akun uji dengan satu kontak manual (tanpa Telegram dan WhatsApp). Tidak ada pesan yang keluar dari komputer.

T0 = 10:03:40 WIB.

| Tahap | Waktu sejak T0 | Hasil |
| --- | --- | --- |
| 1. Pilih 30 Detik | sebelum T0 | Berhasil |
| 2. Layar alarm "Simulasi latihan" | 0,5 detik | Berhasil |
| 2. Sirine berbunyi | 0,5 detik | Berhasil. Suara dibisukan saat uji, status pemutaran terbaca aktif. |
| 3. Timer tercatat di server | 0,5 detik | Berhasil. Durasi 30 detik, ditandai uji. |
| 4. Timer habis, server memproses | 33,9 detik | Berhasil. Status "Tidak Ada Kontak Otomatis". |
| 5. Pesan ke Telegram | | **Belum dijalankan.** Perlu bot token dan Chat ID milik Anda. |
| 6. Pesan ke WhatsApp | | **Belum dijalankan.** Perlu API key CallMeBot milik Anda. |
| 8. "Saya Sudah Aman" menghentikan alarm | | Berhasil. Timer berstatus aman. |

Catatan:

- Pesan yang dibuat server berlabel "UJI COBA" dan menyatakan lokasi "BELUM TERBACA", karena komputer uji tidak punya izin GPS. Pesan tidak memuat koordinat karangan.
- Selisih 3,9 detik di atas 30 detik sesuai perkiraan: pemeriksaan server berjalan tiap 10 detik.
- Alarm yang berbunyi ulang tiap 15 menit sampai "Saya Aman" tidak ditunggu sampai putaran kedua. Yang teramati: alarm menyala begitu SOS diproses, dan berhenti saat "Saya Sudah Aman Sekarang" ditekan.

### Temuan saat uji

Sebelum uji ini, tombol Uji Alarm selalu memasang timer sepanjang durasi tersimpan (bawaan 4 jam), walau "30 Detik" sudah dipilih. Rantai pemicu sampai SOS tidak bisa diuji dalam waktu wajar. Sekarang latihan mengikuti durasi yang sedang dipilih. Pemicu gempa sungguhan tetap memakai durasi tersimpan.

### Yang masih harus dijalankan

Tahap 5 dan 6 di alamat HTTPS dengan kontak sungguhan. Isi tabel berikut setelah menjalankannya, termasuk bila ada yang gagal:

| Tahap | Jam | Hasil | Keterangan di riwayat |
| --- | --- | --- | --- |
| T0 (pemicu ditekan) | | | |
| Pesan masuk di Telegram | | | |
| Pesan masuk di WhatsApp | | | |
