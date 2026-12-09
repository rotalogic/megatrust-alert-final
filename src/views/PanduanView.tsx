import React, { useState } from 'react';
import { 
  BookOpen, 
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
import { t } from '../i18n';

export const PanduanView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'langkah' | 'tanda' | 'tas' | 'faq'>('langkah');

  const steps = [
    {
      no: 1,
      judul: t('Lindungi Diri Saat Gempa Berlangsung'),
      metode: t('Drop, Cover, and Hold On'),
      deskripsi: t('Merunduk ke lantai, berlindung di bawah meja kokoh, dan pegang kaki meja erat-erat hingga guncangan mereda. Jauhi jendela kaca, cermin, dan benda gantung.'),
      tag: 'Detik 0 - 60',
      color: 'bg-red-700'
    },
    {
      no: 2,
      judul: t('Segera Tinggalkan Garis Pantai'),
      metode: t('Prinsip 20-20-20'),
      deskripsi: t('Jika gempa dirasakan kuat lebih dari 20 detik, jangan menunggu sirine atau air laut surut. Segera lari menjauhi pantai dalam waktu kurang dari 20 menit menuju ketinggian minimal 20-40 meter.'),
      tag: 'Menit 1 - 5',
      color: 'bg-orange-700'
    },
    {
      no: 3,
      judul: t('Menuju Titik Aman (Elevasi ≥ 40 mdpl)'),
      metode: t('Ikuti Rambu Hijau Evakuasi'),
      deskripsi: t('Targetkan bukit terdekat atau Tempat Evakuasi Sementara (TES) bertingkat yang ditunjuk pemerintah setempat. Ikuti rambu evakuasi di sekitar Anda.'),
      tag: 'Menit 5 - 20',
      color: 'bg-emerald-700'
    },
    {
      no: 4,
      judul: t('Utamakan Bergerak dengan Jalan Kaki'),
      metode: t('Cegah Kemacetan Total'),
      deskripsi: t('Kendaraan roda empat memicu macet massal yang menjebak korban. Gunakan jalan kaki atau lari. Roda dua hanya bila jalan dipastikan steril dan jarak evakuasi cukup jauh.'),
      tag: 'Mobilitas Cepat',
      color: 'bg-blue-700'
    },
    {
      no: 5,
      judul: t('Bantu Keluarga & Kelompok Rentan'),
      metode: t('Evakuasi Berkelompok'),
      deskripsi: t('Dahulukan anak-anak, lansia, disabilitas, dan ibu hamil. Pastikan seluruh anggota keluarga membawa tanda pengenal dan kontak darurat.'),
      tag: 'Kemanusiaan',
      color: 'bg-purple-700'
    },
    {
      no: 6,
      judul: t('Tetap Bertahan di Titik Ketinggian'),
      metode: t('Waspada Gelombang Susulan'),
      deskripsi: t('Gelombang tsunami pertama bukan yang terbesar! Gelombang ke-2 atau ke-3 seringkali jauh lebih mematikan. Jangan turun sampai BMKG mencabut peringatan.'),
      tag: 'Pasca Gelombang',
      color: 'bg-slate-700'
    },
  ];

  const signs = [
    {
      judul: t('Guncangan Gempa Yang Sangat Kuat'),
      detail: t('Gempa yang membuat Anda sulit berdiri tegak atau berlangsung lebih dari 20-30 detik di pesisir adalah sinyal alami tsunami tercepat.'),
    },
    {
      judul: t('Air Laut Tiba-Tiba Surut Luar Biasa'),
      detail: t('Garis pantai mundur ratusan meter hingga karang dan ikan terdampar kelihatan. JANGAN mendekati pantai untuk memungut ikan!'),
    },
    {
      judul: t('Suara Gemuruh Seperti Pesawat Jet atau Guntur'),
      detail: t('Suara dentuman gemuruh dari arah tengah laut mendengung keras akibat benturan massa air raksasa berkecepatan tinggi.'),
    },
    {
      judul: t('Bau Belerang atau Amis Laut Yang Menyengat'),
      detail: t('Akibat turbulensi dasar samudra yang mengaduk endapan lumpur dan gas organik ke permukaan air laut.'),
    },
  ];

  // Same items and order as the poster in public/tas-siaga.webp.
  const disasterBag = [
    { item: t('Tas ransel yang kuat'), use: t('Menampung semua barang dan membuat kedua tangan tetap bebas saat berlari.') },
    { item: t('Air minum (minimal 2 liter)'), use: t('Bawa lebih banyak bila sanggup. Idealnya ada persediaan untuk 3 hari.') },
    { item: t('Makanan siap saji (kaleng, biskuit)'), use: t('Pilih yang tahan lama dan bisa dimakan tanpa dimasak. Cek tanggal kedaluwarsa.') },
    { item: t('Power bank dan kabel'), use: t('Menjaga ponsel tetap hidup untuk menghubungi keluarga. Isi ulang secara berkala.') },
    { item: t('Senter dan baterai'), use: t('Penerangan saat listrik padam. Sertakan baterai cadangan.') },
    { item: t('Kotak P3K dan obat pribadi'), use: t('Perban, antiseptik, serta obat rutin seperti obat asma atau darah tinggi.') },
    { item: t('Catatan penting dan pulpen'), use: t('Tulis nomor keluarga dan tempat berkumpul, untuk berjaga bila ponsel mati.') },
    { item: t('Dokumen penting (KTP, KK, dll)'), use: t('Simpan asli atau salinannya dalam kantong kedap air.') },
    { item: t('Radio portabel'), use: t('Tetap menerima informasi resmi saat jaringan seluler terganggu.') },
    { item: t('Masker'), use: t('Melindungi pernapasan dari debu reruntuhan.') },
    { item: t('Peluit'), use: t('Memberi tanda minta tolong tanpa menghabiskan suara.') },
    { item: t('Selimut darurat'), use: t('Menahan panas tubuh di malam hari atau saat pakaian basah.') },
    { item: t('Jas hujan atau ponco'), use: t('Menjaga tubuh tetap kering selama di luar ruangan.') },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner Card matching screenshot */}
      <div className="bg-ink rounded-2xl p-6 sm:p-8 text-white relative overflow-hidden border border-slate-800 shadow-sm">
        <div className="relative z-10 max-w-2xl space-y-3">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
            {t('Panduan Kesiapsiagaan & Evakuasi Tsunami')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {t('Waktu respon awal (golden time) adalah 15-20 menit pertama. Pengetahuan dan reflek evakuasi Anda adalah penyelamat utama bagi keluarga.')}
          </p>
        </div>
      </div>

      {/* Navigation Subtabs */}
      <div className="flex flex-wrap items-center gap-2 bg-panel p-2 rounded-2xl border border-line shadow-xs">
        <button
          onClick={() => setActiveTab('langkah')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'langkah' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-300 hover:bg-panel-raised'
          }`}
        >
          {t('6 Langkah Evakuasi')}
        </button>
        <button
          onClick={() => setActiveTab('tanda')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'tanda' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-300 hover:bg-panel-raised'
          }`}
        >
          {t('Tanda Alami Tsunami')}
        </button>
        <button
          onClick={() => setActiveTab('tas')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'tas' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-300 hover:bg-panel-raised'
          }`}
        >
          {t('Tas Siaga Bencana (B3)')}
        </button>
        <button
          onClick={() => setActiveTab('faq')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'faq' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-300 hover:bg-panel-raised'
          }`}
        >
          {t('Mitos vs Fakta')}
        </button>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Interactive Content Area (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {activeTab === 'langkah' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/40 text-amber-100 text-xs flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
                <span>
                  <strong>{t('Ingat rumus 20-20-20:')}</strong> {' '}{t('Gempa 20 detik, punya waktu 20 menit, lari ke ketinggian 20-40 meter!')}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {steps.map((s) => (
                  <div key={s.no} className="bg-panel rounded-2xl border border-line p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className={`w-7 h-7 rounded-xl ${s.color} text-white font-black text-xs flex items-center justify-center shadow-xs`}>
                            {s.no}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {t(s.tag)}
                          </span>
                        </div>
                      </div>
                      <h4 className="font-extrabold text-sm text-white leading-snug">{s.judul}</h4>
                      <p className="text-xs font-bold text-red-300 mt-0.5">{s.metode}</p>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">{s.deskripsi}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'tanda' && (
            <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-5">
              <h3 className="font-black text-base text-white">{t('4 Tanda Alami Peringatan Tsunami di Pantai')}</h3>
              <p className="text-xs text-slate-300">
                {t('Alat teknologi peringatan dini (EWS) bisa rusak terkena gempa. Percayalah pada tanda-tanda alam ini tanpa menunggu sirene:')}
              </p>

              <div className="space-y-3">
                {signs.map((sign, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-panel-raised border border-line flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-200 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </div>
                    <div>
                      <h5 className="font-extrabold text-xs text-white">{sign.judul}</h5>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">{sign.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'tas' && (
            <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-5">
              <div className="flex items-center gap-2">
                <Backpack className="w-5 h-5 text-red-300" />
                <h3 className="font-black text-base text-white">{t('Checklist Tas Siaga Bencana (B3)')}</h3>
              </div>
              <p className="text-xs text-slate-300">
                {t('Siapkan ransel kedap air di dekat pintu keluar rumah agar bisa langsung dibawa saat sirine berbunyi:')}
              </p>

              <a
                href="/tas-siaga.webp"
                target="_blank"
                rel="noreferrer"
                className="block max-w-xl mx-auto rounded-2xl overflow-hidden border border-line"
              >
                <img
                  src="/tas-siaga.webp"
                  alt={t('Poster isi tas siaga bencana: ransel merah dikelilingi perlengkapan darurat berlabel. Daftar lengkapnya ada di bawah gambar.')}
                  width={1213}
                  height={1297}
                  loading="lazy"
                  className="w-full h-auto"
                />
              </a>
              <p className="text-[11px] text-slate-300 text-center">{t('Ketuk gambar untuk membukanya dalam ukuran penuh.')}</p>

              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                {disasterBag.map((entry) => (
                  <li key={entry.item} className="py-3 border-t border-line flex items-start gap-2.5 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <div>
                      <div className="font-bold text-white">{entry.item}</div>
                      <p className="text-slate-300 mt-0.5 leading-relaxed">{entry.use}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <p className="text-xs text-slate-300 leading-relaxed">
                {t('Tambahkan juga uang tunai pecahan kecil (ATM mungkin tidak berfungsi) dan pakaian ganti.')}
              </p>
            </div>
          )}

          {activeTab === 'faq' && (
            <div className="bg-panel rounded-2xl border border-line p-6 shadow-xs space-y-4">
              <h3 className="font-black text-base text-white">{t('Mitos vs Fakta Tsunami')}</h3>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-400/40 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-200">
                    <XCircle className="w-4 h-4 text-red-300" />
                    <span>{t('MITOS: Tsunami hanya berupa satu gelombang ombak raksasa.')}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-200 pl-6">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span><strong>{t('FAKTA:')}</strong> {' '}{t('Tsunami adalah serangkaian gelombang (gelombang kereta api) yang bisa berlangsung selama berjam-jam. Gelombang kedua atau ketiga sering kali jauh lebih dahsyat.')}</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-400/40 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-200">
                    <XCircle className="w-4 h-4 text-red-300" />
                    <span>{t('MITOS: Kalau air surut, kita boleh memungut ikan di pantai.')}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-200 pl-6">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span><strong>{t('FAKTA:')}</strong> {' '}{t('Air laut yang surut adalah perangkap mematikan. Gelombang berikutnya akan menyapu pantai dalam hitungan menit dengan kecepatan ratusan km/jam.')}</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-400/40 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-200">
                    <XCircle className="w-4 h-4 text-red-300" />
                    <span>{t('MITOS: Naik mobil lebih cepat daripada lari saat tsunami.')}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-200 pl-6">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span><strong>{t('FAKTA:')}</strong> {' '}{t('Mobil adalah penyebab utama kemacetan total jalur evakuasi saat bencana di Palu, Aceh, dan Pangandaran. Selalu prioritaskan berjalan kaki ke bukit!')}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Official Sources & Dos / Don'ts (4 cols) matching screenshot */}
        <div className="lg:col-span-4 space-y-4">
          {/* Official Contact Box */}
          <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs space-y-3">
            <h4 className="font-extrabold text-sm text-white">{t('Saluran Resmi Darurat')}</h4>
            <div className="space-y-2 text-xs">
              <a 
                href="tel:112"
                className="p-2.5 rounded-xl bg-red-500/10 border border-red-400/40 text-red-200 font-bold flex items-center justify-between hover:bg-red-500/20"
              >
                <span>{t('Panggilan Darurat Nasional')}</span>
                <span className="font-black text-sm">112</span>
              </a>
              <a 
                href="tel:115"
                className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-400/40 text-blue-200 font-bold flex items-center justify-between hover:bg-blue-500/20"
              >
                <span>{t('BASARNAS (Pencarian & Pertolongan)')}</span>
                <span className="font-black text-sm">115</span>
              </a>
              <a 
                href="tel:196"
                className="p-2.5 rounded-xl bg-panel-raised border border-line text-slate-200 font-bold flex items-center justify-between hover:bg-panel-raised"
              >
                <span>{t('Call Center BMKG Pusat')}</span>
                <span className="font-black text-sm">196</span>
              </a>
            </div>
          </div>

          {/* Yang Tidak Boleh Dilakukan */}
          <div className="bg-panel rounded-2xl border border-line p-5 shadow-xs space-y-3">
            <h4 className="font-extrabold text-sm text-red-300 flex items-center gap-1.5">
              <XCircle className="w-4 h-4" />
              <span>{t('Yang Tidak Boleh Dilakukan')}</span>
            </h4>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <span className="text-red-400 font-bold">•</span>
                <span>{t('Jangan pergi ke pantai untuk melihat tsunami datang.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-400 font-bold">•</span>
                <span>{t('Jangan menyebarkan hoaks atau info yang tidak bersumber dari BMKG/BNPB.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-400 font-bold">•</span>
                <span>{t('Jangan kembali ke rumah sebelum status resmi peringatan dicabut.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-400 font-bold">•</span>
                <span>{t('Jangan menggunakan lift selama dan setelah gempa.')}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
