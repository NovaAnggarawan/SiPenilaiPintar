import { Download, X } from 'lucide-react';
import type {
  ComputedStudentReport,
  FormulaConfig,
  GradingVersion,
} from '../types/grading';
import { resolveEffectiveFormulaForClass } from '../utils/formulaEngine';
import { exportSingleStudentPdf } from '../utils/reportExporters';

interface StudentSummaryDrawerProps {
  student: ComputedStudentReport | null;
  config: FormulaConfig;
  gradingVersion: GradingVersion;
  onClose: () => void;
}

export function StudentSummaryDrawer({
  student,
  config,
  gradingVersion,
  onClose,
}: StudentSummaryDrawerProps) {
  if (!student) return null;
  const isWeighted = gradingVersion === 'weighted';
  const isRaw = gradingVersion === 'raw';
  const isAutoRank = gradingVersion === 'attendance_rank';
  const isRawWeighted = gradingVersion === 'raw_weighted';
  const isTp80Absen20 = gradingVersion === 'tp80_absen20';
  const isV6 = gradingVersion === 'v6_tp50_sas30_absen20';
  const activeKet = isWeighted
    ? student.ketercapaianTp
    : isAutoRank
    ? student.ketercapaianTpAuto
    : isRawWeighted
    ? student.ketercapaianTpRawWeighted
    : isTp80Absen20
    ? student.ketercapaianTpV5
    : isV6
    ? student.ketercapaianTpV6
    : student.ketercapaianTpAsli;
  const { config: classConfig, hasOverride } = resolveEffectiveFormulaForClass(
    config,
    student.kelas
  );

  const tpList = [
    {
      label: 'TP 1',
      praktek: student.tp1Praktek,
      formatif: student.tp1Formatif,
      praktekAkhir: isAutoRank
        ? student.tp1PraktekAuto
        : isRawWeighted
        ? student.tp1PraktekRawWeighted
        : isTp80Absen20
        ? student.tp1PraktekV5
        : isV6
        ? student.tp1PraktekV6
        : student.tp1PraktekHadir,
      formatifAkhir: isAutoRank
        ? student.tp1FormatifAuto
        : isRawWeighted
        ? student.tp1FormatifRawWeighted
        : isTp80Absen20
        ? student.tp1FormatifV5
        : isV6
        ? student.tp1FormatifV6
        : student.tp1FormatifHadir,
      score: isWeighted
        ? student.tp1
        : isAutoRank
        ? student.tp1Auto
        : isRawWeighted
        ? student.tp1RawWeighted
        : isTp80Absen20
        ? student.tp1V5
        : isV6
        ? student.tp1V6
        : student.tp1Pure,
      ketScore: activeKet.scores[0],
      status: activeKet.statuses[0],
    },
    {
      label: 'TP 2',
      praktek: student.tp2Praktek,
      formatif: student.tp2Formatif,
      praktekAkhir: isAutoRank
        ? student.tp2PraktekAuto
        : isRawWeighted
        ? student.tp2PraktekRawWeighted
        : isTp80Absen20
        ? student.tp2PraktekV5
        : isV6
        ? student.tp2PraktekV6
        : student.tp2PraktekHadir,
      formatifAkhir: isAutoRank
        ? student.tp2FormatifAuto
        : isRawWeighted
        ? student.tp2FormatifRawWeighted
        : isTp80Absen20
        ? student.tp2FormatifV5
        : isV6
        ? student.tp2FormatifV6
        : student.tp2FormatifHadir,
      score: isWeighted
        ? student.tp2
        : isAutoRank
        ? student.tp2Auto
        : isRawWeighted
        ? student.tp2RawWeighted
        : isTp80Absen20
        ? student.tp2V5
        : isV6
        ? student.tp2V6
        : student.tp2Pure,
      ketScore: activeKet.scores[1],
      status: activeKet.statuses[1],
    },
    {
      label: 'TP 3',
      praktek: student.tp3Praktek,
      formatif: student.tp3Formatif,
      praktekAkhir: isAutoRank
        ? student.tp3PraktekAuto
        : isRawWeighted
        ? student.tp3PraktekRawWeighted
        : isTp80Absen20
        ? student.tp3PraktekV5
        : isV6
        ? student.tp3PraktekV6
        : student.tp3PraktekHadir,
      formatifAkhir: isAutoRank
        ? student.tp3FormatifAuto
        : isRawWeighted
        ? student.tp3FormatifRawWeighted
        : isTp80Absen20
        ? student.tp3FormatifV5
        : isV6
        ? student.tp3FormatifV6
        : student.tp3FormatifHadir,
      score: isWeighted
        ? student.tp3
        : isAutoRank
        ? student.tp3Auto
        : isRawWeighted
        ? student.tp3RawWeighted
        : isTp80Absen20
        ? student.tp3V5
        : isV6
        ? student.tp3V6
        : student.tp3Pure,
      ketScore: activeKet.scores[2],
      status: activeKet.statuses[2],
    },
    {
      label: 'TP 4',
      praktek: student.tp4Praktek,
      formatif: student.tp4Formatif,
      praktekAkhir: isAutoRank
        ? student.tp4PraktekAuto
        : isRawWeighted
        ? student.tp4PraktekRawWeighted
        : isTp80Absen20
        ? student.tp4PraktekV5
        : isV6
        ? student.tp4PraktekV6
        : student.tp4PraktekHadir,
      formatifAkhir: isAutoRank
        ? student.tp4FormatifAuto
        : isRawWeighted
        ? student.tp4FormatifRawWeighted
        : isTp80Absen20
        ? student.tp4FormatifV5
        : isV6
        ? student.tp4FormatifV6
        : student.tp4FormatifHadir,
      score: isWeighted
        ? student.tp4
        : isAutoRank
        ? student.tp4Auto
        : isRawWeighted
        ? student.tp4RawWeighted
        : isTp80Absen20
        ? student.tp4V5
        : isV6
        ? student.tp4V6
        : student.tp4Pure,
      ketScore: activeKet.scores[3],
      status: activeKet.statuses[3],
    },
  ];

  const totalWeight = Math.max(1, config.bobotTP + config.bobotSAS);
  const pctTP = isTp80Absen20 ? 60 : isV6 ? 50 : Math.round((config.bobotTP / totalWeight) * 100);
  const pctSAS = isTp80Absen20 ? 40 : isV6 ? 30 : Math.round((config.bobotSAS / totalWeight) * 100);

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
                <p className="text-xs text-slate-500">Nilai Rapot Asli Upload</p>
                <p className="text-2xl font-semibold font-mono-num text-slate-700 mt-1">
                  {student.nilaiRapotAsli}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Tanpa faktor hadir</p>
              </div>
              <div className="p-4 bg-white">
                <p className="text-xs font-medium text-teal-700">
                  {isWeighted
                    ? 'Nilai Rapot (Pembobotan)'
                    : isAutoRank
                    ? 'Nilai Rapot (Otomatis Kehadiran)'
                    : isRawWeighted
                    ? 'Nilai Rapot (Asli × Bobot Hadir)'
                    : isTp80Absen20
                    ? 'Nilai Rapot (80% TP + 20% Absen)'
                    : isV6
                    ? 'Nilai Rapot (50% TP + 30% SAS + 20% Hadir)'
                    : 'Nilai Rapot Aktif (Asli)'}
                </p>
                <p className="text-2xl font-bold font-mono-num text-slate-900 mt-1">
                  {isWeighted
                    ? student.nilaiRapot
                    : isAutoRank
                    ? student.nilaiRapotAuto
                    : isRawWeighted
                    ? student.nilaiRapotRawWeighted
                    : isTp80Absen20
                    ? student.nilaiRapotV5
                    : isV6
                    ? student.nilaiRapotV6
                    : student.nilaiRapotAsli}
                </p>
                <p
                  className={`text-xs font-mono-num mt-0.5 font-medium ${
                    isRaw
                      ? 'text-slate-500'
                      : (isAutoRank
                          ? student.selisihAuto
                          : isRawWeighted
                          ? student.selisihRawWeighted
                          : isTp80Absen20
                          ? student.selisihV5
                          : isV6
                          ? student.selisihV6
                          : student.selisihKonversi) >= 0
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }`}
                >
                  {isRaw
                    ? 'Versi 2: Tanpa pembobotan'
                    : (isAutoRank
                        ? student.selisihAuto
                        : isRawWeighted
                        ? student.selisihRawWeighted
                        : isTp80Absen20
                        ? student.selisihV5
                        : isV6
                        ? student.selisihV6
                        : student.selisihKonversi) >= 0
                    ? `+${
                        isAutoRank
                          ? student.selisihAuto
                          : isRawWeighted
                          ? student.selisihRawWeighted
                          : isTp80Absen20
                          ? student.selisihV5
                          : isV6
                          ? student.selisihV6
                          : student.selisihKonversi
                      } poin penyesuaian`
                    : `${
                        isAutoRank
                          ? student.selisihAuto
                          : isRawWeighted
                          ? student.selisihRawWeighted
                          : isTp80Absen20
                          ? student.selisihV5
                          : isV6
                          ? student.selisihV6
                          : student.selisihKonversi
                      } poin penyesuaian`}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">Total Kehadiran</p>
                <p className="text-2xl font-semibold font-mono-num text-slate-900 mt-1">
                  {student.persentaseKehadiran}%
                </p>
                <p className="text-xs font-mono-num text-slate-500 mt-0.5">
                  {student.totalKehadiran}/{classConfig.hariEfektif} hari
                  {hasOverride ? ` (Khusus ${student.kelas})` : ''}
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
                Skor Kehadiran: {student.nilaiKehadiran}/{classConfig.maxNilaiKehadiran}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-3 border border-slate-200 rounded-lg p-4">
              <div>
                <p className="text-xs text-slate-500">Hadir (×{classConfig.bobotHadir})</p>
                <p className="text-lg font-semibold font-mono-num text-emerald-700 mt-0.5">
                  {student.totalKehadiran}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Sakit (×{classConfig.bobotSakit})</p>
                <p className="text-lg font-semibold font-mono-num text-slate-700 mt-0.5">
                  {student.sakit}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Izin (×{classConfig.bobotIzin})</p>
                <p className="text-lg font-semibold font-mono-num text-slate-700 mt-0.5">
                  {student.izin}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Alpa (×{classConfig.bobotAlpa})</p>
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
                {isWeighted
                  ? 'Rincian TP 1–4 (Pembobotan Kehadiran)'
                  : isAutoRank
                  ? 'Rincian TP 1–4 (Otomatis Kehadiran 100% Tertinggi)'
                  : isRawWeighted
                  ? `Rincian TP 1–4 (Asli × Bobot Kehadiran ${student.persentaseBobotKehadiran}%)`
                  : isTp80Absen20
                  ? 'Rincian TP 1–4 (80% Asli TP + 20% Nilai Absen)'
                  : isV6
                  ? 'Rincian TP 1–4 (50% TP + 30% SAS + 20% Hadir)'
                  : 'Rincian TP 1–4 (Nilai Asli Upload)'}
              </h3>
              <span className="text-xs font-mono-num text-slate-600">
                {isWeighted
                  ? `Rata2 TP: ${student.rataRataTp} · SAS: ${student.nilaiSas}`
                  : isAutoRank
                  ? `Rata2 TP: ${student.rataRataTpAuto} · SAS: ${student.nilaiSasAuto}`
                  : isRawWeighted
                  ? `Rata2 TP: ${student.rataRataTpRawWeighted} · SAS: ${student.nilaiSasRawWeighted}`
                  : isTp80Absen20
                  ? `Rata2 TP: ${student.rataRataTpV5} · SAS: ${student.nilaiSasV5}`
                  : isV6
                  ? `Rata2 TP: ${student.rataRataTpV6} · SAS: ${student.nilaiSasV6} · Hadir: ${student.nilaiKehadiranV6}`
                  : `Rata2 TP: ${student.rataRataTpPure} · SAS: ${student.nilaiSasAsli}`}
              </span>
            </div>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="text-left font-medium px-3 py-2.5">TP</th>
                    <th className="text-right font-medium px-2 py-2.5">Prk Asli</th>
                    <th className="text-right font-medium px-2 py-2.5">Frm Asli</th>
                    {!isRaw && (
                      <>
                        <th className="text-right font-medium px-2 py-2.5">Prk Akhir</th>
                        <th className="text-right font-medium px-2 py-2.5">Frm Akhir</th>
                      </>
                    )}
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
                      <td className="px-2 py-2.5 text-right text-slate-600">
                        {tp.praktek}
                      </td>
                      <td className="px-2 py-2.5 text-right text-slate-600">
                        {tp.formatif}
                      </td>
                      {!isRaw && (
                        <>
                          <td className="px-2 py-2.5 text-right text-slate-800 font-medium">
                            {tp.praktekAkhir}
                          </td>
                          <td className="px-2 py-2.5 text-right text-slate-800 font-medium">
                            {tp.formatifAkhir}
                          </td>
                        </>
                      )}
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
                            : ''}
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
                {activeKet.summaryText}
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
                  {(isWeighted || isTp80Absen20 || isV6) && (
                    <tr>
                      <td className="px-4 py-2.5 font-sans text-slate-700">
                        {isTp80Absen20
                          ? 'Nilai Absen (20% per TP)'
                          : isV6
                          ? 'Nilai Kehadiran (20% Rapot)'
                          : 'Skor Kehadiran'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">
                        ((H×{classConfig.bobotHadir}+S×{classConfig.bobotSakit}+I×{classConfig.bobotIzin}+A×{classConfig.bobotAlpa})/{classConfig.hariEfektif})×{classConfig.maxNilaiKehadiran}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                        {isV6 ? student.nilaiKehadiranV6 : student.nilaiKehadiran}
                      </td>
                    </tr>
                  )}
                  {isTp80Absen20 && (
                    <tr>
                      <td className="px-4 py-2.5 font-sans text-slate-700">
                        Pembobotan TP (Versi 5)
                      </td>
                      <td className="px-4 py-2.5 text-slate-500 font-sans">
                        (Praktek/Formatif Asli × 80%) + (Nilai Absen × 20%), 0/kosong → {classConfig.nilaiMinimalKosongNol}–{classConfig.nilaiMaksimalKosong}, &lt;{classConfig.batasNilaiBawah} → {classConfig.minNilaiNaikRendah}–{classConfig.maxNilaiDiBawahBatas}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-sky-700">
                        {student.rataRataTpV5}
                      </td>
                    </tr>
                  )}
                  {isAutoRank && (
                    <tr>
                      <td className="px-4 py-2.5 font-sans text-slate-700">
                        Prioritas Kehadiran (Versi 3)
                      </td>
                      <td className="px-4 py-2.5 text-slate-500 font-sans">
                        {student.persentaseKehadiran >= 100
                          ? 'Kehadiran 100%: peringkat tertinggi di atas siswa ≤99%'
                          : `Kehadiran ${student.persentaseKehadiran}%: disesuaikan di bawah siswa 100%`}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-indigo-700">
                        {student.persentaseKehadiran}%
                      </td>
                    </tr>
                  )}
                  {isRawWeighted && (
                    <tr>
                      <td className="px-4 py-2.5 font-sans text-slate-700">
                        Bobot Kehadiran TP (Versi 4)
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">
                        ((H×{classConfig.bobotHadir}+S×{classConfig.bobotSakit}+I×{classConfig.bobotIzin}+A×{classConfig.bobotAlpa})/{classConfig.hariEfektif}) × Prk/Frm Asli
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-amber-700">
                        {student.persentaseBobotKehadiran}%
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="px-4 py-2.5 font-sans text-slate-700">
                      Kontribusi Rata-rata TP
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {pctTP}% ×{' '}
                      {isWeighted
                        ? student.rataRataTp
                        : isAutoRank
                        ? student.rataRataTpAuto
                        : isRawWeighted
                        ? student.rataRataTpRawWeighted
                        : isTp80Absen20
                        ? student.rataRataTpV5
                        : isV6
                        ? student.rataRataTpV6
                        : student.rataRataTpPure}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                      {isWeighted
                        ? student.kontribusiTP
                        : isAutoRank
                        ? student.kontribusiTpAuto
                        : isRawWeighted
                        ? student.kontribusiTpRawWeighted
                        : isTp80Absen20
                        ? student.kontribusiTpV5
                        : isV6
                        ? student.kontribusiTpV6
                        : student.kontribusiTpAsli}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-sans text-slate-700">
                      Kontribusi Nilai SAS
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {pctSAS}% ×{' '}
                      {isWeighted
                        ? student.nilaiSas
                        : isAutoRank
                        ? student.nilaiSasAuto
                        : isRawWeighted
                        ? student.nilaiSasRawWeighted
                        : isTp80Absen20
                        ? student.nilaiSasV5
                        : isV6
                        ? student.nilaiSasV6
                        : student.nilaiSasAsli}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                      {isWeighted
                        ? student.kontribusiSAS
                        : isAutoRank
                        ? student.kontribusiSasAuto
                        : isRawWeighted
                        ? student.kontribusiSasRawWeighted
                        : isTp80Absen20
                        ? student.kontribusiSasV5
                        : isV6
                        ? student.kontribusiSasV6
                        : student.kontribusiSasAsli}
                    </td>
                  </tr>
                  {isV6 && (
                    <tr>
                      <td className="px-4 py-2.5 font-sans text-slate-700">
                        Kontribusi Nilai Kehadiran
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">
                        20% × {student.nilaiKehadiranV6}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-violet-800">
                        {student.kontribusiKehadiranV6}
                      </td>
                    </tr>
                  )}
                  {(() => {
                    const activeDrop = isWeighted
                      ? student.formatifCapDropV1
                      : isAutoRank
                      ? student.formatifCapDropV3
                      : isRawWeighted
                      ? student.formatifCapDropV4
                      : isTp80Absen20
                      ? student.formatifCapDropV5
                      : isV6
                      ? student.capDropV6
                      : 0;
                    if (activeDrop <= 0) return null;
                    return (
                      <tr>
                        <td className="px-4 py-2.5 font-sans text-amber-800">
                          {isV6
                            ? `Penyesuaian Batas Maks V6 (Maks ${config.maxNilaiRapot})`
                            : config.modePembatasanRapotMaks === 'cap_rapot_only'
                            ? `Penyesuaian Formatif (Maks ${config.maxNilaiRapot})`
                            : config.modePembatasanRapotMaks === 'even_all_tp'
                            ? `Penyesuaian Semua TP 1 Kelas (Maks ${config.maxNilaiRapot})`
                            : `Penyesuaian Formatif 1 Kelas (Maks ${config.maxNilaiRapot})`}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500 font-sans">
                          {isV6
                            ? 'Komponen tertinggi di antara Rata2 TP, SAS, dan Kehadiran diturunkan'
                            : config.modePembatasanRapotMaks === 'even_formatif'
                            ? 'Dikurangi merata di semua Formatif TP'
                            : config.modePembatasanRapotMaks === 'even_all_tp'
                            ? 'Praktek & Formatif dikurangi merata di semua TP'
                            : config.modePembatasanRapotMaks === 'cap_rapot_only'
                            ? 'Formatif tertinggi dikurangi agar rumus cocok'
                            : 'Dikurangi dari Formatif tertinggi'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-medium text-amber-800">
                          -{activeDrop} poin
                        </td>
                      </tr>
                    );
                  })()}
                  <tr>
                    <td className="px-4 py-2.5 font-sans text-slate-700">
                      Nilai Rapot Sebelum Batas Min–Maks
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 font-sans">
                      Pembulatan bilangan bulat
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                      {isWeighted
                        ? student.nilaiRapotSebelumClamp
                        : isAutoRank
                        ? student.nilaiRapotAutoSebelumClamp
                        : isRawWeighted
                        ? student.nilaiRapotRawWeightedSebelumClamp
                        : isTp80Absen20
                        ? student.nilaiRapotV5SebelumClamp
                        : isV6
                        ? student.nilaiRapotV6SebelumClamp
                        : student.nilaiRapotAsliSebelumClamp}
                    </td>
                  </tr>
                  <tr className="bg-teal-50/60">
                    <td className="px-4 py-3 font-sans font-semibold text-slate-900">
                      {isWeighted
                        ? 'Nilai Rapot Akhir (Pembobotan)'
                        : isAutoRank
                        ? 'Nilai Rapot Akhir (Otomatis Kehadiran)'
                        : isRawWeighted
                        ? 'Nilai Rapot Akhir (Asli × Bobot Hadir)'
                        : isTp80Absen20
                        ? 'Nilai Rapot Akhir (80% TP + 20% Absen)'
                        : isV6
                        ? 'Nilai Rapot Akhir (50% TP + 30% SAS + 20% Hadir)'
                        : 'Nilai Rapot Akhir (Asli Upload)'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 font-sans">
                      {isTp80Absen20
                        ? `Rata2 TP × 60% + SAS × 40% (Min ${config.minNilaiRapot}–Maks ${config.maxNilaiRapot}, bulat)`
                        : isV6
                        ? `Rata2 TP × 50% + SAS × 30% + Hadir × 20% (Min ${config.minNilaiRapot}–Maks ${config.maxNilaiRapot}, bulat)`
                        : `Batas Rapot ${config.minNilaiRapot}–${config.maxNilaiRapot} (bulat tanpa desimal)`}
                    </td>
                    <td className="px-4 py-3 text-right text-base font-bold text-teal-800">
                      {isWeighted
                        ? student.nilaiRapot
                        : isAutoRank
                        ? student.nilaiRapotAuto
                        : isRawWeighted
                        ? student.nilaiRapotRawWeighted
                        : isTp80Absen20
                        ? student.nilaiRapotV5
                        : isV6
                        ? student.nilaiRapotV6
                        : student.nilaiRapotAsli}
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
            onClick={() => exportSingleStudentPdf(student, config, gradingVersion)}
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
