import React from 'react';

// Text supplied by the operator (RotaLogic). The em dashes were changed to colons and commas; the points about
// background notifications, SMS, Open-Meteo and Nominatim, and responder sharing were added at the operator's request.

const COLLECTED: { label: string; text: string }[] = [
  { label: 'Data akun', text: 'nama dan alamat email dari pendaftaran atau login Google, digunakan untuk mengidentifikasi akun Anda.' },
  {
    label: 'Data lokasi',
    text: 'koordinat GPS dan elevasi perangkat Anda, hanya saat Anda menggunakan fitur yang membutuhkannya (penilaian elevasi, rute evakuasi, dan SOS). Lokasi tidak dilacak terus-menerus di latar belakang, kecuali lokasi pemantauan untuk notifikasi pada butir 5 yang hanya aktif bila Anda menyalakannya.',
  },
  {
    label: 'Kontak darurat dan kredensial kanal notifikasi',
    text: 'nama/nomor kontak darurat serta token bot Telegram atau nomor WhatsApp yang Anda masukkan sendiri di Pengaturan, digunakan semata-mata untuk mengirim pesan SOS atas nama Anda.',
  },
  {
    label: 'Riwayat SOS dan status "Saya Aman"',
    text: 'catatan waktu dan status respons Anda setelah peringatan gempa, agar sistem dead man\'s switch bekerja: bila Anda tidak menekan "Saya Aman", SOS dikirim otomatis ke kontak darurat Anda.',
  },
  {
    label: 'Langganan notifikasi latar belakang (hanya bila Anda menyalakannya)',
    text: 'alamat langganan dari browser Anda dan lokasi pemantauan yang dibulatkan sekitar 1 km, agar server tahu gempa mana yang dekat dan bisa mengirim notifikasi saat aplikasi ditutup. Lokasi ini diperbarui saat Anda mengganti lokasi pemantauan, dan dihapus saat Anda mematikan notifikasi.',
  },
  {
    label: 'Pilihan berbagi status ke responder',
    text: 'bawaannya mati. Bila Anda menyalakannya, status Anda (Saya Aman, belum merespons, atau SOS terkirim) dan lokasi yang dibulatkan ke sel sekitar 28 km dihitung dalam jumlah per wilayah yang dilihat responder yang ditunjuk pengelola server. Nama, kontak, dan koordinat pasti Anda tidak ditampilkan, dan wilayah yang berisi kurang dari 3 akun tidak dirinci. Anda bisa mematikannya kapan saja dan langsung hilang dari hitungan.',
  },
];

const USES = [
  'Menampilkan peringatan gempa dari sumber resmi (BMKG InaTEWS, USGS, EMSC) yang relevan dengan lokasi Anda.',
  'Menghitung elevasi lokasi Anda terhadap ambang aman dan menampilkan rute evakuasi.',
  'Mengirim SOS otomatis berisi lokasi GPS, elevasi, dan tautan peta kepada kontak darurat yang Anda tetapkan, bila Anda tidak merespons setelah gempa.',
  'Menjaga keamanan akun dan mencegah penyalahgunaan layanan.',
];

const SHARING: React.ReactNode[] = [
  <>
    Kami <strong>tidak menjual</strong> data pribadi Anda.
  </>,
  'Pesan SOS dikirim hanya ke kontak darurat yang Anda tetapkan sendiri, melalui kanal yang Anda pilih (Telegram/WhatsApp). Bila pengelola server mengaktifkan SMS cadangan, nomor kontak dan isi pesan SOS juga dikirim ke penyedia SMS yang dipakai pengelola, hanya saat pengiriman lewat Telegram atau WhatsApp gagal atau kontak tidak punya kanal otomatis.',
  'Data gempa yang ditampilkan berasal dari BMKG InaTEWS, USGS, dan EMSC; ketiga lembaga itu adalah sumber data publik, bukan penerima data pribadi Anda.',
  'Peta menggunakan OpenStreetMap/Leaflet dan perutean OSRM; saat fitur peta/rute digunakan, koordinat yang relevan dikirim ke layanan tersebut sebatas untuk menampilkan peta dan menghitung rute.',
  'Koordinat Anda juga dikirim ke Open-Meteo untuk mencari ketinggian tanah (elevasi lokasi dan perkiraan tanah lebih tinggi di sekitar Anda) dan ke Nominatim OpenStreetMap untuk mencari nama tempat, sebatas untuk keperluan itu.',
  'Notifikasi latar belakang dikirim lewat layanan push milik penyedia browser Anda (Google, Mozilla, Microsoft, atau Apple), yang menerima alamat langganan dan isi notifikasi.',
];

const RIGHTS = [
  'Anda dapat mengubah kontak darurat dan kredensial notifikasi kapan saja di Pengaturan.',
  'Anda dapat meminta penghapusan akun dan seluruh data terkait dengan menghubungi kami melalui email di bawah; penghapusan dilakukan paling lambat 30 hari sejak permintaan terverifikasi.',
];

const H2 = 'text-base font-bold text-slate-900';
const LIST = 'list-disc pl-5 space-y-2 text-sm leading-relaxed text-slate-700';

/** Public page at /privacy-policy. It needs no account, so a sign-in screen or an OAuth consent screen can link to it. */
export const PrivacyPolicyView: React.FC = () => (
  <div className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
    <article className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
      <header className="space-y-2">
        <a href="/" className="inline-flex items-center min-h-11 text-sm font-semibold text-red-700 underline underline-offset-2">
          Kembali ke MegaTrust Alert
        </a>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Kebijakan Privasi: MegaTrust Alert</h1>
        <p className="text-sm text-slate-600">Terakhir diperbarui: 9 Desember 2026</p>
        <p className="text-sm leading-relaxed text-slate-700">
          MegaTrust Alert adalah aplikasi web kesiapsiagaan gempa dan tsunami yang dikelola oleh RotaLogic (&quot;kami&quot;). Kebijakan ini
          menjelaskan data apa yang kami kumpulkan, untuk apa, dan hak Anda atas data tersebut.
        </p>
      </header>

      <section className="space-y-2">
        <h2 className={H2}>Data yang kami kumpulkan</h2>
        <ol className={`${LIST} list-decimal`}>
          {COLLECTED.map((item) => (
            <li key={item.label}>
              <strong>{item.label}</strong>: {item.text}
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-2">
        <h2 className={H2}>Untuk apa data digunakan</h2>
        <ul className={LIST}>
          {USES.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className={H2}>Berbagi data</h2>
        <ul className={LIST}>
          {SHARING.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className={H2}>Penyimpanan dan keamanan</h2>
        <p className="text-sm leading-relaxed text-slate-700">
          Data akun, kontak darurat, dan riwayat SOS disimpan di server aplikasi selama akun Anda aktif. Akses ke data dibatasi pada sistem
          yang menjalankan layanan. Kata sandi akun disimpan dalam bentuk hash oleh sistem autentikasi.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className={H2}>Hak Anda</h2>
        <ul className={LIST}>
          {RIGHTS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className={H2}>Anak-anak</h2>
        <p className="text-sm leading-relaxed text-slate-700">
          Layanan ini ditujukan untuk pengguna umum. Kami tidak dengan sengaja mengumpulkan data anak di bawah usia yang diatur peraturan
          perundang-undangan tanpa persetujuan orang tua/wali.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className={H2}>Perubahan kebijakan</h2>
        <p className="text-sm leading-relaxed text-slate-700">
          Perubahan kebijakan ini akan diumumkan di halaman ini dengan tanggal pembaruan terbaru.
        </p>
      </section>

      <section className="space-y-1 text-sm leading-relaxed text-slate-700">
        <h2 className={H2}>Kontak</h2>
        <p>RotaLogic, Malang, Jawa Timur, Indonesia</p>
        <p>
          Email:{' '}
          <a href="mailto:rotalogic.ai@gmail.com" className="font-semibold text-red-700 underline underline-offset-2">
            rotalogic.ai@gmail.com
          </a>
        </p>
        <p>
          Situs:{' '}
          <a href="https://megatrustalert.rotalogic.id" className="font-semibold text-red-700 underline underline-offset-2">
            https://megatrustalert.rotalogic.id
          </a>
        </p>
      </section>
    </article>
  </div>
);
