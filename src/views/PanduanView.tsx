import React, { useState } from 'react';
import { 
  BookOpen, 
  ShieldAlert, 
  CheckCircle2, 
  XCircle, 
  ExternalLink, 
  AlertTriangle, 
  Waves, 
  HelpCircle, 
  Backpack, 
  Phone,
  Flame,
  Radio,
  FileText
} from 'lucide-react';

export const PanduanView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'langkah' | 'tanda' | 'tas' | 'faq'>('langkah');

  const steps = [
    {
      no: 1,
      judul: 'Lindungi Diri Saat Gempa Berlangsung',
      metode: 'Drop, Cover, and Hold On',
      deskripsi: 'Merunduk ke lantai, berlindung di bawah meja kokoh, dan pegang kaki meja erat-erat hingga guncangan mereda. Jauhi jendela kaca, cermin, dan benda gantung.',
      tag: 'Detik 0 - 60',
      color: 'bg-red-500'
    },
    {
      no: 2,
      judul: 'Segera Tinggalkan Garis Pantai',
      metode: 'Prinsip 20-20-20',
      deskripsi: 'Jika gempa dirasakan kuat lebih dari 20 detik, jangan menunggu sirine atau air laut surut. Segera lari menjauhi pantai dalam waktu kurang dari 20 menit menuju ketinggian minimal 20-40 meter.',
      tag: 'Menit 1 - 5',
      color: 'bg-orange-500'
    },
    {
      no: 3,
      judul: 'Menuju Titik Aman (Elevasi ≥ 40 mdpl)',
      metode: 'Ikuti Rambu Hijau Evakuasi',
      deskripsi: 'Targetkan bukit terdekat atau Tempat Evakuasi Sementara (TES) bertingkat yang ditunjuk pemerintah setempat. Ikuti rambu evakuasi di sekitar Anda.',
      tag: 'Menit 5 - 20',
      color: 'bg-emerald-500'
    },
    {
      no: 4,
      judul: 'Utamakan Bergerak dengan Jalan Kaki',
      metode: 'Cegah Kemacetan Total',
      deskripsi: 'Kendaraan roda empat memicu macet massal yang menjebak korban. Gunakan jalan kaki atau lari. Roda dua hanya bila jalan dipastikan steril dan jarak evakuasi cukup jauh.',
      tag: 'Mobilitas Cepat',
      color: 'bg-blue-500'
    },
    {
      no: 5,
      judul: 'Bantu Keluarga & Kelompok Rentan',
      metode: 'Evakuasi Berkelompok',
      deskripsi: 'Dahulukan anak-anak, lansia, disabilitas, dan ibu hamil. Pastikan seluruh anggota keluarga membawa tanda pengenal dan kontak darurat.',
      tag: 'Kemanusiaan',
      color: 'bg-purple-500'
    },
    {
      no: 6,
      judul: 'Tetap Bertahan di Titik Ketinggian',
      metode: 'Waspada Gelombang Susulan',
      deskripsi: 'Gelombang tsunami pertama bukan yang terbesar! Gelombang ke-2 atau ke-3 seringkali jauh lebih mematikan. Jangan turun sampai BMKG mencabut peringatan.',
      tag: 'Pasca Gelombang',
      color: 'bg-slate-700'
    },
  ];

  const signs = [
    {
      judul: 'Guncangan Gempa Yang Sangat Kuat',
      detail: 'Gempa yang membuat Anda sulit berdiri tegak atau berlangsung lebih dari 20-30 detik di pesisir adalah sinyal alami tsunami tercepat.',
    },
    {
      judul: 'Air Laut Tiba-Tiba Surut Luar Biasa',
      detail: 'Garis pantai mundur ratusan meter hingga karang dan ikan terdampar kelihatan. JANGAN mendekati pantai untuk memungut ikan!',
    },
    {
      judul: 'Suara Gemuruh Seperti Pesawat Jet atau Guntur',
      detail: 'Suara dentuman gemuruh dari arah tengah laut mendengung keras akibat benturan massa air raksasa berkecepatan tinggi.',
    },
    {
      judul: 'Bau Belerang atau Amis Laut Yang Menyengat',
      detail: 'Akibat turbulensi dasar samudra yang mengaduk endapan lumpur dan gas organik ke permukaan air laut.',
    },
  ];

  // Same items and order as the poster in public/tas-siaga.webp.
  const disasterBag = [
    { item: 'Tas ransel yang kuat', use: 'Menampung semua barang dan membuat kedua tangan tetap bebas saat berlari.' },
    { item: 'Air minum (minimal 2 liter)', use: 'Bawa lebih banyak bila sanggup. Idealnya ada persediaan untuk 3 hari.' },
    { item: 'Makanan siap saji (kaleng, biskuit)', use: 'Pilih yang tahan lama dan bisa dimakan tanpa dimasak. Cek tanggal kedaluwarsa.' },
    { item: 'Power bank dan kabel', use: 'Menjaga ponsel tetap hidup untuk menghubungi keluarga. Isi ulang secara berkala.' },
    { item: 'Senter dan baterai', use: 'Penerangan saat listrik padam. Sertakan baterai cadangan.' },
    { item: 'Kotak P3K dan obat pribadi', use: 'Perban, antiseptik, serta obat rutin seperti obat asma atau darah tinggi.' },
    { item: 'Catatan penting dan pulpen', use: 'Tulis nomor keluarga dan tempat berkumpul, untuk berjaga bila ponsel mati.' },
    { item: 'Dokumen penting (KTP, KK, dll)', use: 'Simpan asli atau salinannya dalam kantong kedap air.' },
    { item: 'Radio portabel', use: 'Tetap menerima informasi resmi saat jaringan seluler terganggu.' },
    { item: 'Masker', use: 'Melindungi pernapasan dari debu reruntuhan.' },
    { item: 'Peluit', use: 'Memberi tanda minta tolong tanpa menghabiskan suara.' },
    { item: 'Selimut darurat', use: 'Menahan panas tubuh di malam hari atau saat pakaian basah.' },
    { item: 'Jas hujan atau ponco', use: 'Menjaga tubuh tetap kering selama di luar ruangan.' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner Card matching screenshot */}
      <div className="bg-slate-900 rounded-2xl p-6 sm:p-8 text-white relative overflow-hidden border border-slate-800 shadow-sm">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 text-xs font-extrabold tracking-wider uppercase">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Protokol Resmi BNPB & BMKG</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
            Panduan Kesiapsiagaan & Evakuasi Tsunami
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Waktu respon awal (golden time) adalah 15-20 menit pertama. Pengetahuan dan reflek evakuasi Anda adalah penyelamat utama bagi keluarga.
          </p>
        </div>
      </div>

      {/* Navigation Subtabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
        <button
          onClick={() => setActiveTab('langkah')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'langkah' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          6 Langkah Evakuasi
        </button>
        <button
          onClick={() => setActiveTab('tanda')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'tanda' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Tanda Alami Tsunami
        </button>
        <button
          onClick={() => setActiveTab('tas')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'tas' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Tas Siaga Bencana (B3)
        </button>
        <button
          onClick={() => setActiveTab('faq')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'faq' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Mitos vs Fakta
        </button>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Interactive Content Area (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {activeTab === 'langkah' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  <strong>Ingat rumus 20-20-20:</strong> Gempa 20 detik, punya waktu 20 menit, lari ke ketinggian 20-40 meter!
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {steps.map((s) => (
                  <div key={s.no} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className={`w-7 h-7 rounded-xl ${s.color} text-white font-black text-xs flex items-center justify-center shadow-xs`}>
                            {s.no}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {s.tag}
                          </span>
                        </div>
                      </div>
                      <h4 className="font-extrabold text-sm text-slate-900 leading-snug">{s.judul}</h4>
                      <p className="text-xs font-bold text-red-600 mt-0.5">{s.metode}</p>
                      <p className="text-xs text-slate-600 mt-2 leading-relaxed">{s.deskripsi}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'tanda' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
              <h3 className="font-black text-base text-slate-900">4 Tanda Alami Peringatan Tsunami di Pantai</h3>
              <p className="text-xs text-slate-500">
                Alat teknologi peringatan dini (EWS) bisa rusak terkena gempa. Percayalah pada tanda-tanda alam ini tanpa menunggu sirene:
              </p>

              <div className="space-y-3">
                {signs.map((sign, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </div>
                    <div>
                      <h5 className="font-extrabold text-xs text-slate-900">{sign.judul}</h5>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{sign.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'tas' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
              <div className="flex items-center gap-2">
                <Backpack className="w-5 h-5 text-red-600" />
                <h3 className="font-black text-base text-slate-900">Checklist Tas Siaga Bencana (B3)</h3>
              </div>
              <p className="text-xs text-slate-500">
                Siapkan ransel kedap air di dekat pintu keluar rumah agar bisa langsung dibawa saat sirine berbunyi:
              </p>

              <a
                href="/tas-siaga.webp"
                target="_blank"
                rel="noreferrer"
                className="block max-w-xl mx-auto rounded-2xl overflow-hidden border border-slate-200"
              >
                <img
                  src="/tas-siaga.webp"
                  alt="Poster isi tas siaga bencana: ransel merah dikelilingi perlengkapan darurat berlabel. Daftar lengkapnya ada di bawah gambar."
                  width={1213}
                  height={1297}
                  loading="lazy"
                  className="w-full h-auto"
                />
              </a>
              <p className="text-[11px] text-slate-500 text-center">Ketuk gambar untuk membukanya dalam ukuran penuh.</p>

              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                {disasterBag.map((entry) => (
                  <li key={entry.item} className="py-3 border-t border-slate-100 flex items-start gap-2.5 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-800">{entry.item}</div>
                      <p className="text-slate-600 mt-0.5 leading-relaxed">{entry.use}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <p className="text-xs text-slate-600 leading-relaxed">
                Tambahkan juga uang tunai pecahan kecil (ATM mungkin tidak berfungsi) dan pakaian ganti.
              </p>
            </div>
          )}

          {activeTab === 'faq' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="font-black text-base text-slate-900">Mitos vs Fakta Tsunami</h3>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-red-50/70 border border-red-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-700">
                    <XCircle className="w-4 h-4 text-red-600" />
                    <span>MITOS: Tsunami hanya berupa satu gelombang ombak raksasa.</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-700 pl-6">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span><strong>FAKTA:</strong> Tsunami adalah serangkaian gelombang (gelombang kereta api) yang bisa berlangsung selama berjam-jam. Gelombang kedua atau ketiga sering kali jauh lebih dahsyat.</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-red-50/70 border border-red-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-700">
                    <XCircle className="w-4 h-4 text-red-600" />
                    <span>MITOS: Kalau air surut, kita boleh memungut ikan di pantai.</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-700 pl-6">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span><strong>FAKTA:</strong> Air laut yang surut adalah perangkap mematikan. Gelombang berikutnya akan menyapu pantai dalam hitungan menit dengan kecepatan ratusan km/jam.</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-red-50/70 border border-red-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-700">
                    <XCircle className="w-4 h-4 text-red-600" />
                    <span>MITOS: Naik mobil lebih cepat daripada lari saat tsunami.</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-700 pl-6">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span><strong>FAKTA:</strong> Mobil adalah penyebab utama kemacetan total jalur evakuasi saat bencana di Palu, Aceh, dan Pangandaran. Selalu prioritaskan berjalan kaki ke bukit!</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Official Sources & Dos / Don'ts (4 cols) matching screenshot */}
        <div className="lg:col-span-4 space-y-4">
          {/* Official Contact Box */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h4 className="font-extrabold text-sm text-slate-900">Saluran Resmi Darurat</h4>
            <div className="space-y-2 text-xs">
              <a 
                href="tel:112"
                className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center justify-between hover:bg-red-100"
              >
                <span>Panggilan Darurat Nasional</span>
                <span className="font-black text-sm">112</span>
              </a>
              <a 
                href="tel:115"
                className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 font-bold flex items-center justify-between hover:bg-blue-100"
              >
                <span>BASARNAS (Pencarian & Pertolongan)</span>
                <span className="font-black text-sm">115</span>
              </a>
              <a 
                href="tel:196"
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-bold flex items-center justify-between hover:bg-slate-100"
              >
                <span>Call Center BMKG Pusat</span>
                <span className="font-black text-sm">196</span>
              </a>
            </div>
          </div>

          {/* Yang Tidak Boleh Dilakukan */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h4 className="font-extrabold text-sm text-red-600 flex items-center gap-1.5">
              <XCircle className="w-4 h-4" />
              <span>Yang Tidak Boleh Dilakukan</span>
            </h4>
            <ul className="space-y-2 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <span className="text-red-500 font-bold">•</span>
                <span>Jangan pergi ke pantai untuk melihat tsunami datang.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-500 font-bold">•</span>
                <span>Jangan menyebarkan hoaks atau info yang tidak bersumber dari BMKG/BNPB.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-500 font-bold">•</span>
                <span>Jangan kembali ke rumah sebelum status resmi peringatan dicabut.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-500 font-bold">•</span>
                <span>Jangan menggunakan lift selama dan setelah gempa.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
