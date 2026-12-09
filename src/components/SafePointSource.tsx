import React from 'react';
import { SafePoint } from '../types';
import { t, locale } from '../i18n';

const accessDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });

/** Who says this point is safe. Shown wherever a point is offered as a destination. */
export const SafePointSource: React.FC<{ point: SafePoint; onDark?: boolean }> = ({ point, onDark = false }) => {
  const text = onDark ? 'text-slate-300' : 'text-slate-600';
  const link = onDark ? 'text-sky-300' : 'text-blue-700';
  const { tanggalAkses } = point.sumber;
  const instansi = t(point.sumber.instansi);
  const rujukan = t(point.sumber.rujukan);
  if (point.jenis === 'perkiraan') {
    return (
      <p className={`text-[11px] ${text} leading-relaxed break-words`}>
        <strong>{t('Perkiraan aplikasi, bukan titik evakuasi resmi.')}</strong> {' '}{t('Dicari dari {rujukan}. Belum dicek apakah ada jalan, bangunan, atau izin masuk, dan tinggi saja tidak menjamin aman dari tsunami. Utamakan rambu dan arahan petugas.', { rujukan })}
      </p>
    );
  }
  return (
    <p className={`text-[11px] ${text} leading-relaxed break-words`}>
      {t('Sumber titik:')}{' '} <strong>{instansi}</strong>,{' '}
      {/^https?:/i.test(rujukan) ? (
        <a href={rujukan} target="_blank" rel="noreferrer" className={`underline ${link}`}>
          {new URL(rujukan).hostname}
        </a>
      ) : (
        rujukan
      )}
      {t('. Diakses {accessDate}.', { accessDate: accessDate(tanggalAkses) })}{point.catatan && <> {point.catatan}</>}
    </p>
  );
};
