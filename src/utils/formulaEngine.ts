import type {
  ClassAttendanceFormulaOverride,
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
  nilaiMaksimalKosong: 70,
  batasNilaiBawah: 79,
  maxNilaiDiBawahBatas: 78,
  maxNilaiPraktekFormatif: 92,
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
  classOverrides: {},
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

  const maxKosongRaw = Number(
    incoming.nilaiMaksimalKosong ?? base.nilaiMaksimalKosong ?? 70
  );
  const nilaiMaksimalKosong = clamp(
    Number.isFinite(maxKosongRaw) ? Math.round(maxKosongRaw) : 70,
    nilaiMinimalKosongNol,
    90
  );

  const batasBawahRaw = Number(
    incoming.batasNilaiBawah ?? base.batasNilaiBawah ?? 79
  );
  const batasNilaiBawah = clamp(
    Number.isFinite(batasBawahRaw) ? Math.round(batasBawahRaw) : 79,
    40,
    95
  );

  const maxDiBawahRaw = Number(
    incoming.maxNilaiDiBawahBatas ?? base.maxNilaiDiBawahBatas ?? 78
  );
  const maxNilaiDiBawahBatas = clamp(
    Number.isFinite(maxDiBawahRaw) ? Math.round(maxDiBawahRaw) : 78,
    nilaiMinimalKosongNol,
    95
  );

  const maxPfRaw = Number(
    incoming.maxNilaiPraktekFormatif ?? base.maxNilaiPraktekFormatif ?? 92
  );
  const maxNilaiPraktekFormatif = clamp(
    Number.isFinite(maxPfRaw) ? Math.round(maxPfRaw) : 92,
    batasNilaiBawah,
    100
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

  const rawOverrides = incoming.classOverrides ?? base.classOverrides ?? {};
  const classOverrides: Record<string, ClassAttendanceFormulaOverride> = {};
  if (rawOverrides && typeof rawOverrides === 'object') {
    for (const [rawKey, rawVal] of Object.entries(rawOverrides)) {
      const clsKey = String(rawKey).trim();
      if (!clsKey || !rawVal || typeof rawVal !== 'object') continue;
      const cleanOverride: ClassAttendanceFormulaOverride = {};
      if (rawVal.hariEfektif !== undefined && Number.isFinite(Number(rawVal.hariEfektif))) {
        cleanOverride.hariEfektif = Math.max(1, Math.round(Number(rawVal.hariEfektif)));
      }
      if (
        rawVal.maxNilaiKehadiran !== undefined &&
        Number.isFinite(Number(rawVal.maxNilaiKehadiran))
      ) {
        cleanOverride.maxNilaiKehadiran = clamp(Math.round(Number(rawVal.maxNilaiKehadiran)), 1, 100);
      }
      if (
        rawVal.bobotKehadiranKomponen !== undefined &&
        Number.isFinite(Number(rawVal.bobotKehadiranKomponen))
      ) {
        cleanOverride.bobotKehadiranKomponen = clamp(
          Math.round(Number(rawVal.bobotKehadiranKomponen)),
          0,
          100
        );
      }
      if (
        rawVal.bobotNilaiAsliKomponen !== undefined &&
        Number.isFinite(Number(rawVal.bobotNilaiAsliKomponen))
      ) {
        cleanOverride.bobotNilaiAsliKomponen = clamp(
          Math.round(Number(rawVal.bobotNilaiAsliKomponen)),
          0,
          100
        );
      }
      if (rawVal.bobotHadir !== undefined) {
        cleanOverride.bobotHadir = parseWeight(rawVal.bobotHadir, base.bobotHadir ?? 1);
      }
      if (rawVal.bobotSakit !== undefined) {
        cleanOverride.bobotSakit = parseWeight(rawVal.bobotSakit, base.bobotSakit ?? 0.8);
      }
      if (rawVal.bobotIzin !== undefined) {
        cleanOverride.bobotIzin = parseWeight(rawVal.bobotIzin, base.bobotIzin ?? 0.7);
      }
      if (rawVal.bobotAlpa !== undefined) {
        cleanOverride.bobotAlpa = parseWeight(rawVal.bobotAlpa, base.bobotAlpa ?? 0.5);
      }
      if (Object.keys(cleanOverride).length > 0) {
        classOverrides[clsKey] = cleanOverride;
      }
    }
  }

  return {
    hariEfektif: Math.max(1, Number.isFinite(hariRaw) ? Math.round(hariRaw) : 120),
    bobotTP: clamp(Number.isFinite(bobotTpRaw) ? Math.round(bobotTpRaw) : 60, 0, 100),
    bobotSAS: clamp(Number.isFinite(bobotSasRaw) ? Math.round(bobotSasRaw) : 40, 0, 100),
    nilaiMinimalKosongNol,
    nilaiMaksimalKosong,
    batasNilaiBawah,
    maxNilaiDiBawahBatas,
    maxNilaiPraktekFormatif,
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
    classOverrides,
  };
}

export function resolveEffectiveFormulaForClass(
  config: FormulaConfig,
  kelas: string
): { config: FormulaConfig; hasOverride: boolean } {
  const safeGlobal = normalizeFormulaConfig(config);
  const overrides = safeGlobal.classOverrides ?? {};
  const trimmed = String(kelas ?? '').trim();
  if (!trimmed) {
    return { config: safeGlobal, hasOverride: false };
  }

  let matchedOverride = overrides[trimmed];
  if (!matchedOverride) {
    const lower = trimmed.toLowerCase();
    for (const [k, v] of Object.entries(overrides)) {
      if (k.trim().toLowerCase() === lower) {
        matchedOverride = v;
        break;
      }
    }
  }

  if (!matchedOverride) {
    return { config: safeGlobal, hasOverride: false };
  }

  return {
    config: {
      ...safeGlobal,
      hariEfektif: matchedOverride.hariEfektif ?? safeGlobal.hariEfektif,
      maxNilaiKehadiran: matchedOverride.maxNilaiKehadiran ?? safeGlobal.maxNilaiKehadiran,
      bobotKehadiranKomponen:
        matchedOverride.bobotKehadiranKomponen ?? safeGlobal.bobotKehadiranKomponen,
      bobotNilaiAsliKomponen:
        matchedOverride.bobotNilaiAsliKomponen ?? safeGlobal.bobotNilaiAsliKomponen,
      bobotHadir: matchedOverride.bobotHadir ?? safeGlobal.bobotHadir,
      bobotSakit: matchedOverride.bobotSakit ?? safeGlobal.bobotSakit,
      bobotIzin: matchedOverride.bobotIzin ?? safeGlobal.bobotIzin,
      bobotAlpa: matchedOverride.bobotAlpa ?? safeGlobal.bobotAlpa,
    },
    hasOverride: true,
  };
}

/**
 * Nilai mentah upload: 0 jika kosong/0, atau 1..100 bulat jika sudah terisi.
 */
export function resolveRawUploadedScore(val: number | null | undefined): number {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) {
    return 0;
  }
  return clamp(Math.round(val), 1, 100);
}

/**
 * Untuk SAS jika kosong/0 otomatis diisi nilaiMinimalKosongNol (default 40).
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
 * Aturan penyesuaian Praktek & Formatif berdasarkan nilai asli & kondisi kehadiran:
 * 1) Jika kosong / 0 -> min 40 .. max 70 sesuai kondisi kehadiran.
 * 2) Jika sudah terisi di bawah 79 (1..78) -> dinaikkan menjadi max 78 sesuai kondisi kehadiran.
 * 3) Jika sudah terisi >= 92 -> diturunkan menjadi max 92 sesuai kondisi kehadiran.
 * 4) Jika sudah terisi 79..91 -> (Nilai Kehadiran × 30%) + (Nilai Asli × 70%), maksimal 92.
 */
export function adjustPraktekOrFormatifWithAttendance(
  rawScore: number | null | undefined,
  nilaiKehadiranRaw: number,
  config: Pick<
    FormulaConfig,
    | 'nilaiMinimalKosongNol'
    | 'nilaiMaksimalKosong'
    | 'batasNilaiBawah'
    | 'maxNilaiDiBawahBatas'
    | 'maxNilaiPraktekFormatif'
    | 'maxNilaiKehadiran'
    | 'bobotKehadiranKomponen'
    | 'bobotNilaiAsliKomponen'
  >
): { rawStored: number; adjusted: number } {
  const rawStored = resolveRawUploadedScore(rawScore);
  const minKosong = config.nilaiMinimalKosongNol ?? 40;
  const maxKosong = config.nilaiMaksimalKosong ?? 70;
  const batasBawah = config.batasNilaiBawah ?? 79;
  const maxBawah = config.maxNilaiDiBawahBatas ?? 78;
  const maxAtas = config.maxNilaiPraktekFormatif ?? 92;
  const maxHadir = Math.max(1, config.maxNilaiKehadiran ?? 90);
  const attendanceRatio = clamp(nilaiKehadiranRaw / maxHadir, 0, 1);

  const totalCompWeight = Math.max(
    1,
    config.bobotKehadiranKomponen + config.bobotNilaiAsliKomponen
  );
  const wHad = config.bobotKehadiranKomponen / totalCompWeight;
  const wAsl = config.bobotNilaiAsliKomponen / totalCompWeight;

  // 1. Nilai kosong / 0 -> min 40, max 70 sesuai kehadiran
  if (rawStored <= 0) {
    const adjusted = Math.round(minKosong + (maxKosong - minKosong) * attendanceRatio);
    return {
      rawStored: 0,
      adjusted: clamp(adjusted, minKosong, maxKosong),
    };
  }

  // 2. Sudah terisi di bawah 79 -> dinaikkan menjadi max 78 sesuai kehadiran
  if (rawStored < batasBawah) {
    const floorVal = clamp(rawStored, minKosong, maxBawah);
    const adjusted = Math.round(floorVal + (maxBawah - floorVal) * attendanceRatio);
    return {
      rawStored,
      adjusted: clamp(adjusted, floorVal, maxBawah),
    };
  }

  // 3. Nilai >= 92 -> diturunkan menjadi max 92 sesuai kondisi kehadiran
  if (rawStored >= maxAtas) {
    const hadirScaledToCap = attendanceRatio * maxAtas;
    const adjusted = Math.round(hadirScaledToCap * wHad + maxAtas * wAsl);
    return {
      rawStored,
      adjusted: clamp(adjusted, minKosong, maxAtas),
    };
  }

  // 4. Nilai 79..91 -> (Nilai Kehadiran × 30%) + (Nilai Asli × 70%), maksimal 92
  const blended = Math.round(nilaiKehadiranRaw * wHad + rawStored * wAsl);
  return {
    rawStored,
    adjusted: clamp(blended, minKosong, maxAtas),
  };
}

/**
 * Hitung Praktek & Formatif per TP dengan aturan kehadiran, lalu dirata-ratakan bulat.
 */
export function calcTpAvgWithAttendance(
  praktek: number | null | undefined,
  formatif: number | null | undefined,
  nilaiKehadiranRaw: number,
  config: Pick<
    FormulaConfig,
    | 'nilaiMinimalKosongNol'
    | 'nilaiMaksimalKosong'
    | 'batasNilaiBawah'
    | 'maxNilaiDiBawahBatas'
    | 'maxNilaiPraktekFormatif'
    | 'maxNilaiKehadiran'
    | 'bobotKehadiranKomponen'
    | 'bobotNilaiAsliKomponen'
  >
): {
  praktekResolved: number;
  formatifResolved: number;
  praktekHadir: number;
  formatifHadir: number;
  rataTp: number;
} {
  const p = adjustPraktekOrFormatifWithAttendance(praktek, nilaiKehadiranRaw, config);
  const f = adjustPraktekOrFormatifWithAttendance(formatif, nilaiKehadiranRaw, config);
  const rataTp = Math.round((p.adjusted + f.adjusted) / 2);

  return {
    praktekResolved: p.rawStored,
    formatifResolved: f.rawStored,
    praktekHadir: p.adjusted,
    formatifHadir: f.adjusted,
    rataTp,
  };
}

/**
 * Tingkat ketercapaian antar TP 1..4 menggunakan:
 * Skor TP_i = (Rata2 TP_i + Nilai SAS) / 2 (bulat)
 * Menampilkan tepat 1 T (Tertinggi) dan 1 R (Terendah) saja; 2 kolom lainnya dikosongkan.
 */
export function computeTpAchievement(
  tp1: number,
  tp2: number,
  tp3: number,
  tp4: number,
  nilaiSas: number
): TpAchievementResult {
  const tpValues = [tp1, tp2, tp3, tp4];
  const scores: [number, number, number, number] = [
    Math.round((tp1 + nilaiSas) / 2),
    Math.round((tp2 + nilaiSas) / 2),
    Math.round((tp3 + nilaiSas) / 2),
    Math.round((tp4 + nilaiSas) / 2),
  ];
  const labels = ['TP 1', 'TP 2', 'TP 3', 'TP 4'];
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);

  // Pilih tepat 1 indeks tertinggi (T)
  let highestIdx = 0;
  for (let i = 1; i < 4; i++) {
    if (
      scores[i] > scores[highestIdx] ||
      (scores[i] === scores[highestIdx] && tpValues[i] > tpValues[highestIdx])
    ) {
      highestIdx = i;
    }
  }

  // Pilih tepat 1 indeks terendah (R), berbeda dari highestIdx
  let lowestIdx = highestIdx === 0 ? 1 : 0;
  for (let i = 0; i < 4; i++) {
    if (i === highestIdx) continue;
    if (
      scores[i] < scores[lowestIdx] ||
      (scores[i] === scores[lowestIdx] && tpValues[i] < tpValues[lowestIdx]) ||
      (scores[i] === scores[lowestIdx] && tpValues[i] === tpValues[lowestIdx] && i > lowestIdx)
    ) {
      lowestIdx = i;
    }
  }

  const statuses: [TpStatus, TpStatus, TpStatus, TpStatus] = ['', '', '', ''];
  statuses[highestIdx] = 'T';
  statuses[lowestIdx] = 'R';

  const lowestLabels = [labels[lowestIdx]];
  const highestLabels = [labels[highestIdx]];

  const summaryText = `T: ${labels[highestIdx]} (${scores[highestIdx]}) · R: ${labels[lowestIdx]} (${scores[lowestIdx]})`;
  const compactCode = `${labels[highestIdx]}:T · ${labels[lowestIdx]}:R`;

  return {
    minScore,
    maxScore,
    scores,
    statuses,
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
  const { config: safeConfig, hasOverride } = resolveEffectiveFormulaForClass(
    config,
    student.kelas
  );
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

  // Penyesuaian Praktek & Formatif berdasarkan nilai asli & kehadiran
  const t1 = calcTpAvgWithAttendance(student.tp1Praktek, student.tp1Formatif, nilaiKehadiranRaw, safeConfig);
  const t2 = calcTpAvgWithAttendance(student.tp2Praktek, student.tp2Formatif, nilaiKehadiranRaw, safeConfig);
  const t3 = calcTpAvgWithAttendance(student.tp3Praktek, student.tp3Formatif, nilaiKehadiranRaw, safeConfig);
  const t4 = calcTpAvgWithAttendance(student.tp4Praktek, student.tp4Formatif, nilaiKehadiranRaw, safeConfig);

  const rawOrMin = (val: number) => (val <= 0 ? minVal : val);
  const tp1Raw = Math.round((rawOrMin(t1.praktekResolved) + rawOrMin(t1.formatifResolved)) / 2);
  const tp2Raw = Math.round((rawOrMin(t2.praktekResolved) + rawOrMin(t2.formatifResolved)) / 2);
  const tp3Raw = Math.round((rawOrMin(t3.praktekResolved) + rawOrMin(t3.formatifResolved)) / 2);
  const tp4Raw = Math.round((rawOrMin(t4.praktekResolved) + rawOrMin(t4.formatifResolved)) / 2);
  const rataRataTpRaw = Math.round((tp1Raw + tp2Raw + tp3Raw + tp4Raw) / 4);

  const tp1 = t1.rataTp;
  const tp2 = t2.rataTp;
  const tp3 = t3.rataTp;
  const tp4 = t4.rataTp;

  const rataRataTp = Math.round((tp1 + tp2 + tp3 + tp4) / 4);

  // Nilai akademik murni (sebelum faktor kehadiran) sebagai pembanding
  const rawTpAvg = Math.round(
    (rawOrMin(t1.praktekResolved) +
      rawOrMin(t1.formatifResolved) +
      rawOrMin(t2.praktekResolved) +
      rawOrMin(t2.formatifResolved) +
      rawOrMin(t3.praktekResolved) +
      rawOrMin(t3.formatifResolved) +
      rawOrMin(t4.praktekResolved) +
      rawOrMin(t4.formatifResolved)) /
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

  // Versi 2: Nilai Asli Upload (tanpa pembobotan kehadiran sama sekali)
  const tp1Pure = Math.round((t1.praktekResolved + t1.formatifResolved) / 2);
  const tp2Pure = Math.round((t2.praktekResolved + t2.formatifResolved) / 2);
  const tp3Pure = Math.round((t3.praktekResolved + t3.formatifResolved) / 2);
  const tp4Pure = Math.round((t4.praktekResolved + t4.formatifResolved) / 2);
  const rataRataTpPure = Math.round((tp1Pure + tp2Pure + tp3Pure + tp4Pure) / 4);
  const nilaiSasAsli = resolveRawUploadedScore(student.nilaiSas);
  const kontribusiTpAsli = Math.round(rataRataTpPure * wTP);
  const kontribusiSasAsli = Math.round(nilaiSasAsli * wSAS);
  const nilaiRapotAsliSebelumClamp = Math.round(rataRataTpPure * wTP + nilaiSasAsli * wSAS);
  const nilaiRapotAsli = Math.round(
    clamp(nilaiRapotAsliSebelumClamp, safeConfig.minNilaiRapot, safeConfig.maxNilaiRapot)
  );
  const ketercapaianTpAsli = computeTpAchievement(
    tp1Pure,
    tp2Pure,
    tp3Pure,
    tp4Pure,
    nilaiSasAsli
  );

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
    effectiveHariEfektif: hariEfektif,
    hasClassOverride: hasOverride,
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
    tp1Pure,
    tp2Pure,
    tp3Pure,
    tp4Pure,
    rataRataTpPure,
    nilaiSasAsli,
    kontribusiTpAsli,
    kontribusiSasAsli,
    nilaiRapotAsliSebelumClamp,
    nilaiRapotAsli,
    ketercapaianTpAsli,
    tierLabel,
    kategoriKehadiran,
    ketercapaianTp,
  };
}
