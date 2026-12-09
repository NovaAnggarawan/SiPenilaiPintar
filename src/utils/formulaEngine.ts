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
  nilaiMaksimalKosong: 60,
  batasNilaiRendah: 60,
  minNilaiNaikRendah: 70,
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
    incoming.nilaiMaksimalKosong ?? base.nilaiMaksimalKosong ?? 60
  );
  const nilaiMaksimalKosong = clamp(
    Number.isFinite(maxKosongRaw) ? Math.round(maxKosongRaw) : 60,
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

  const batasRendahRaw = Number(
    incoming.batasNilaiRendah ?? base.batasNilaiRendah ?? 60
  );
  const batasNilaiRendah = clamp(
    Number.isFinite(batasRendahRaw) ? Math.round(batasRendahRaw) : 60,
    nilaiMinimalKosongNol,
    batasNilaiBawah
  );

  const minNaikRendahRaw = Number(
    incoming.minNilaiNaikRendah ?? base.minNilaiNaikRendah ?? 70
  );
  const minNilaiNaikRendah = clamp(
    Number.isFinite(minNaikRendahRaw) ? Math.round(minNaikRendahRaw) : 70,
    nilaiMinimalKosongNol,
    maxNilaiDiBawahBatas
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
    batasNilaiRendah,
    minNilaiNaikRendah,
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
 * 1) Jika kosong / 0 -> min 40 .. max 60 sesuai kondisi kehadiran.
 * 2) Jika sudah terisi di bawah 60 (1..59) -> dinaikkan menjadi 70 ke atas (70..78) sesuai kondisi kehadiran.
 * 3) Jika sudah terisi 60..78 (< 79) -> dinaikkan dari max(70, nilai) menjadi max 78 sesuai kondisi kehadiran.
 * 4) Jika sudah terisi >= 92 -> diturunkan menjadi max 92 sesuai kondisi kehadiran.
 * 5) Jika sudah terisi 79..91 -> (Nilai Kehadiran × 30%) + (Nilai Asli × 70%), maksimal 92.
 */
export function adjustPraktekOrFormatifWithAttendance(
  rawScore: number | null | undefined,
  nilaiKehadiranRaw: number,
  config: Pick<
    FormulaConfig,
    | 'nilaiMinimalKosongNol'
    | 'nilaiMaksimalKosong'
    | 'batasNilaiRendah'
    | 'minNilaiNaikRendah'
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
  const maxKosong = config.nilaiMaksimalKosong ?? 60;
  const batasRendah = config.batasNilaiRendah ?? 60;
  const minNaikRendah = config.minNilaiNaikRendah ?? 70;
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

  // 1. Nilai kosong / 0 -> mulai dari 40..60 sesuai jumlah kehadiran
  if (rawStored <= 0) {
    const adjusted = Math.round(minKosong + (maxKosong - minKosong) * attendanceRatio);
    return {
      rawStored: 0,
      adjusted: clamp(adjusted, minKosong, maxKosong),
    };
  }

  // 2. Sudah terisi di bawah 60 (1..59) -> dinaikkan menjadi 70 ke atas (70..78) sesuai kehadiran
  if (rawStored < batasRendah) {
    const lowFloor = clamp(minNaikRendah, minKosong, maxBawah);
    const adjusted = Math.round(lowFloor + (maxBawah - lowFloor) * attendanceRatio);
    return {
      rawStored,
      adjusted: clamp(adjusted, lowFloor, maxBawah),
    };
  }

  // 3. Sudah terisi 60..78 (< 79) -> dinaikkan menjadi max 78 sesuai kehadiran
  if (rawStored < batasBawah) {
    const floorVal = clamp(Math.max(minNaikRendah, rawStored), minKosong, maxBawah);
    const adjusted = Math.round(floorVal + (maxBawah - floorVal) * attendanceRatio);
    return {
      rawStored,
      adjusted: clamp(adjusted, floorVal, maxBawah),
    };
  }

  // 4. Nilai >= 92 -> diturunkan menjadi max 92 sesuai kondisi kehadiran
  if (rawStored >= maxAtas) {
    const hadirScaledToCap = attendanceRatio * maxAtas;
    const adjusted = Math.round(hadirScaledToCap * wHad + maxAtas * wAsl);
    return {
      rawStored,
      adjusted: clamp(adjusted, minKosong, maxAtas),
    };
  }

  // 5. Nilai 79..91 -> (Nilai Kehadiran × 30%) + (Nilai Asli × 70%), maksimal 92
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
    | 'batasNilaiRendah'
    | 'minNilaiNaikRendah'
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

  const weightedAttendanceSum =
    totalKehadiranClamped * safeConfig.bobotHadir +
    Math.max(0, student.sakit) * safeConfig.bobotSakit +
    Math.max(0, student.izin) * safeConfig.bobotIzin +
    Math.max(0, student.alpa) * safeConfig.bobotAlpa;
  const bobotKehadiranRasio = clamp(weightedAttendanceSum / Math.max(1, hariEfektif), 0, 1);
  const persentaseBobotKehadiran = Math.round(bobotKehadiranRasio * 100);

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

  // Versi 3 baseline (per siswa sebelum penyesuaian kohort)
  const fillUploadForAuto = (raw: number) => {
    if (raw > 0) return raw;
    const minK = safeConfig.nilaiMinimalKosongNol;
    const maxK = safeConfig.nilaiMaksimalKosong;
    return clamp(
      Math.round(minK + (maxK - minK) * (persentaseKehadiran / 100)),
      minK,
      maxK
    );
  };

  const p1AutoBase = fillUploadForAuto(t1.praktekResolved);
  const f1AutoBase = fillUploadForAuto(t1.formatifResolved);
  const p2AutoBase = fillUploadForAuto(t2.praktekResolved);
  const f2AutoBase = fillUploadForAuto(t2.formatifResolved);
  const p3AutoBase = fillUploadForAuto(t3.praktekResolved);
  const f3AutoBase = fillUploadForAuto(t3.formatifResolved);
  const p4AutoBase = fillUploadForAuto(t4.praktekResolved);
  const f4AutoBase = fillUploadForAuto(t4.formatifResolved);
  // Versi 3: Nilai SAS tetap murni sesuai nilai asli yang diupload (tidak diubah)
  const sasAutoBase = nilaiSasAsli;

  const tp1AutoBase = Math.round((p1AutoBase + f1AutoBase) / 2);
  const tp2AutoBase = Math.round((p2AutoBase + f2AutoBase) / 2);
  const tp3AutoBase = Math.round((p3AutoBase + f3AutoBase) / 2);
  const tp4AutoBase = Math.round((p4AutoBase + f4AutoBase) / 2);
  const rataTpAutoBase = Math.round(
    (tp1AutoBase + tp2AutoBase + tp3AutoBase + tp4AutoBase) / 4
  );
  const kontribusiTpAutoBase = Math.round(rataTpAutoBase * wTP);
  const kontribusiSasAutoBase = Math.round(sasAutoBase * wSAS);
  const rapotAutoBaseUnclamped = Math.round(rataTpAutoBase * wTP + sasAutoBase * wSAS);
  const rapotAutoBase = Math.round(
    clamp(rapotAutoBaseUnclamped, safeConfig.minNilaiRapot, safeConfig.maxNilaiRapot)
  );
  const ketercapaianTpAutoBase = computeTpAchievement(
    tp1AutoBase,
    tp2AutoBase,
    tp3AutoBase,
    tp4AutoBase,
    sasAutoBase
  );

  // Versi 4: Nilai semuanya asli (tanpa isi otomatis kosong/0 dan tanpa batas 78/92),
  // setiap TP (Praktek dan Formatif) dikalikan bobot kehadirannya, lainnya tetap sama.
  const mulAtt = (rawVal: number) => clamp(Math.round(rawVal * bobotKehadiranRasio), 0, 100);
  const p1RawW = mulAtt(t1.praktekResolved);
  const f1RawW = mulAtt(t1.formatifResolved);
  const p2RawW = mulAtt(t2.praktekResolved);
  const f2RawW = mulAtt(t2.formatifResolved);
  const p3RawW = mulAtt(t3.praktekResolved);
  const f3RawW = mulAtt(t3.formatifResolved);
  const p4RawW = mulAtt(t4.praktekResolved);
  const f4RawW = mulAtt(t4.formatifResolved);

  const tp1RawW = Math.round((p1RawW + f1RawW) / 2);
  const tp2RawW = Math.round((p2RawW + f2RawW) / 2);
  const tp3RawW = Math.round((p3RawW + f3RawW) / 2);
  const tp4RawW = Math.round((p4RawW + f4RawW) / 2);
  const rataTpRawW = Math.round((tp1RawW + tp2RawW + tp3RawW + tp4RawW) / 4);
  const nilaiSasRawW = nilaiSasAsli;
  const kontribusiTpRawW = Math.round(rataTpRawW * wTP);
  const kontribusiSasRawW = Math.round(nilaiSasRawW * wSAS);
  const rapotRawWUnclamped = Math.round(rataTpRawW * wTP + nilaiSasRawW * wSAS);
  const rapotRawW = Math.round(
    clamp(rapotRawWUnclamped, safeConfig.minNilaiRapot, safeConfig.maxNilaiRapot)
  );
  const ketercapaianTpRawW = computeTpAchievement(
    tp1RawW,
    tp2RawW,
    tp3RawW,
    tp4RawW,
    nilaiSasRawW
  );

  // Versi 5: Nilai Asli TP (Praktek & Formatif) × 80% + Nilai Absen × 20%;
  // Nilai Rapot = (Rata2 TP keseluruhan × 60%) + (Nilai SAS × 40%)
  const blend8020 = (rawVal: number) =>
    clamp(Math.round(rawVal * 0.8 + nilaiKehadiranRaw * 0.2), 0, 100);
  const p1V5 = blend8020(t1.praktekResolved);
  const f1V5 = blend8020(t1.formatifResolved);
  const p2V5 = blend8020(t2.praktekResolved);
  const f2V5 = blend8020(t2.formatifResolved);
  const p3V5 = blend8020(t3.praktekResolved);
  const f3V5 = blend8020(t3.formatifResolved);
  const p4V5 = blend8020(t4.praktekResolved);
  const f4V5 = blend8020(t4.formatifResolved);

  const tp1V5 = Math.round((p1V5 + f1V5) / 2);
  const tp2V5 = Math.round((p2V5 + f2V5) / 2);
  const tp3V5 = Math.round((p3V5 + f3V5) / 2);
  const tp4V5 = Math.round((p4V5 + f4V5) / 2);
  const rataTpV5 = Math.round((tp1V5 + tp2V5 + tp3V5 + tp4V5) / 4);
  const nilaiSasV5 = nilaiSasAsli;
  const kontribusiTpV5 = Math.round(rataTpV5 * 0.6);
  const kontribusiSasV5 = Math.round(nilaiSasV5 * 0.4);
  const rapotV5Unclamped = Math.round(rataTpV5 * 0.6 + nilaiSasV5 * 0.4);
  const rapotV5 = Math.round(clamp(rapotV5Unclamped, 0, 100));
  const ketercapaianTpV5 = computeTpAchievement(tp1V5, tp2V5, tp3V5, tp4V5, nilaiSasV5);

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
    bobotKehadiranRasio,
    persentaseBobotKehadiran,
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
    tp1PraktekAuto: p1AutoBase,
    tp1FormatifAuto: f1AutoBase,
    tp2PraktekAuto: p2AutoBase,
    tp2FormatifAuto: f2AutoBase,
    tp3PraktekAuto: p3AutoBase,
    tp3FormatifAuto: f3AutoBase,
    tp4PraktekAuto: p4AutoBase,
    tp4FormatifAuto: f4AutoBase,
    tp1Auto: tp1AutoBase,
    tp2Auto: tp2AutoBase,
    tp3Auto: tp3AutoBase,
    tp4Auto: tp4AutoBase,
    rataRataTpAuto: rataTpAutoBase,
    nilaiSasAuto: sasAutoBase,
    kontribusiTpAuto: kontribusiTpAutoBase,
    kontribusiSasAuto: kontribusiSasAutoBase,
    nilaiRapotAutoSebelumClamp: rapotAutoBaseUnclamped,
    nilaiRapotAuto: rapotAutoBase,
    selisihAuto: rapotAutoBase - nilaiRapotAsli,
    ketercapaianTpAuto: ketercapaianTpAutoBase,
    tp1PraktekRawWeighted: p1RawW,
    tp1FormatifRawWeighted: f1RawW,
    tp2PraktekRawWeighted: p2RawW,
    tp2FormatifRawWeighted: f2RawW,
    tp3PraktekRawWeighted: p3RawW,
    tp3FormatifRawWeighted: f3RawW,
    tp4PraktekRawWeighted: p4RawW,
    tp4FormatifRawWeighted: f4RawW,
    tp1RawWeighted: tp1RawW,
    tp2RawWeighted: tp2RawW,
    tp3RawWeighted: tp3RawW,
    tp4RawWeighted: tp4RawW,
    rataRataTpRawWeighted: rataTpRawW,
    nilaiSasRawWeighted: nilaiSasRawW,
    kontribusiTpRawWeighted: kontribusiTpRawW,
    kontribusiSasRawWeighted: kontribusiSasRawW,
    nilaiRapotRawWeightedSebelumClamp: rapotRawWUnclamped,
    nilaiRapotRawWeighted: rapotRawW,
    selisihRawWeighted: rapotRawW - nilaiRapotAsli,
    ketercapaianTpRawWeighted: ketercapaianTpRawW,
    tp1PraktekV5: p1V5,
    tp1FormatifV5: f1V5,
    tp2PraktekV5: p2V5,
    tp2FormatifV5: f2V5,
    tp3PraktekV5: p3V5,
    tp3FormatifV5: f3V5,
    tp4PraktekV5: p4V5,
    tp4FormatifV5: f4V5,
    tp1V5,
    tp2V5,
    tp3V5,
    tp4V5,
    rataRataTpV5: rataTpV5,
    nilaiSasV5,
    kontribusiTpV5,
    kontribusiSasV5,
    nilaiRapotV5SebelumClamp: rapotV5Unclamped,
    nilaiRapotV5: rapotV5,
    selisihV5: rapotV5 - nilaiRapotAsli,
    ketercapaianTpV5,
    tierLabel,
    kategoriKehadiran,
    ketercapaianTp,
  };
}

function getAutoAchievableBounds(
  report: ComputedStudentReport,
  baseScores: {
    p1: number;
    f1: number;
    p2: number;
    f2: number;
    p3: number;
    f3: number;
    p4: number;
    f4: number;
    sas: number;
    baseRapot: number;
  },
  config: FormulaConfig
): { minAchievable: number; maxAchievable: number } {
  const safeCfg = resolveEffectiveFormulaForClass(config, report.kelas).config;
  const minBound = safeCfg.minNilaiRapot;
  const maxBound = safeCfg.maxNilaiRapot;
  const totalW = Math.max(1, safeCfg.bobotTP + safeCfg.bobotSAS);
  const wTP = safeCfg.bobotTP / totalW;
  const wSAS = safeCfg.bobotSAS / totalW;
  const sas = baseScores.sas; // Tetap sesuai nilai SAS asli upload

  const minAchievable = Math.round(clamp(Math.round(0 * wTP + sas * wSAS), minBound, maxBound));
  const maxAchievable = Math.round(clamp(Math.round(100 * wTP + sas * wSAS), minBound, maxBound));
  return { minAchievable, maxAchievable };
}

function buildAutoComponentsForTarget(
  report: ComputedStudentReport,
  baseScores: {
    p1: number;
    f1: number;
    p2: number;
    f2: number;
    p3: number;
    f3: number;
    p4: number;
    f4: number;
    sas: number;
    baseRapot: number;
  },
  targetRapot: number,
  config: FormulaConfig,
  constraints?: { minAllowed?: number; maxAllowed?: number }
) {
  const safeCfg = resolveEffectiveFormulaForClass(config, report.kelas).config;
  const minBound = safeCfg.minNilaiRapot;
  const maxBound = safeCfg.maxNilaiRapot;
  const totalW = Math.max(1, safeCfg.bobotTP + safeCfg.bobotSAS);
  const wTP = safeCfg.bobotTP / totalW;
  const wSAS = safeCfg.bobotSAS / totalW;
  const sas = baseScores.sas; // SAS tidak pernah diubah dari nilai asli upload

  const evalScores = (delta: number, tpMinFloor: number) => {
    const shift = (val: number) => clamp(Math.round(val + delta), tpMinFloor, 100);
    const p1 = shift(baseScores.p1);
    const f1 = shift(baseScores.f1);
    const p2 = shift(baseScores.p2);
    const f2 = shift(baseScores.f2);
    const p3 = shift(baseScores.p3);
    const f3 = shift(baseScores.f3);
    const p4 = shift(baseScores.p4);
    const f4 = shift(baseScores.f4);

    const tp1 = Math.round((p1 + f1) / 2);
    const tp2 = Math.round((p2 + f2) / 2);
    const tp3 = Math.round((p3 + f3) / 2);
    const tp4 = Math.round((p4 + f4) / 2);
    const rataTp = Math.round((tp1 + tp2 + tp3 + tp4) / 4);
    const unclamped = Math.round(rataTp * wTP + sas * wSAS);
    const rapot = Math.round(clamp(unclamped, minBound, maxBound));
    return { p1, f1, p2, f2, p3, f3, p4, f4, sas, tp1, tp2, tp3, tp4, rataTp, unclamped, rapot };
  };

  const pickBestForFloor = (tpMinFloor: number) => {
    let bestCandidate = evalScores(0, tpMinFloor);
    let bestInBounds = false;
    let bestErr = Number.POSITIVE_INFINITY;
    let bestAbsDelta = Number.POSITIVE_INFINITY;

    for (let delta = -100; delta <= 100; delta++) {
      const cand = evalScores(delta, tpMinFloor);
      const inBounds =
        (constraints?.minAllowed === undefined || cand.rapot >= constraints.minAllowed) &&
        (constraints?.maxAllowed === undefined || cand.rapot <= constraints.maxAllowed);
      const err = Math.abs(cand.rapot - targetRapot);
      const absDelta = Math.abs(delta);

      if (
        (inBounds && !bestInBounds) ||
        (inBounds === bestInBounds &&
          (err < bestErr || (err === bestErr && absDelta < bestAbsDelta)))
      ) {
        bestCandidate = cand;
        bestInBounds = inBounds;
        bestErr = err;
        bestAbsDelta = absDelta;
      }
    }
    return { bestCandidate, bestInBounds };
  };

  // Utamakan TP dalam rentang [minNilaiRapot..100]; turunkan batas bawah TP ke 0 hanya jika diperlukan untuk memenuhi batas atas (tanpa mengubah SAS)
  let picked = pickBestForFloor(minBound);
  if (!picked.bestInBounds) {
    const fallback = pickBestForFloor(0);
    if (fallback.bestInBounds) {
      picked = fallback;
    }
  }
  const best = picked.bestCandidate;

  return {
    tp1PraktekAuto: best.p1,
    tp1FormatifAuto: best.f1,
    tp2PraktekAuto: best.p2,
    tp2FormatifAuto: best.f2,
    tp3PraktekAuto: best.p3,
    tp3FormatifAuto: best.f3,
    tp4PraktekAuto: best.p4,
    tp4FormatifAuto: best.f4,
    tp1Auto: best.tp1,
    tp2Auto: best.tp2,
    tp3Auto: best.tp3,
    tp4Auto: best.tp4,
    rataRataTpAuto: best.rataTp,
    nilaiSasAuto: best.sas,
    kontribusiTpAuto: Math.round(best.rataTp * wTP),
    kontribusiSasAuto: Math.round(best.sas * wSAS),
    nilaiRapotAutoSebelumClamp: best.unclamped,
    nilaiRapotAuto: best.rapot,
    selisihAuto: best.rapot - report.nilaiRapotAsli,
    ketercapaianTpAuto: computeTpAchievement(
      best.tp1,
      best.tp2,
      best.tp3,
      best.tp4,
      best.sas
    ),
  };
}

/**
 * Menghitung laporan seluruh siswa sekaligus menerapkan Versi 3:
 * Siswa dengan kehadiran 100% selalu memiliki nilai di atas seluruh siswa dengan kehadiran <=99%,
 * dengan tetap mengacu pada proporsi nilai yang sudah diupload dan TIDAK mengubah nilai SAS asli.
 */
export function computeAllStudentReports(
  students: StudentRecord[],
  config: FormulaConfig
): ComputedStudentReport[] {
  const baseReports = students.map((s, idx) => computeStudentReport(s, config, idx));
  if (baseReports.length === 0) return baseReports;

  const safeGlobal = normalizeFormulaConfig(config);
  const minBound = safeGlobal.minNilaiRapot;
  const maxBound = safeGlobal.maxNilaiRapot;

  const isFullAttendance = (r: ComputedStudentReport) => r.persentaseKehadiran >= 100;
  const fullGroup = baseReports.filter(isFullAttendance);
  const nonFullGroup = baseReports.filter((r) => !isFullAttendance(r));

  // Simpan komponen dasar tiap siswa (SAS dipertahankan murni nilai asli upload)
  const baseMap = new Map(
    baseReports.map((r) => [
      r.id,
      {
        p1: r.tp1PraktekAuto,
        f1: r.tp1FormatifAuto,
        p2: r.tp2PraktekAuto,
        f2: r.tp2FormatifAuto,
        p3: r.tp3PraktekAuto,
        f3: r.tp3FormatifAuto,
        p4: r.tp4PraktekAuto,
        f4: r.tp4FormatifAuto,
        sas: r.nilaiSasAsli,
        baseRapot: r.nilaiRapotAuto,
      },
    ])
  );

  // 1) Hitung target untuk kelompok kehadiran 100% (hanya mengubah TP, SAS tetap asli)
  let minFullRapot = maxBound;

  if (fullGroup.length > 0) {
    const fullBases = fullGroup.map((r) => r.nilaiRapotAuto);
    const minFullBase = Math.min(...fullBases);
    const maxFullBase = Math.max(...fullBases);

    const floor100 =
      nonFullGroup.length > 0
        ? Math.max(
            minBound + 5,
            Math.min(maxBound - 1, Math.max(85, Math.round(minBound + (maxBound - minBound) * 0.75)))
          )
        : minBound;

    for (const r of fullGroup) {
      const baseScores = baseMap.get(r.id)!;
      const { minAchievable, maxAchievable } = getAutoAchievableBounds(r, baseScores, config);

      let target = r.nilaiRapotAuto;
      if (nonFullGroup.length > 0 && minFullBase < floor100) {
        const spanBase = Math.max(1, maxFullBase - minFullBase);
        const topTarget = Math.min(maxBound, Math.max(maxFullBase, floor100 + 8));
        const ratio = maxFullBase === minFullBase ? 0.5 : (r.nilaiRapotAuto - minFullBase) / spanBase;
        target = Math.round(floor100 + ratio * (topTarget - floor100));
      }

      const effectiveMin = Math.min(floor100, maxAchievable);
      target = Math.round(clamp(target, Math.max(minAchievable, effectiveMin), maxAchievable));

      const applied = buildAutoComponentsForTarget(r, baseScores, target, config, {
        minAllowed: Math.max(minAchievable, effectiveMin),
        maxAllowed: maxAchievable,
      });
      Object.assign(r, applied);
      if (applied.nilaiRapotAuto < minFullRapot) {
        minFullRapot = applied.nilaiRapotAuto;
      }
    }
  }

  // 2) Hitung target untuk kelompok kehadiran <= 99% (wajib strictly < minFullRapot jika ada siswa 100%, tanpa mengubah SAS)
  if (nonFullGroup.length > 0) {
    const hasFull = fullGroup.length > 0;
    const ceilingNonFull = hasFull ? Math.max(minBound, minFullRapot - 1) : maxBound;

    const candidates = nonFullGroup.map((r) => {
      const attFactor = clamp(r.persentaseKehadiran / 100, 0, 0.99);
      const rawCandidate = r.nilaiRapotAuto * (0.8 + 0.2 * attFactor);
      return { r, rawCandidate };
    });

    const maxCandidate = Math.max(...candidates.map((c) => c.rawCandidate));
    const minCandidate = Math.min(...candidates.map((c) => c.rawCandidate));

    for (const { r, rawCandidate } of candidates) {
      const baseScores = baseMap.get(r.id)!;
      const { minAchievable, maxAchievable } = getAutoAchievableBounds(r, baseScores, config);
      const effectiveCeiling = Math.max(minAchievable, Math.min(ceilingNonFull, maxAchievable));

      let target: number;
      if (!hasFull || maxCandidate <= effectiveCeiling) {
        target = Math.round(clamp(rawCandidate, minAchievable, effectiveCeiling));
      } else {
        const denom = Math.max(1, maxCandidate - Math.min(minBound, minCandidate));
        const baseFloor = Math.min(minBound, minCandidate);
        const norm = clamp((rawCandidate - baseFloor) / denom, 0, 1);
        target = Math.round(minAchievable + norm * Math.max(0, effectiveCeiling - minAchievable));
      }
      target = Math.round(clamp(target, minAchievable, effectiveCeiling));

      const applied = buildAutoComponentsForTarget(r, baseScores, target, config, {
        minAllowed: minAchievable,
        maxAllowed: effectiveCeiling,
      });
      Object.assign(r, applied);
    }
  }

  return baseReports;
}
