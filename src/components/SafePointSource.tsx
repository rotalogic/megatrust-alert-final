import React from 'react';
import { SafePoint } from '../types';

const accessDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

/** Who says this point is safe. Shown wherever a point is offered as a destination. */
export const SafePointSource: React.FC<{ point: SafePoint }> = ({ point }) => {
  const { instansi, rujukan, tanggalAkses } = point.sumber;
  if (point.jenis === 'perkiraan') {
    return (
      <p className="text-[11px] text-slate-600 leading-relaxed break-words">
        <strong>Perkiraan aplikasi, bukan titik evakuasi resmi.</strong> Dicari dari {rujukan}. Belum dicek apakah ada
        jalan, bangunan, atau izin masuk, dan tinggi saja tidak menjamin aman dari tsunami. Utamakan rambu dan arahan petugas.
      </p>
    );
  }
  return (
    <p className="text-[11px] text-slate-600 leading-relaxed break-words">
      Sumber titik: <strong>{instansi}</strong>,{' '}
      {/^https?:/i.test(rujukan) ? (
        <a href={rujukan} target="_blank" rel="noreferrer" className="underline text-blue-700">
          {new URL(rujukan).hostname}
        </a>
      ) : (
        rujukan
      )}
      . Diakses {accessDate(tanggalAkses)}.{point.catatan && <> {point.catatan}</>}
    </p>
  );
};
