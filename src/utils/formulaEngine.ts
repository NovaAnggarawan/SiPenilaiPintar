import type {
  ComputedStudentReport,
  FormulaConfig,
  StudentRecord,
  TpAchievementResult,
  TpStatus,
} from '../types/grading';

export const DEFAULT_FORMULA_CONFIG: FormulaConfig = {
  hariEfektif: 120,
  bobotTP: 60,
  bobotSAS: 40,
  nilaiMinimalKosongNol: 40,
  minNilaiHadirPenuh: 86,
  minNilaiIzinSakit: 75,
  maxNilaiIzinSakit: 85,
  maxNilaiDenganAlpa: 74,
  penaltiAlpaPerHari: 1,
  schoolMeta: {
    namaSekolah: 'SMA Negeri 1 Nusantara',
    mataPelajaran: 'Matematika Wajib',
    semester: 'Ganjil',
    tahunAjaran: '2025/2026',
    guruPengampu: 'Drs. Hendra Wijaya, M.Pd.',
    kepalaSekolah: 'Hj. Siti Aminah, S.Pd., M.M.',
  },
};

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/**
 * Jika nilai kosong (null/undefined/NaN) atau <= 0, otomatis isi dengan nilaiMinimalKosongNol (default 40).
 */
export function resolveMin40(val: number | null | undefined, minVal = 40): number {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) {
    return minVal;
  }
  return clamp(Math.round(val), minVal, 100);
}

/**
 * Rata-rata per TP setelah nilai Praktek & Formatif dikalikan rasio kehadiran, dibulatkan ke bilangan bulat.
 */
export function calcTpAvgWithAttendance(
  praktek: number | null | undefined,
  formatif: number | null | undefined,
  rasioKehadiran: number,
  minVal = 40
): {
  praktekResolved: number;
  formatifResolved: number;
  praktekHadir: number;
  formatifHadir: number;
  rataTp: number;
} {
  const praktekResolved = resolveMin40(praktek, minVal);
  const formatifResolved = resolveMin40(formatif, minVal);

  const praktekHadir = Math.round(praktekResolved * rasioKehadiran);
  const formatifHadir = Math.round(formatifResolved * rasioKehadiran);
  const rataTp = Math.round((praktekHadir + formatifHadir) / 2);

  return {
    praktekResolved,
    formatifResolved,
    praktekHadir,
    formatifHadir,
    rataTp,
  };
}

export function computeTpAchievement(
  tp1: number,
  tp2: number,
  tp3: number,
  tp4: number
): TpAchievementResult {
  const scores = [tp1, tp2, tp3, tp4];
  const labels = ['TP 1', 'TP 2', 'TP 3', 'TP 4'];
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);

  const statuses: TpStatus[] = scores.map((score) => {
    if (minScore === maxScore) return 'T';
    if (score === minScore) return 'R';
    if (score === maxScore) return 'T';
    return '-';
  });

  const lowestLabels = labels.filter((_, idx) => scores[idx] === minScore);
  const highestLabels = labels.filter((_, idx) => scores[idx] === maxScore);

  const summaryText =
    minScore === maxScore
      ? `T: Semua TP (${maxScore})`
      : `T: ${highestLabels.join(', ')} (${maxScore}) · R: ${lowestLabels.join(', ')} (${minScore})`;

  const compactCode = statuses.join(' · ');

  return {
    minScore,
    maxScore,
    statuses: statuses as [TpStatus, TpStatus, TpStatus, TpStatus],
    lowestLabels,
    highestLabels,
    summaryText,
    compactCode,
  };
}

export function computeStudentReport(
  student: StudentRecord,
  config: FormulaConfig,
  index: number
): ComputedStudentReport {
  const hariEfektif = Math.max(1, config.hariEfektif);
  const totalKehadiranClamped = clamp(student.totalKehadiran, 0, hariEfektif);
  const rasioKehadiran = totalKehadiranClamped / hariEfektif;
  const persentaseKehadiran = Math.round(rasioKehadiran * 100);

  const minVal = config.nilaiMinimalKosongNol ?? 40;
  const sasResolved = resolveMin40(student.nilaiSas, minVal);

  // Perkalian Praktek & Formatif dengan rasio kehadiran
  const t1 = calcTpAvgWithAttendance(student.tp1Praktek, student.tp1Formatif, rasioKehadiran, minVal);
  const t2 = calcTpAvgWithAttendance(student.tp2Praktek, student.tp2Formatif, rasioKehadiran, minVal);
  const t3 = calcTpAvgWithAttendance(student.tp3Praktek, student.tp3Formatif, rasioKehadiran, minVal);
  const t4 = calcTpAvgWithAttendance(student.tp4Praktek, student.tp4Formatif, rasioKehadiran, minVal);

  const tp1 = t1.rataTp;
  const tp2 = t2.rataTp;
  const tp3 = t3.rataTp;
  const tp4 = t4.rataTp;

  const rataRataTp = Math.round((tp1 + tp2 + tp3 + tp4) / 4);

  // Nilai akademik murni (sebelum dikalikan faktor kehadiran) sebagai pembanding
  const rawTpAvg = Math.round(
    (t1.praktekResolved +
      t1.formatifResolved +
      t2.praktekResolved +
      t2.formatifResolved +
      t3.praktekResolved +
      t3.formatifResolved +
      t4.praktekResolved +
      t4.formatifResolved) /
      8
  );
  const totalAcademicWeight = Math.max(1, config.bobotTP + config.bobotSAS);
  const wTP = config.bobotTP / totalAcademicWeight;
  const wSAS = config.bobotSAS / totalAcademicWeight;

  const nilaiAkademikMurni = Math.round(rawTpAvg * wTP + sasResolved * wSAS);

  const kontribusiTP = Math.round(rataRataTp * wTP);
  const kontribusiSAS = Math.round(sasResolved * wSAS);
  const nilaiGabunganSebelumTier = clamp(
    Math.round(rataRataTp * wTP + sasResolved * wSAS),
    0,
    100
  );

  // Penjaminan Hierarki Kehadiran:
  // 1) Hadir Penuh (100% hadir, 0 Alpa, 0 Izin/Sakit) => selalu >= minNilaiHadirPenuh (86..100)
  // 2) Pernah Tidak Hadir tanpa Alpa (<100% hadir, 0 Alpa) => [minNilaiIzinSakit..maxNilaiIzinSakit] (75..85)
  // 3) Ada Alpa (>=1) => [40..maxNilaiDenganAlpa] (40..74), dikurangi penalti per hari alpa
  const isFullAttendance =
    totalKehadiranClamped >= hariEfektif &&
    student.alpa === 0 &&
    student.sakit === 0 &&
    student.izin === 0;

  let tierLabel: ComputedStudentReport['tierLabel'] = 'Pernah Absen (Sakit/Izin)';
  let kategoriKehadiran: ComputedStudentReport['kategoriKehadiran'] = 'Baik';
  let nilaiRapot: number;

  // Normalisasi posisi nilai gabungan dari skala [minVal..100] ke [0..1]
  const scaleSpan = Math.max(1, 100 - minVal);
  const normalizedPos = clamp((nilaiGabunganSebelumTier - minVal) / scaleSpan, 0, 1);

  if (isFullAttendance) {
    tierLabel = 'Hadir Penuh (100%)';
    kategoriKehadiran = 'Sangat Rajin';
    const minFull = config.minNilaiHadirPenuh ?? 86;
    nilaiRapot = Math.round(minFull + normalizedPos * (100 - minFull));
  } else if (student.alpa === 0) {
    tierLabel = 'Pernah Absen (Sakit/Izin)';
    kategoriKehadiran = 'Baik';
    const minTier2 = config.minNilaiIzinSakit ?? 75;
    const maxTier2 = Math.min((config.minNilaiHadirPenuh ?? 86) - 1, config.maxNilaiIzinSakit ?? 85);
    // Kombinasikan nilai terkonversi dengan rasio kehadiran agar yang lebih jarang absen juga lebih tinggi
    const attendanceWeightedPos = clamp(normalizedPos * 0.75 + rasioKehadiran * 0.25, 0, 1);
    nilaiRapot = Math.round(minTier2 + attendanceWeightedPos * Math.max(0, maxTier2 - minTier2));
  } else {
    tierLabel = 'Ada Alpa';
    kategoriKehadiran = 'Perlu Perhatian';
    const maxTier3 = Math.min((config.minNilaiIzinSakit ?? 75) - 1, config.maxNilaiDenganAlpa ?? 74);
    const minTier3 = minVal;
    const baseTier3 = minTier3 + normalizedPos * Math.max(0, maxTier3 - minTier3);
    const penalty = student.alpa * (config.penaltiAlpaPerHari ?? 1);
    nilaiRapot = Math.round(clamp(baseTier3 - penalty, minTier3, maxTier3));
  }

  const selisihKonversi = nilaiRapot - nilaiAkademikMurni;
  const ketercapaianTp = computeTpAchievement(tp1, tp2, tp3, tp4);

  return {
    ...student,
    tp1Praktek: t1.praktekResolved,
    tp1Formatif: t1.formatifResolved,
    tp2Praktek: t2.praktekResolved,
    tp2Formatif: t2.formatifResolved,
    tp3Praktek: t3.praktekResolved,
    tp3Formatif: t3.formatifResolved,
    tp4Praktek: t4.praktekResolved,
    tp4Formatif: t4.formatifResolved,
    nilaiSas: sasResolved,
    no: index + 1,
    rasioKehadiran,
    persentaseKehadiran,
    tp1PraktekHadir: t1.praktekHadir,
    tp1FormatifHadir: t1.formatifHadir,
    tp2PraktekHadir: t2.praktekHadir,
    tp2FormatifHadir: t2.formatifHadir,
    tp3PraktekHadir: t3.praktekHadir,
    tp3FormatifHadir: t3.formatifHadir,
    tp4PraktekHadir: t4.praktekHadir,
    tp4FormatifHadir: t4.formatifHadir,
    tp1,
    tp2,
    tp3,
    tp4,
    rataRataTp,
    nilaiAkademikMurni,
    kontribusiTP,
    kontribusiSAS,
    nilaiGabunganSebelumTier,
    nilaiRapot,
    selisihKonversi,
    tierLabel,
    kategoriKehadiran,
    ketercapaianTp,
  };
}
