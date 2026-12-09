import React, { useState } from 'react';
import { Mail, Lock, User, Loader2, AlertTriangle, ShieldCheck, BookOpen, ArrowLeft } from 'lucide-react';
import { signIn, signUp } from '../utils/authClient';
import { AccessibilityToggle } from '../components/AccessibilityToggle';
import { PreferenceControls } from '../components/PreferenceControls';
import { PanduanView } from './PanduanView';
import { t } from '../i18n';

type Mode = 'masuk' | 'daftar';

const GoogleIcon: React.FC = () => (
  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
    <path fill="#4285F4" d="M19.6 10.23c0-.82-.1-1.42-.25-2.05H10v3.72h5.5c-.15.96-.74 2.31-2.04 3.22v2.45h3.16c1.89-1.73 2.98-4.3 2.98-7.34z" />
    <path fill="#34A853" d="M10 20c2.7 0 4.96-.89 6.62-2.42l-3.16-2.45c-.87.59-2.01.95-3.46.95-2.65 0-4.9-1.79-5.7-4.19H1.06v2.53C2.72 17.75 6.09 20 10 20z" />
    <path fill="#FBBC05" d="M4.3 11.9c-.2-.59-.31-1.22-.31-1.9s.11-1.31.31-1.9V5.57H1.06A9.98 9.98 0 0 0 0 10c0 1.61.39 3.14 1.06 4.43z" />
    <path fill="#EA4335" d="M10 3.96c1.47 0 2.79.51 3.83 1.5l2.87-2.87C14.95.99 12.7 0 10 0 6.09 0 2.72 2.25 1.06 5.57L4.3 8.1C5.1 5.7 7.35 3.96 10 3.96z" />
  </svg>
);

export const AuthView: React.FC = () => {
  const [mode, setMode] = useState<Mode>('masuk');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (mode === 'daftar' && password.length < 8) {
      setErrorMessage(t('Kata sandi minimal 8 karakter.'));
      return;
    }

    setIsSubmitting(true);
    const { error } =
      mode === 'masuk'
        ? await signIn.email({ email, password })
        : await signUp.email({ name: name || email.split('@')[0], email, password });
    setIsSubmitting(false);

    if (error) {
      setErrorMessage(error.message || t('Terjadi kesalahan. Periksa kembali data Anda.'));
    }
    // On success, useSession() in App.tsx picks up the new session automatically.
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setIsGoogleLoading(true);
    const { error } = await signIn.social({ provider: 'google', callbackURL: window.location.origin });
    setIsGoogleLoading(false);
    if (error) {
      setErrorMessage(error.message || t('Gagal masuk dengan Google. Coba lagi atau pakai email.'));
    }
    // On success this redirects to Google, then back here; useSession() picks up the session on return.
  };

  // The guide needs no account, so someone without a login can still read it.
  if (isGuideOpen) {
    return (
      <div className="app-backdrop min-h-screen p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setIsGuideOpen(false)}
              className="min-h-11 px-4 rounded-xl bg-white text-slate-800 font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('Kembali ke halaman masuk')}</span>
            </button>
            <div className="flex items-center gap-2 flex-wrap">
              <PreferenceControls variant="chip" />
              <AccessibilityToggle variant="chip" />
            </div>
          </div>
          <PanduanView />
        </div>
      </div>
    );
  }

  return (
    <div className="app-backdrop min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        <div className="flex justify-end items-center gap-2 flex-wrap mb-2">
          <PreferenceControls variant="chip" />
          <AccessibilityToggle variant="chip" />
        </div>
        <div className="flex flex-col items-center mb-4">
          <img src="/logo.png" alt={t('MegaTrust Alert')} width={176} height={176} className="w-44 h-44" />
          <p className="text-xs text-fg font-bold text-center [text-shadow:0_1px_4px_rgb(0_0_0/0.95)] light:[text-shadow:none]">
            {t('Lebih Cepat. Lebih Siap. Lebih Aman.')}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8">
          <h1 className="text-xl font-black text-slate-900 tracking-tight">
            {mode === 'masuk' ? t('Masuk ke Akun Anda') : t('Buat Akun Baru')}
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1.5 leading-relaxed">
            {t('Kontak darurat, bot token, dan riwayat SOS disimpan di akun Anda, sehingga server bisa mengirim pesan walau HP mati.')}
          </p>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isGoogleLoading}
            className="w-full mt-6 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed text-slate-700 font-bold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            {isGoogleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
            <span>{t('Lanjutkan dengan Google')}</span>
          </button>

          <div className="flex items-center gap-3 my-5">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">{t('atau pakai email')}</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'daftar' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="text-xs font-bold text-slate-700">
                  {t('Nama Lengkap')}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('Nama Anda')}
                    className="w-full py-2.5 pl-10 pr-3 bg-white rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="text-xs font-bold text-slate-700">
                {t('Email')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('nama@email.com')}
                  className="w-full py-2.5 pl-10 pr-3 bg-white rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="text-xs font-bold text-slate-700">
                {t('Kata Sandi')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === 'daftar' ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'daftar' ? t('Minimal 8 karakter') : t('Kata sandi Anda')}
                  className="w-full py-2.5 pl-10 pr-3 bg-white rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <p className="text-xs text-red-800 font-medium leading-relaxed">{errorMessage}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('Memproses...')}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>{mode === 'masuk' ? t('Masuk') : t('Buat Akun')}</span>
                </>
              )}
            </button>
          </form>

          <p className="text-xs text-slate-500 font-medium text-center mt-5">
            {mode === 'masuk' ? t('Belum punya akun?') : t('Sudah punya akun?')}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'masuk' ? 'daftar' : 'masuk');
                setErrorMessage(null);
              }}
              className="font-bold text-red-600 hover:text-red-700 underline underline-offset-2 cursor-pointer"
            >
              {mode === 'masuk' ? t('Daftar di sini') : t('Masuk di sini')}
            </button>
          </p>

          <button
            type="button"
            onClick={() => setIsGuideOpen(true)}
            className="w-full mt-4 min-h-11 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>{t('Baca panduan evakuasi tanpa masuk')}</span>
          </button>
        </div>
        <p className="mt-3 text-center">
          <a
            href="/privacy-policy"
            className="inline-flex items-center min-h-11 px-2 text-sm font-semibold text-fg underline underline-offset-2 [text-shadow:0_1px_4px_rgb(0_0_0/0.95)] light:[text-shadow:none]"
          >
            {t('Kebijakan Privasi')}
          </a>
        </p>
      </div>
    </div>
  );
};
