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

Butuh Node.js versi 22.13 atau lebih baru.

```bash
npm install
npm run server   # API di http://localhost:8787
npm run dev      # aplikasi di http://localhost:3000 (terminal kedua)
```

Pengaturan opsional (login Google, rahasia sesi, alamat publik) dijelaskan di `.env.example`.

## Mengisi titik evakuasi resmi

Titik evakuasi dibaca dari [`data/titik-evakuasi.csv`](data/titik-evakuasi.csv), dan hanya boleh diisi dari data instansi pemerintah.

### Isi berkas saat ini

79 titik berstatus **eksisting** dari layanan GIS BNPB (`gis.bnpb.go.id`), hasil riset tanggal 9 Desember 2026:

| Wilayah | Titik | Jenis |
| --- | ---: | --- |
| Kabupaten Badung, Bali | 58 | 50 gedung evakuasi vertikal (hotel dan bangunan bertingkat di Nusa Dua, Jimbaran, Kuta, Seminyak, Tanjung Benoa), 6 titik kumpul, 3 evakuasi horizontal. Satu gedung tercatat dua nama di koordinat yang sama dan dimuat sekali. |
| Kabupaten Jembrana, Bali | 8 | Tempat evakuasi sementara (TES). |
| Kabupaten Cilacap, Jawa Tengah | 13 | 7 TES dan 6 tempat evakuasi akhir (TEA), namanya hanya nomor atau kode dari sumber. |

Yang perlu diketahui:

- Titik **usulan atau rekomendasi tidak dimasukkan** (97 titik di sumber yang sama). Itu rencana, belum tentu terbangun.
- Data Badung berasal dari survei sekitar 2018. Nama hotel dan status kerja samanya bisa sudah berubah. Catatan ini tampil di aplikasi.
- Sumber hampir tidak mencantumkan elevasi tanah, jadi kolom `elevasi` **kosong** untuk semua titik. Tiga titik evakuasi horizontal di Nusa Dua mencatat "+40/+58/+50 m HWL" tanpa menjelaskan acuan tingginya, sehingga angkanya hanya ada di `catatan`. Ketinggian gedung juga tidak dianggap sebagai elevasi tanah.
- Nama ditulis persis seperti di sumber, termasuk salah ketik di sumber ("titk kumpul pantai samuh"). Beberapa gedung muncul dua kali dengan koordinat yang beda tipis, sebagaimana tercatat di sumber.
- Belum ada titik berkoordinat dari sumber resmi untuk Malang Selatan. 12 gedung TES Kementerian PUPR hanya diumumkan tanpa koordinat, jadi tidak dimasukkan.
- Cocokkan tiap baris dengan layanan aslinya sebelum deploy. Pemeriksaan di bawah tidak bisa membuktikan sumbernya asli.

### Format berkas

| Kolom | Isi |
| --- | --- |
| `nama`, `alamat` | Seperti tertulis di sumber. |
| `lat`, `lng` | Koordinat desimal di wilayah Indonesia. |
| `elevasi` | Meter di atas permukaan laut menurut sumber. **Boleh kosong** bila sumber tidak mencantumkannya; aplikasi lalu menulis "elevasi tidak tercantum", bukan angka tebakan. |
| `sumber_instansi` | Nama instansi, misalnya BNPB atau BPBD kabupaten atau kota. |
| `sumber_rujukan` | Tautan berdomain `.go.id`, atau judul dan nomor dokumen resmi. |
| `tanggal_akses` | `YYYY-MM-DD`. |
| `catatan` | Opsional. Keterangan dari sumber, misalnya tahun survei atau kapasitas. Tampil di bawah sumber titik. |

Kolom selain `elevasi` dan `catatan` wajib. Satu baris yang kurang atau tidak memenuhi syarat membuat `npm run build` dan `npm test` gagal, disertai nomor barisnya. CSV dari Excel dengan pemisah titik koma juga terbaca.

Pemeriksaan ini menolak isian yang asal, tetapi **tidak bisa membuktikan sumbernya asli**. Titik hanya ditampilkan kepada pengguna dalam jarak 10 km.

### Tanah lebih tinggi dari data elevasi (perkiraan)

Tempat yang belum punya titik resmi tidak dibiarkan kosong. Aplikasi mengambil 80 titik elevasi dalam radius 3 km dari lokasi pengguna (model medan Copernicus DEM 90 m lewat Open-Meteo, satu permintaan tanpa kunci), lalu menawarkan hingga 3 titik terdekat di arah berbeda yang tingginya minimal 40 mdpl dan sedikitnya 10 m di atas posisi pengguna.

- Titik ini selalu berlabel **perkiraan**, bukan titik evakuasi resmi, di kartu, peta, dan petunjuk rute. Aplikasi tidak mengecek jalan, bangunan, izin masuk, atau jangkauan tsunami. Tinggi saja tidak menjamin aman.
- Hibrida: titik resmi diutamakan bila ada dalam 15 menit jalan. Bila tidak, tanah lebih tinggi terdekat menjadi tujuan utama. Pengguna tetap bisa memilih titik lain di peta.
- Hasil disimpan di perangkat per lokasi (±110 m, 30 hari), jadi tetap muncul saat offline di tempat yang pernah dibuka.
- Bila layanan elevasi tidak terjangkau dan belum ada cache, aplikasi mengatakannya dan kembali ke anjuran umum.
- Rute ke titik ini memakai OSRM bila ada jalan, dan bila tidak berupa garis perkiraan yang berlabel bukan jalan.

## Membuka dari ponsel lewat Wi-Fi yang sama

1. Jalankan kedua perintah di atas.
2. Cari alamat IPv4 komputer di jaringan Wi-Fi (Windows: `ipconfig`), misalnya `192.168.1.10`.
3. Di ponsel yang tersambung ke Wi-Fi yang sama, buka `http://192.168.1.10:3000`.

Cara ini untuk mencoba saja:

- GPS ponsel tidak berfungsi karena alamatnya bukan HTTPS. Pilih lokasi secara manual.
- Login Google tidak bisa dipakai. Daftar dengan email dan kata sandi.
- Tombol Bagikan tidak berfungsi, juga karena bukan HTTPS.
- Siapa pun di jaringan Wi-Fi itu bisa membuka alamatnya.
- Bila alamat IP komputer berubah, jalankan ulang `npm run server`.

## Deploy produksi

Satu proses Node menyajikan aplikasi dan API sekaligus. Hosting yang dipakai harus menyediakan:

- Node.js 22.13 atau lebih baru.
- Alamat HTTPS.
- Penyimpanan persisten yang tidak terhapus saat deploy ulang (akun, kontak, dan timer SOS ada di sana).
- Proses yang selalu menyala, dan **satu instance saja**. Server memeriksa timer SOS tiap 10 detik.

### Variabel lingkungan

| Nama | Wajib | Isi |
| --- | --- | --- |
| `APP_URL` | Ya | Alamat publik, harus diawali `https://`. |
| `BETTER_AUTH_SECRET` | Ya | Minimal 32 karakter acak. Juga dipakai mengenkripsi token Telegram dan API key CallMeBot di database. Jangan diganti setelah pengguna menyimpan token, karena token lama tidak bisa dibuka lagi dan harus diisi ulang. |
| `DATA_DIR` | Ya | Folder di penyimpanan persisten, misalnya `/var/data`. |
| `PORT` | Tidak | Biasanya diisi oleh hosting. Bawaan 8787. |
| `CRON_SECRET` | Tidak | Mengaktifkan `POST /api/sos/check` sebagai cadangan. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Tidak | Login Google. Redirect URI: `<APP_URL>/api/auth/callback/google`. |

Membuat nilai acak untuk `BETTER_AUTH_SECRET` atau `CRON_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### Perintah

| Tahap | Perintah |
| --- | --- |
| Build | `npm ci --include=dev && npm run build` |
| Start | `npm start` |

`--include=dev` diperlukan karena sebagian alat build ada di `devDependencies`. Server menolak menyala bila variabel wajib kosong, secret terlalu pendek, `APP_URL` bukan HTTPS, atau folder `dist` belum dibangun.

### Health check

Arahkan pemantau hosting ke `GET /api/health`. Jawabannya `200` bila pemeriksaan SOS berjalan, dan `503` bila sudah lebih dari 60 detik tidak selesai.

### Cadangan untuk hosting yang tidak selalu menyala

Bila server bisa tertidur, timer SOS tidak diperiksa selama ia tidur. Isi `CRON_SECRET`, lalu minta penjadwal luar memanggil endpoint ini tiap menit:

```bash
curl -X POST https://alamat-aplikasi/api/sos/check -H "Authorization: Bearer $CRON_SECRET"
```

SOS bisa terlambat sampai selang jadwal tersebut ditambah waktu server bangun. Hosting yang selalu menyala tetap pilihan utama.

### Verifikasi setelah deploy

1. **Server:** buka `<APP_URL>/api/health`, hasilnya `"ok":true`.
2. **Login:** daftar akun, keluar, lalu masuk lagi.
3. **Data gempa:** buka menu Status Sistem, tekan "Uji Koneksi Jejaring", dan periksa BMKG, USGS, serta EMSC.
4. **GPS:** di ponsel, tekan "Gunakan GPS Asli" dan izinkan lokasi.
5. **Pesan uji:** di Pengaturan, simpan Bot Token Telegram, tambahkan kontak, lalu tekan "Kirim Pesan Uji Coba".
6. **Timer SOS:** di Beranda, tekan "Uji Coba 30 Detik", jangan tekan "Saya Aman", lalu pastikan pesan masuk dan tercatat di "Riwayat Pengiriman SOS".
7. **Data bertahan:** deploy ulang, lalu pastikan akun dan kontak masih ada.

## Dipakai tanpa internet (PWA)

Pada build produksi, aplikasi mendaftarkan service worker (`dist/sw.js`, dibuat otomatis oleh `npm run build`) dan bisa dipasang ke layar utama lewat menu browser. Service worker tidak aktif di `npm run dev`.

| Tetap bisa dibuka tanpa internet | Tidak bisa tanpa internet |
| --- | --- |
| Tampilan aplikasi, Panduan Evakuasi, poster tas siaga | Data gempa BMKG, USGS, EMSC |
| Suara alarm | Ubin peta dan pencarian alamat |
| Titik evakuasi yang sudah dimuat ke aplikasi | Menyimpan pengaturan, mengirim atau membatalkan SOS |
| Halaman Panduan dari layar masuk (tanpa akun) | Masuk atau daftar akun baru |

Catatan:

- Jawaban status login terakhir disimpan di perangkat agar aplikasi tetap terbuka saat offline. Tombol Keluar menghapusnya.
- Timer SOS yang sudah berjalan tetap dipantau server walau ponsel offline.
- Versi baru aplikasi baru terpakai setelah halaman dimuat ulang saat online.
- Belum diuji di browser nyata: pemutaran suara alarm dari cache saat offline. Logika pemotongan byte range diuji terpisah, tetapi pemutaran di browser belum.

## Mode mudah dibaca

Tombol "Teks besar dan kontras tinggi" (menu samping, bilah atas, dan layar masuk) memperbesar teks 125%, menggelapkan warna abu pucat, menebalkan garis, mematikan animasi, dan memperbesar area sentuh. Pilihan tersimpan di perangkat. Bila belum pernah dipilih, mengikuti pengaturan "kontras tinggi" dari sistem operasi.

## Notifikasi gempa saat aplikasi ditutup (Web Push)

Mati sampai server diberi sepasang kunci VAPID. Buat dengan `npm run vapid`, lalu isi `VAPID_PUBLIC_KEY` dan `VAPID_PRIVATE_KEY` (kunci privat rahasia, jangan di-commit). Bila `APP_URL` bukan HTTPS, isi juga `VAPID_SUBJECT` (`mailto:` atau `https:`). Tanpa kunci, Pengaturan menampilkan "Server belum aktif" dan log server mencatat `[push] Nonaktif`.

Cara kerja:

- Server membaca BMKG dan USGS tiap menit, lalu mencocokkan setiap gempa dengan lokasi dan ambang (magnitudo, radius) milik tiap akun yang berlangganan. Ambang dan batas usia 30 menit sama dengan alarm di aplikasi, tidak diubah.
- Satu gempa hanya dikirim sekali per perangkat, walau BMKG dan USGS melaporkannya bersamaan. Pesan kedaluwarsa dalam 30 menit di layanan push.
- Isi notifikasi hanya magnitudo, jarak, dan sumber. Keterangan tsunami sengaja tidak ada di sana; itu dibaca di aplikasi dari pernyataan BMKG.
- Pengguna mengaktifkannya di Pengaturan, "Notifikasi Saat Aplikasi Ditutup", dan bisa mengirim pesan uji yang berlabel jelas bukan gempa.
- Server menyimpan lokasi dibulatkan sekitar 1 km per perangkat. Data itu dihapus saat notifikasi dimatikan atau pengguna keluar.
- Server hanya mau mengirim ke alamat layanan push Chrome/Edge (googleapis.com), Firefox (push.services.mozilla.com), Windows (notify.windows.com), dan Safari (push.apple.com), agar alamat langganan tidak bisa mengarahkan server ke alamat internal.

Cadangan bila Web Push tidak tersedia (browser tidak mendukung, izin ditolak, kunci belum diisi): peringatan tetap datang dari pemantauan di dalam aplikasi, **tetapi hanya selama aplikasi terbuka**. Pengaturan menyebut hal ini terang-terangan. Di iPhone dan iPad, notifikasi hanya bekerja setelah aplikasi dipasang ke layar utama.

Belum diuji di browser nyata: penerimaan dan tampilan notifikasi di perangkat. Yang teruji adalah logika pencocokan dan penghapusan duplikat (tes otomatis), validasi rute, dan pengiriman bertanda tangan VAPID sampai ke layanan push Google, yang menolak langganan percobaan.

## Dasbor responder

Menu "Dasbor Responder" hanya muncul untuk akun yang diberi peran itu, dan server memeriksa peran di setiap permintaan, bukan hanya menyembunyikan menu.

**Memberi peran.** Peran tidak bisa diklaim lewat aplikasi, karena email tidak diverifikasi dan siapa pun bisa mendaftar dengan email apa saja. Orangnya mendaftar dulu, lalu pemilik server menjalankan:

```bash
npm run responder -- add nama@instansi.go.id
npm run responder -- remove nama@instansi.go.id
npm run responder -- list
```

Di produksi, jalankan dengan `DATA_DIR` yang sama dengan server.

**Yang dilihat responder.** Hanya hitungan akun menurut status, bukan siapa mereka:

| Status | Arti |
| --- | --- |
| Saya Aman | Sudah menekan "Saya Aman". |
| Belum merespons | Timer berjalan dan belum dikonfirmasi aman. |
| SOS terkirim | Timer habis dan pesan SOS sudah dikirim. |
| Belum ada status | Berbagi aktif, tetapi tidak ada timer nyata dalam 24 jam terakhir. Timer uji tidak dihitung. |

**Perlindungan privasi.**

- Berbagi mati secara bawaan. Pengguna menyalakannya sendiri di Pengaturan, "Bagikan Status ke Responder", dan bisa mematikannya kapan saja. Akun yang tidak menyalakannya tidak terlihat sama sekali, termasuk dalam total.
- Tidak ada nama, email, kontak, id akun, nama tempat, atau koordinat pasti dalam jawaban server (dicek oleh tes otomatis). Wilayah dibulatkan ke sel sekitar 28 km.
- Wilayah yang berisi kurang dari 3 akun tidak dirinci, tetapi tetap masuk total. Selisih antara total dan rincian itu masih menunjukkan berapa akun di wilayah kecil, tanpa menunjukkan siapa atau di mana.
- Jawaban dasbor tidak boleh disimpan cache.
- Belum ada catatan audit siapa yang membuka dasbor.

## SMS cadangan untuk SOS

Mati kecuali `SMS_ENABLED=true`. Pengaturan selalu menampilkan statusnya ("Mati" atau "Aktif"), dan SOS berjalan seperti biasa saat mati.

Server mengirim HTTP POST ke penyedia SMS mana pun yang punya endpoint HTTPS. Isi lewat variabel `SMS_*` di [`.env.example`](.env.example): alamat, format (`json` atau `form`), header otorisasi, nama bidang nomor dan teks, serta bidang tetap tambahan. Contoh gaya Twilio: `SMS_FORMAT=form`, `SMS_TO_FIELD=To`, `SMS_TEXT_FIELD=Body`, `SMS_EXTRA_FIELDS={"From":"+1..."}`, `SMS_AUTHORIZATION=Basic ...`.

- SMS hanya cadangan. Dipakai bila Telegram atau WhatsApp otomatis gagal, atau bila kontak tidak punya saluran otomatis. Saluran yang berhasil tidak memicu SMS.
- Riwayat SOS mencatat saluran `sms-cadangan` beserta alasan saluran pertama gagal. Status "diterima" berarti penyedia menerima pesan, bukan bahwa pesan sudah dibaca.
- Pesan dipotong 480 karakter. Nomor kontak dikirim ke penyedia SMS, dan penyedia bisa menarik biaya per pesan.
- Belum diuji ke penyedia SMS nyata, karena itu butuh akun dan saldo milik Anda. Yang teruji adalah isi permintaan (JSON dan form), logika cadangan, dan penanganan galat lewat tes otomatis.
