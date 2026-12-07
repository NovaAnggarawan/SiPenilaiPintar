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
  minNilaiRapot: 40,
  maxNilaiRapot: 100,
  maxNilaiKehadiran: 90,
  bobotKehadiranKomponen: 30,
  bobotNilaiAsliKomponen: 70,
  bobotHadir: 1,
  bobotSakit: 0.8,
  bobotIzin: 0.7,
  bobotAlpa: 0.5,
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

export function normalizeFormulaConfig(
  incoming: Partial<FormulaConfig>,
  base: FormulaConfig = DEFAULT_FORMULA_CONFIG
): FormulaConfig {
  const maxRapotRaw = Number(incoming.maxNilaiRapot ?? base.maxNilaiRapot ?? 100);
  const maxNilaiRapot = clamp(
    Number.isFinite(maxRapotRaw) ? Math.round(maxRapotRaw) : 100,
    1,
    100
  );

  const minRapotRaw = Number(incoming.minNilaiRapot ?? base.minNilaiRapot ?? 40);
  const minNilaiRapot = clamp(
    Number.isFinite(minRapotRaw) ? Math.round(minRapotRaw) : 40,
    0,
    maxNilaiRapot
  );

  const minKosongRaw = Number(
    incoming.nilaiMinimalKosongNol ?? base.nilaiMinimalKosongNol ?? 40
  );
  const nilaiMinimalKosongNol = clamp(
    Number.isFinite(minKosongRaw) ? Math.round(minKosongRaw) : 40,
    1,
    75
  );

  const hariRaw = Number(incoming.hariEfektif ?? base.hariEfektif ?? 120);
  const bobotTpRaw = Number(incoming.bobotTP ?? base.bobotTP ?? 60);
  const bobotSasRaw = Number(incoming.bobotSAS ?? base.bobotSAS ?? 40);
  const maxKehadiranRaw = Number(
    incoming.maxNilaiKehadiran ?? base.maxNilaiKehadiran ?? 90
  );
  const bobotKehadiranRaw = Number(
    incoming.bobotKehadiranKomponen ?? base.bobotKehadiranKomponen ?? 30
  );
  const bobotAsliRaw = Number(
    incoming.bobotNilaiAsliKomponen ?? base.bobotNilaiAsliKomponen ?? 70
  );

  const parseWeight = (val: unknown, fallback: number): number => {
    const n = Number(val);
    return Number.isFinite(n) ? clamp(Math.round(n * 100) / 100, 0, 2) : fallback;
  };

  return {
    hariEfektif: Math.max(1, Number.isFinite(hariRaw) ? Math.round(hariRaw) : 120),
    bobotTP: clamp(Number.isFinite(bobotTpRaw) ? Math.round(bobotTpRaw) : 60, 0, 100),
    bobotSAS: clamp(Number.isFinite(bobotSasRaw) ? Math.round(bobotSasRaw) : 40, 0, 100),
    nilaiMinimalKosongNol,
    minNilaiRapot,
    maxNilaiRapot,
    maxNilaiKehadiran: clamp(
      Number.isFinite(maxKehadiranRaw) ? Math.round(maxKehadiranRaw) : 90,
      1,
      100
    ),
    bobotKehadiranKomponen: clamp(
      Number.isFinite(bobotKehadiranRaw) ? Math.round(bobotKehadiranRaw) : 30,
      0,
      100
    ),
    bobotNilaiAsliKomponen: clamp(
      Number.isFinite(bobotAsliRaw) ? Math.round(bobotAsliRaw) : 70,
      0,
      100
    ),
    bobotHadir: parseWeight(incoming.bobotHadir, base.bobotHadir ?? 1),
    bobotSakit: parseWeight(incoming.bobotSakit, base.bobotSakit ?? 0.8),
    bobotIzin: parseWeight(incoming.bobotIzin, base.bobotIzin ?? 0.7),
    bobotAlpa: parseWeight(incoming.bobotAlpa, base.bobotAlpa ?? 0.5),
    schoolMeta: {
      ...base.schoolMeta,
      ...(incoming.schoolMeta || {}),
    },
  };
}

/**
 * Jika nilai kosong (null/undefined/NaN) atau <= 0, otomatis isi dengan nilaiMinimalKosongNol (default 40).
 */
export function resolveMin40(val: number | null | undefined, minVal = 40): number {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) {
    return minVal;
  }
  return clamp(Math.round(val), 1, 100);
}

/**
 * Hitung Nilai Kehadiran:
 * (((H * 1) + (S * 0.8) + (I * 0.7) + (A * 0.5)) / TotalPertemuan) * MaxNilaiKehadiran (default 90)
 */
export function calcAttendanceScoreRaw(
  totalKehadiran: number,
  sakit: number,
  izin: number,
  alpa: number,
  config: FormulaConfig
): number {
  const totalPertemuan = Math.max(1, config.hariEfektif);
  const h = Math.max(0, totalKehadiran);
  const s = Math.max(0, sakit);
  const i = Math.max(0, izin);
  const a = Math.max(0, alpa);

  const weightedSum =
    h * config.bobotHadir +
    s * config.bobotSakit +
    i * config.bobotIzin +
    a * config.bobotAlpa;

  return clamp((weightedSum / totalPertemuan) * config.maxNilaiKehadiran, 0, config.maxNilaiKehadiran);
}

/**
 * Hitung Praktek & Formatif per TP:
 * Nilai Akhir = (Nilai Kehadiran × 30%) + (Nilai Asli × 70%), lalu dirata-ratakan bulat.
 */
export function calcTpAvgWithAttendance(
  praktek: number | null | undefined,
  formatif: number | null | undefined,
  nilaiKehadiranRaw: number,
  config: Pick<
    FormulaConfig,
    'nilaiMinimalKosongNol' | 'bobotKehadiranKomponen' | 'bobotNilaiAsliKomponen'
  >
): {
  praktekResolved: number;
  formatifResolved: number;
  praktekHadir: number;
  formatifHadir: number;
  rataTp: number;
} {
  const minVal = config.nilaiMinimalKosongNol ?? 40;
  const praktekResolved = resolveMin40(praktek, minVal);
  const formatifResolved = resolveMin40(formatif, minVal);

  const totalCompWeight = Math.max(
    1,
    config.bobotKehadiranKomponen + config.bobotNilaiAsliKomponen
  );
  const wHad = config.bobotKehadiranKomponen / totalCompWeight;
  const wAsl = config.bobotNilaiAsliKomponen / totalCompWeight;

  const praktekHadir = Math.round(nilaiKehadiranRaw * wHad + praktekResolved * wAsl);
  const formatifHadir = Math.round(nilaiKehadiranRaw * wHad + formatifResolved * wAsl);
  const rataTp = Math.round((praktekHadir + formatifHadir) / 2);

  return {
    praktekResolved,
    formatifResolved,
    praktekHadir,
    formatifHadir,
    rataTp,
  };
}

/**
 * Tingkat ketercapaian antar TP 1..4 menggunakan:
 * Skor TP_i = (Rata2 TP_i + Nilai SAS) / 2 (bulat)
 */
export function computeTpAchievement(
  tp1: number,
  tp2: number,
  tp3: number,
  tp4: number,
  nilaiSas: number
): TpAchievementResult {
  const scores: [number, number, number, number] = [
    Math.round((tp1 + nilaiSas) / 2),
    Math.round((tp2 + nilaiSas) / 2),
    Math.round((tp3 + nilaiSas) / 2),
    Math.round((tp4 + nilaiSas) / 2),
  ];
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
    scores,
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
  const safeConfig = normalizeFormulaConfig(config);
  const hariEfektif = safeConfig.hariEfektif;
  const totalKehadiranClamped = clamp(student.totalKehadiran, 0, hariEfektif);
  const rasioKehadiran = totalKehadiranClamped / hariEfektif;
  const persentaseKehadiran = Math.round(rasioKehadiran * 100);

  const nilaiKehadiranRaw = calcAttendanceScoreRaw(
    totalKehadiranClamped,
    student.sakit,
    student.izin,
    student.alpa,
    safeConfig
  );
  const nilaiKehadiran = Math.round(nilaiKehadiranRaw);

  const minVal = safeConfig.nilaiMinimalKosongNol;
  const sasResolved = resolveMin40(student.nilaiSas, minVal);

  // Pembobotan Praktek & Formatif = (Nilai Kehadiran × 30%) + (Nilai Asli × 70%)
  const t1 = calcTpAvgWithAttendance(student.tp1Praktek, student.tp1Formatif, nilaiKehadiranRaw, safeConfig);
  const t2 = calcTpAvgWithAttendance(student.tp2Praktek, student.tp2Formatif, nilaiKehadiranRaw, safeConfig);
  const t3 = calcTpAvgWithAttendance(student.tp3Praktek, student.tp3Formatif, nilaiKehadiranRaw, safeConfig);
  const t4 = calcTpAvgWithAttendance(student.tp4Praktek, student.tp4Formatif, nilaiKehadiranRaw, safeConfig);

  const tp1Raw = Math.round((t1.praktekResolved + t1.formatifResolved) / 2);
  const tp2Raw = Math.round((t2.praktekResolved + t2.formatifResolved) / 2);
  const tp3Raw = Math.round((t3.praktekResolved + t3.formatifResolved) / 2);
  const tp4Raw = Math.round((t4.praktekResolved + t4.formatifResolved) / 2);
  const rataRataTpRaw = Math.round((tp1Raw + tp2Raw + tp3Raw + tp4Raw) / 4);

  const tp1 = t1.rataTp;
  const tp2 = t2.rataTp;
  const tp3 = t3.rataTp;
  const tp4 = t4.rataTp;

  const rataRataTp = Math.round((tp1 + tp2 + tp3 + tp4) / 4);

  // Nilai akademik murni (sebelum faktor kehadiran) sebagai pembanding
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
  const totalAcademicWeight = Math.max(1, safeConfig.bobotTP + safeConfig.bobotSAS);
  const wTP = safeConfig.bobotTP / totalAcademicWeight;
  const wSAS = safeConfig.bobotSAS / totalAcademicWeight;

  const nilaiAkademikMurni = Math.round(rawTpAvg * wTP + sasResolved * wSAS);

  const kontribusiTP = Math.round(rataRataTp * wTP);
  const kontribusiSAS = Math.round(sasResolved * wSAS);
  const nilaiRapotSebelumClamp = Math.round(rataRataTp * wTP + sasResolved * wSAS);

  // Nilai Rapot Akhir = (Rata2 Keseluruhan TP × 60%) + (Nilai SAS × 40%), dibatasi [minNilaiRapot .. maxNilaiRapot]
  const nilaiRapot = Math.round(
    clamp(nilaiRapotSebelumClamp, safeConfig.minNilaiRapot, safeConfig.maxNilaiRapot)
  );

  const isFullAttendance =
    totalKehadiranClamped >= hariEfektif &&
    student.alpa === 0 &&
    student.sakit === 0 &&
    student.izin === 0;

  let tierLabel: ComputedStudentReport['tierLabel'] = 'Pernah Absen (Sakit/Izin)';
  let kategoriKehadiran: ComputedStudentReport['kategoriKehadiran'] = 'Baik';
  if (isFullAttendance) {
    tierLabel = 'Hadir Penuh (100%)';
    kategoriKehadiran = 'Sangat Rajin';
  } else if (student.alpa > 0) {
    tierLabel = 'Ada Alpa';
    kategoriKehadiran = 'Perlu Perhatian';
  }

  const selisihKonversi = nilaiRapot - nilaiAkademikMurni;
  const ketercapaianTp = computeTpAchievement(tp1, tp2, tp3, tp4, sasResolved);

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
    nilaiKehadiran,
    tp1PraktekHadir: t1.praktekHadir,
    tp1FormatifHadir: t1.formatifHadir,
    tp2PraktekHadir: t2.praktekHadir,
    tp2FormatifHadir: t2.formatifHadir,
    tp3PraktekHadir: t3.praktekHadir,
    tp3FormatifHadir: t3.formatifHadir,
    tp4PraktekHadir: t4.praktekHadir,
    tp4FormatifHadir: t4.formatifHadir,
    tp1Raw,
    tp2Raw,
    tp3Raw,
    tp4Raw,
    rataRataTpRaw,
    tp1,
    tp2,
    tp3,
    tp4,
    rataRataTp,
    nilaiAkademikMurni,
    kontribusiTP,
    kontribusiSAS,
    nilaiRapotSebelumClamp,
    nilaiRapot,
    selisihKonversi,
    tierLabel,
    kategoriKehadiran,
    ketercapaianTp,
  };
}
