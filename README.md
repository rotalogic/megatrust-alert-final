# MegaTrust Alert

Aplikasi web kesiapsiagaan gempa dan tsunami: laporan gempa dari BMKG, USGS, dan EMSC, alarm, elevasi lokasi, panduan evakuasi, mode latihan, dan timer SOS yang mengirim pesan lewat Telegram bila pengguna tidak menekan "Saya Aman".

Aplikasi ini belum memuat titik evakuasi resmi. Ikuti rambu dan arahan pemerintah setempat.

## Isi Tas Siaga Bencana

![Poster isi tas siaga bencana](public/tas-siaga.webp)

| Barang | Kegunaan |
| --- | --- |
| Tas ransel yang kuat | Menampung semua barang dan membuat kedua tangan tetap bebas saat berlari. |
| Air minum (minimal 2 liter) | Bawa lebih banyak bila sanggup. Idealnya ada persediaan untuk 3 hari. |
| Makanan siap saji (kaleng, biskuit) | Pilih yang tahan lama dan bisa dimakan tanpa dimasak. Cek tanggal kedaluwarsa. |
| Power bank dan kabel | Menjaga ponsel tetap hidup untuk menghubungi keluarga. Isi ulang secara berkala. |
| Senter dan baterai | Penerangan saat listrik padam. Sertakan baterai cadangan. |
| Kotak P3K dan obat pribadi | Perban, antiseptik, serta obat rutin seperti obat asma atau darah tinggi. |
| Catatan penting dan pulpen | Tulis nomor keluarga dan tempat berkumpul, untuk berjaga bila ponsel mati. |
| Dokumen penting (KTP, KK, dll) | Simpan asli atau salinannya dalam kantong kedap air. |
| Radio portabel | Tetap menerima informasi resmi saat jaringan seluler terganggu. |
| Masker | Melindungi pernapasan dari debu reruntuhan. |
| Peluit | Memberi tanda minta tolong tanpa menghabiskan suara. |
| Selimut darurat | Menahan panas tubuh di malam hari atau saat pakaian basah. |
| Jas hujan atau ponco | Menjaga tubuh tetap kering selama di luar ruangan. |

Tambahkan juga uang tunai pecahan kecil dan pakaian ganti.

## Menjalankan di komputer sendiri

Butuh Node.js versi 22 atau lebih baru.

```bash
npm install
npm run server   # API di http://localhost:8787
npm run dev      # aplikasi di http://localhost:3000 (terminal kedua)
```

Pengaturan opsional (login Google, rahasia sesi, alamat publik) dijelaskan di `.env.example`.
