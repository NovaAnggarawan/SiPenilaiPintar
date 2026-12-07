import { Download, X } from 'lucide-react';
import type { ComputedStudentReport, FormulaConfig } from '../types/grading';
import { exportSingleStudentPdf } from '../utils/reportExporters';

interface StudentSummaryDrawerProps {
  student: ComputedStudentReport | null;
  config: FormulaConfig;
  onClose: () => void;
}

export function StudentSummaryDrawer({
  student,
  config,
  onClose,
}: StudentSummaryDrawerProps) {
  if (!student) return null;

  const tpList = [
    {
      label: 'TP 1',
      praktek: student.tp1Praktek,
      formatif: student.tp1Formatif,
      rawScore: student.tp1Raw,
      praktekHadir: student.tp1PraktekHadir,
      formatifHadir: student.tp1FormatifHadir,
      score: student.tp1,
      ketScore: student.ketercapaianTp.scores[0],
      status: student.ketercapaianTp.statuses[0],
    },
    {
      label: 'TP 2',
      praktek: student.tp2Praktek,
      formatif: student.tp2Formatif,
      rawScore: student.tp2Raw,
      praktekHadir: student.tp2PraktekHadir,
      formatifHadir: student.tp2FormatifHadir,
      score: student.tp2,
      ketScore: student.ketercapaianTp.scores[1],
      status: student.ketercapaianTp.statuses[1],
    },
    {
      label: 'TP 3',
      praktek: student.tp3Praktek,
      formatif: student.tp3Formatif,
      rawScore: student.tp3Raw,
      praktekHadir: student.tp3PraktekHadir,
      formatifHadir: student.tp3FormatifHadir,
      score: student.tp3,
      ketScore: student.ketercapaianTp.scores[2],
      status: student.ketercapaianTp.statuses[2],
    },
    {
      label: 'TP 4',
      praktek: student.tp4Praktek,
      formatif: student.tp4Formatif,
      rawScore: student.tp4Raw,
      praktekHadir: student.tp4PraktekHadir,
      formatifHadir: student.tp4FormatifHadir,
      score: student.tp4,
      ketScore: student.ketercapaianTp.scores[3],
      status: student.ketercapaianTp.statuses[3],
    },
  ];

  const totalWeight = Math.max(1, config.bobotTP + config.bobotSAS);
  const pctTP = Math.round((config.bobotTP / totalWeight) * 100);
  const pctSAS = Math.round((config.bobotSAS / totalWeight) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-summary-title"
    >
      <div
        className="h-full w-full max-w-xl overflow-y-auto bg-white border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div>
            <p className="text-xs font-medium text-teal-700">
              Laporan Ringkasan Per Siswa
            </p>
            <h2
              id="student-summary-title"
              className="text-xl font-semibold text-slate-900 mt-0.5"
            >
              {student.nama}
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-mono-num">
              NIS {student.nis} · NISN {student.nisn} · Kelas {student.kelas} ·{' '}
              {student.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Tutup ringkasan siswa"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-8 flex-1">
          {/* Ringkasan Nilai Utama */}
          <section>
            <div className="grid grid-cols-3 divide-x divide-slate-200 border border-slate-200 rounded-lg bg-slate-50/50">
              <div className="p-4">
                <p className="text-xs text-slate-500">Nilai Akademik Awal</p>
                <p className="text-2xl font-semibold font-mono-num text-slate-700 mt-1">
                  {student.nilaiAkademikMurni}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Sebelum faktor hadir</p>
              </div>
              <div className="p-4 bg-white">
                <p className="text-xs font-medium text-teal-700">Nilai Rapot Akhir</p>
                <p className="text-2xl font-bold font-mono-num text-slate-900 mt-1">
                  {student.nilaiRapot}
                </p>
                <p
                  className={`text-xs font-mono-num mt-0.5 font-medium ${
                    student.selisihKonversi >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {student.selisihKonversi >= 0
                    ? `+${student.selisihKonversi} poin penyesuaian`
                    : `${student.selisihKonversi} poin penyesuaian`}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">Total Kehadiran</p>
                <p className="text-2xl font-semibold font-mono-num text-slate-900 mt-1">
                  {student.persentaseKehadiran}%
                </p>
                <p className="text-xs font-mono-num text-slate-500 mt-0.5">
                  {student.totalKehadiran}/{config.hariEfektif} hari
                </p>
              </div>
            </div>
          </section>

          {/* Rincian Data Kehadiran dari DB */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Data Integrasi Absensi &amp; Skor Kehadiran
              </h3>
              <span className="text-xs font-mono-num font-semibold text-teal-700">
                Skor Kehadiran: {student.nilaiKehadiran}/{config.maxNilaiKehadiran}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-3 border border-slate-200 rounded-lg p-4">
              <div>
                <p className="text-xs text-slate-500">Hadir (×{config.bobotHadir})</p>
                <p className="text-lg font-semibold font-mono-num text-emerald-700 mt-0.5">
                  {student.totalKehadiran}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Sakit (×{config.bobotSakit})</p>
                <p className="text-lg font-semibold font-mono-num text-slate-700 mt-0.5">
                  {student.sakit}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Izin (×{config.bobotIzin})</p>
                <p className="text-lg font-semibold font-mono-num text-slate-700 mt-0.5">
                  {student.izin}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Alpa (×{config.bobotAlpa})</p>
                <p
                  className={`text-lg font-semibold font-mono-num mt-0.5 ${
                    student.alpa > 0 ? 'text-rose-700' : 'text-slate-700'
                  }`}
                >
                  {student.alpa}
                </p>
              </div>
            </div>
          </section>

          {/* Analisis Ketercapaian TP 1-4 */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Rincian TP 1–4 (Penyesuaian Kehadiran &amp; Rentang Nilai)
              </h3>
              <span className="text-xs font-mono-num text-slate-600">
                Rata2 Upload: {student.rataRataTpRaw} · TP Akhir: {student.rataRataTp} · SAS: {student.nilaiSas}
              </span>
            </div>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="text-left font-medium px-3 py-2.5">TP</th>
                    <th className="text-right font-medium px-2 py-2.5">Prk Asli</th>
                    <th className="text-right font-medium px-2 py-2.5">Frm Asli</th>
                    <th className="text-right font-medium px-2 py-2.5">Prk Akhir</th>
                    <th className="text-right font-medium px-2 py-2.5">Frm Akhir</th>
                    <th className="text-right font-medium px-2 py-2.5">Rata2 TP</th>
                    <th className="text-right font-medium px-2 py-2.5">(TP+SAS)/2</th>
                    <th className="text-right font-medium px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono-num">
                  {tpList.map((tp) => (
                    <tr key={tp.label}>
                      <td className="px-3 py-2.5 font-sans font-medium text-slate-800">
                        {tp.label}
                      </td>
                      <td className="px-2 py-2.5 text-right text-slate-500">
                        {tp.praktek <= 0 ? 'Kosong' : tp.praktek}
                      </td>
                      <td className="px-2 py-2.5 text-right text-slate-500">
                        {tp.formatif <= 0 ? 'Kosong' : tp.formatif}
                      </td>
                      <td className="px-2 py-2.5 text-right text-slate-800 font-medium">
                        {tp.praktekHadir}
                      </td>
                      <td className="px-2 py-2.5 text-right text-slate-800 font-medium">
                        {tp.formatifHadir}
                      </td>
                      <td className="px-2 py-2.5 text-right font-semibold text-teal-800">
                        {tp.score}
                      </td>
                      <td className="px-2 py-2.5 text-right text-slate-700 font-medium">
                        {tp.ketScore}
                      </td>
                      <td className="px-3 py-2.5 text-right font-sans">
                        <span
                          className={`font-semibold ${
                            tp.status === 'T'
                              ? 'text-emerald-700'
                              : tp.status === 'R'
                              ? 'text-rose-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {tp.status === 'T'
                            ? 'T (Tertinggi)'
                            : tp.status === 'R'
                            ? 'R (Terendah)'
                            : '-'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-600">
              Ringkasan Ketercapaian:{' '}
              <span className="font-semibold text-slate-900">
                {student.ketercapaianTp.summaryText}
              </span>
            </p>
          </section>

          {/* Transparansi Perhitungan Formula */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Rincian Transparansi Formula Pembobotan
            </h3>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="text-left font-medium px-4 py-2.5">Komponen</th>
                    <th className="text-left font-medium px-4 py-2.5">Rumus</th>
                    <th className="text-right font-medium px-4 py-2.5">Hasil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono-num">
                  <tr>
                    <td className="px-4 py-2.5 font-sans text-slate-700">
                      Skor Kehadiran
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      ((H×{config.bobotHadir}+S×{config.bobotSakit}+I×{config.bobotIzin}+A×{config.bobotAlpa})/{config.hariEfektif})×{config.maxNilaiKehadiran}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                      {student.nilaiKehadiran}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-sans text-slate-700">
                      Kontribusi Rata-rata TP
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {pctTP}% × {student.rataRataTp}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                      {student.kontribusiTP}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-sans text-slate-700">
                      Kontribusi Nilai SAS
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {pctSAS}% × {student.nilaiSas}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                      {student.kontribusiSAS}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-sans text-slate-700">
                      Nilai Rapot Sebelum Batas Min–Maks
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 font-sans">
                      Pembulatan bilangan bulat
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                      {student.nilaiRapotSebelumClamp}
                    </td>
                  </tr>
                  <tr className="bg-teal-50/60">
                    <td className="px-4 py-3 font-sans font-semibold text-slate-900">
                      Nilai Rapot Akhir
                    </td>
                    <td className="px-4 py-3 text-slate-600 font-sans">
                      Batas Rapot {config.minNilaiRapot}–{config.maxNilaiRapot} (bulat tanpa desimal)
                    </td>
                    <td className="px-4 py-3 text-right text-base font-bold text-teal-800">
                      {student.nilaiRapot}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Footer Action */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 sticky bottom-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => exportSingleStudentPdf(student, config)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Unduh Ringkasan PDF Siswa
          </button>
        </div>
      </div>
    </div>
  );
}
