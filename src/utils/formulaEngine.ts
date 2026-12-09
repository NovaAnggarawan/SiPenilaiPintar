import type {
  ClassAttendanceFormulaOverride,
  ComputedStudentReport,
  FormulaConfig,
  MaxRapotCapMode,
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
  modePembatasanRapotMaks: 'highest_formatif',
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

  const modeRaw =
    incoming.modePembatasanRapotMaks ?? base.modePembatasanRapotMaks ?? 'highest_formatif';
  const modePembatasanRapotMaks: MaxRapotCapMode =
    modeRaw === 'even_formatif'
      ? 'even_formatif'
      : modeRaw === 'even_all_tp'
      ? 'even_all_tp'
      : modeRaw === 'cap_rapot_only'
      ? 'cap_rapot_only'
      : 'highest_formatif';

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
    modePembatasanRapotMaks,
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
 * Hitung komponen TP (Praktek atau Formatif) untuk Versi 5 (80% Asli + 20% Absen).
 * Mengikuti Penyesuaian Rentang Praktek & Formatif:
 * - Jika 0/kosong -> nilaiMinimalKosongNol..nilaiMaksimalKosong (40..60) sesuai kehadiran
 * - Jika < batasNilaiRendah -> minNilaiNaikRendah..maxNilaiDiBawahBatas (70..78) sesuai kehadiran
 * - Jika < batasNilaiBawah -> 80% Asli + 20% Absen dijaga dalam [minNilaiNaikRendah .. maxNilaiDiBawahBatas]
 * - Jika >= batasNilaiBawah -> 80% Asli + 20% Absen
 */
export function calcTpComponentV5(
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
    | 'maxNilaiKehadiran'
  >
): number {
  const rawStored = resolveRawUploadedScore(rawScore);
  const minKosong = config.nilaiMinimalKosongNol ?? 40;
  const maxKosong = config.nilaiMaksimalKosong ?? 60;
  const batasRendah = config.batasNilaiRendah ?? 60;
  const minNaikRendah = config.minNilaiNaikRendah ?? 70;
  const batasBawah = config.batasNilaiBawah ?? 79;
  const maxBawah = config.maxNilaiDiBawahBatas ?? 78;
  const maxHadir = Math.max(1, config.maxNilaiKehadiran ?? 90);
  const attendanceRatio = clamp(nilaiKehadiranRaw / maxHadir, 0, 1);

  if (rawStored <= 0) {
    const filled = Math.round(minKosong + (maxKosong - minKosong) * attendanceRatio);
    return clamp(filled, minKosong, maxKosong);
  }

  const lowFloor = clamp(minNaikRendah, minKosong, maxBawah);

  if (rawStored < batasRendah) {
    const adjusted = Math.round(lowFloor + (maxBawah - lowFloor) * attendanceRatio);
    return clamp(adjusted, lowFloor, maxBawah);
  }

  if (rawStored < batasBawah) {
    const blended = Math.round(rawStored * 0.8 + nilaiKehadiranRaw * 0.2);
    return clamp(blended, lowFloor, maxBawah);
  }

  return clamp(Math.round(rawStored * 0.8 + nilaiKehadiranRaw * 0.2), 0, 100);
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

/**
 * Jika nilai rapot melebihi batas maksimal (maxNilaiRapot), turunkan komponen TP:
 * - 'highest_formatif': kurangi nilai Formatif tertinggi terlebih dahulu secara bertahap
 * - 'even_formatif': kurangi nilai Formatif di semua TP secara merata (-1 bergiliran)
 * - 'even_all_tp': kurangi Semua TP (Praktek dan Formatif) secara merata (-1 bergiliran)
 * - 'cap_rapot_only': kurangi Formatif tertinggi hanya bagi siswa yang melebihi batas
 * sampai nilai rapot <= maxNilaiRapot atau komponen mencapai 0.
 */
export function adjustFormativesForMaxRapot(params: {
  praktek: [number, number, number, number];
  formatif: [number, number, number, number];
  sas: number;
  wTP: number;
  wSAS: number;
  maxNilaiRapot: number;
  mode: MaxRapotCapMode;
}): {
  praktek: [number, number, number, number];
  formatif: [number, number, number, number];
  tps: [number, number, number, number];
  rataTp: number;
  rapotUnclamped: number;
  adjusted: boolean;
} {
  const { praktek, formatif, sas, wTP, wSAS, maxNilaiRapot, mode } = params;
  const p: [number, number, number, number] = [
    clamp(Math.round(praktek[0]), 0, 100),
    clamp(Math.round(praktek[1]), 0, 100),
    clamp(Math.round(praktek[2]), 0, 100),
    clamp(Math.round(praktek[3]), 0, 100),
  ];
  const f: [number, number, number, number] = [
    clamp(Math.round(formatif[0]), 0, 100),
    clamp(Math.round(formatif[1]), 0, 100),
    clamp(Math.round(formatif[2]), 0, 100),
    clamp(Math.round(formatif[3]), 0, 100),
  ];

  const evalState = () => {
    const tps: [number, number, number, number] = [
      Math.round((p[0] + f[0]) / 2),
      Math.round((p[1] + f[1]) / 2),
      Math.round((p[2] + f[2]) / 2),
      Math.round((p[3] + f[3]) / 2),
    ];
    const rataTp = Math.round((tps[0] + tps[1] + tps[2] + tps[3]) / 4);
    const rapotUnclamped = Math.round(rataTp * wTP + sas * wSAS);
    return { tps, rataTp, rapotUnclamped };
  };

  let state = evalState();
  if (state.rapotUnclamped <= maxNilaiRapot) {
    return { praktek: p, formatif: f, ...state, adjusted: false };
  }

  if (mode === 'even_all_tp') {
    const allSlots: { kind: 'p' | 'f'; tpIdx: 0 | 1 | 2 | 3 }[] = [
      { kind: 'p', tpIdx: 0 },
      { kind: 'f', tpIdx: 0 },
      { kind: 'p', tpIdx: 1 },
      { kind: 'f', tpIdx: 1 },
      { kind: 'p', tpIdx: 2 },
      { kind: 'f', tpIdx: 2 },
      { kind: 'p', tpIdx: 3 },
      { kind: 'f', tpIdx: 3 },
    ];
    const getSlotVal = (s: { kind: 'p' | 'f'; tpIdx: 0 | 1 | 2 | 3 }) =>
      s.kind === 'p' ? p[s.tpIdx] : f[s.tpIdx];

    while (state.rapotUnclamped > maxNilaiRapot) {
      const positiveSlots = allSlots.filter((s) => getSlotVal(s) > 0);
      if (positiveSlots.length === 0) break;
      const maxSlotVal = Math.max(...positiveSlots.map(getSlotVal));
      const candidates = positiveSlots
        .filter((s) => getSlotVal(s) === maxSlotVal)
        .sort((a, b) => {
          const dropsA = (p[a.tpIdx] + f[a.tpIdx]) % 2 === 1 ? 1 : 0;
          const dropsB = (p[b.tpIdx] + f[b.tpIdx]) % 2 === 1 ? 1 : 0;
          if (dropsB !== dropsA) return dropsB - dropsA;
          return state.tps[b.tpIdx] - state.tps[a.tpIdx];
        });
      if (candidates.length === 0) break;

      let changedInRound = false;
      for (const slot of candidates) {
        if (state.rapotUnclamped <= maxNilaiRapot) break;
        if (slot.kind === 'p' && p[slot.tpIdx] > 0) {
          p[slot.tpIdx] -= 1;
          changedInRound = true;
          state = evalState();
        } else if (slot.kind === 'f' && f[slot.tpIdx] > 0) {
          f[slot.tpIdx] -= 1;
          changedInRound = true;
          state = evalState();
        }
      }
      if (!changedInRound) break;
    }
  } else if (mode === 'even_formatif') {
    while (state.rapotUnclamped > maxNilaiRapot) {
      const candidates = [0, 1, 2, 3]
        .filter((i) => f[i] > 0)
        .sort((a, b) => {
          if (f[b] !== f[a]) return f[b] - f[a];
          const dropsA = (p[a] + f[a]) % 2 === 1 ? 1 : 0;
          const dropsB = (p[b] + f[b]) % 2 === 1 ? 1 : 0;
          if (dropsB !== dropsA) return dropsB - dropsA;
          return state.tps[b] - state.tps[a];
        });
      if (candidates.length === 0) break;

      let changedInRound = false;
      for (const idx of candidates) {
        if (state.rapotUnclamped <= maxNilaiRapot) break;
        if (f[idx] > 0) {
          f[idx] -= 1;
          changedInRound = true;
          state = evalState();
        }
      }
      if (!changedInRound) break;
    }
  } else {
    while (state.rapotUnclamped > maxNilaiRapot) {
      let bestIdx = -1;
      for (let i = 0; i < 4; i++) {
        if (f[i] <= 0) continue;
        if (bestIdx === -1) {
          bestIdx = i;
          continue;
        }
        if (f[i] > f[bestIdx]) {
          bestIdx = i;
        } else if (f[i] === f[bestIdx]) {
          const dropsI = (p[i] + f[i]) % 2 === 1 ? 1 : 0;
          const dropsBest = (p[bestIdx] + f[bestIdx]) % 2 === 1 ? 1 : 0;
          if (dropsI > dropsBest) {
            bestIdx = i;
          } else if (dropsI === dropsBest && state.tps[i] > state.tps[bestIdx]) {
            bestIdx = i;
          }
        }
      }
      if (bestIdx === -1) break;
      f[bestIdx] -= 1;
      state = evalState();
    }
  }

  return { praktek: p, formatif: f, ...state, adjusted: true };
}

/**
 * Mengurangi nilai komponen TP sejumlah `pointsToDeduct` poin sesuai mode
 * ('highest_formatif', 'even_formatif', atau 'even_all_tp') agar adil untuk seluruh siswa 1 kelas.
 */
export function deductFormatifPoints(params: {
  praktek: [number, number, number, number];
  formatif: [number, number, number, number];
  sas: number;
  wTP: number;
  wSAS: number;
  pointsToDeduct: number;
  mode: MaxRapotCapMode;
  minRapotFloor?: number;
  minSlotFloor?: number;
}): {
  praktek: [number, number, number, number];
  formatif: [number, number, number, number];
  tps: [number, number, number, number];
  rataTp: number;
  rapotUnclamped: number;
  deducted: number;
} {
  const { praktek, formatif, sas, wTP, wSAS, pointsToDeduct, mode, minRapotFloor, minSlotFloor } =
    params;
  const p: [number, number, number, number] = [
    clamp(Math.round(praktek[0]), 0, 100),
    clamp(Math.round(praktek[1]), 0, 100),
    clamp(Math.round(praktek[2]), 0, 100),
    clamp(Math.round(praktek[3]), 0, 100),
  ];
  const f: [number, number, number, number] = [
    clamp(Math.round(formatif[0]), 0, 100),
    clamp(Math.round(formatif[1]), 0, 100),
    clamp(Math.round(formatif[2]), 0, 100),
    clamp(Math.round(formatif[3]), 0, 100),
  ];

  const evalState = () => {
    const tps: [number, number, number, number] = [
      Math.round((p[0] + f[0]) / 2),
      Math.round((p[1] + f[1]) / 2),
      Math.round((p[2] + f[2]) / 2),
      Math.round((p[3] + f[3]) / 2),
    ];
    const rataTp = Math.round((tps[0] + tps[1] + tps[2] + tps[3]) / 4);
    const rapotUnclamped = Math.round(rataTp * wTP + sas * wSAS);
    return { tps, rataTp, rapotUnclamped };
  };

  let state = evalState();
  let remaining = Math.max(0, Math.round(pointsToDeduct));
  let deducted = 0;

  if (remaining <= 0 || (minRapotFloor !== undefined && state.rapotUnclamped <= minRapotFloor)) {
    return { praktek: p, formatif: f, ...state, deducted };
  }

  if (mode === 'even_all_tp') {
    const allSlots: { kind: 'p' | 'f'; tpIdx: 0 | 1 | 2 | 3 }[] = [
      { kind: 'p', tpIdx: 0 },
      { kind: 'f', tpIdx: 0 },
      { kind: 'p', tpIdx: 1 },
      { kind: 'f', tpIdx: 1 },
      { kind: 'p', tpIdx: 2 },
      { kind: 'f', tpIdx: 2 },
      { kind: 'p', tpIdx: 3 },
      { kind: 'f', tpIdx: 3 },
    ];
    const getSlotVal = (s: { kind: 'p' | 'f'; tpIdx: 0 | 1 | 2 | 3 }) =>
      s.kind === 'p' ? p[s.tpIdx] : f[s.tpIdx];

    while (remaining > 0 && (minRapotFloor === undefined || state.rapotUnclamped > minRapotFloor)) {
      const floor = minSlotFloor ?? 0;
      const aboveFloor = allSlots.filter((s) => getSlotVal(s) > floor);
      const pool = aboveFloor.length > 0 ? aboveFloor : allSlots.filter((s) => getSlotVal(s) > 0);
      if (pool.length === 0) break;
      const maxSlotVal = Math.max(...pool.map(getSlotVal));
      const candidates = pool
        .filter((s) => getSlotVal(s) === maxSlotVal)
        .sort((a, b) => {
          const dropsA = (p[a.tpIdx] + f[a.tpIdx]) % 2 === 1 ? 1 : 0;
          const dropsB = (p[b.tpIdx] + f[b.tpIdx]) % 2 === 1 ? 1 : 0;
          if (dropsB !== dropsA) return dropsB - dropsA;
          return state.tps[b.tpIdx] - state.tps[a.tpIdx];
        });
      if (candidates.length === 0) break;

      let changedInRound = false;
      for (const slot of candidates) {
        if (remaining <= 0) break;
        if (minRapotFloor !== undefined && state.rapotUnclamped <= minRapotFloor) break;
        if (slot.kind === 'p' && p[slot.tpIdx] > 0) {
          p[slot.tpIdx] -= 1;
          remaining -= 1;
          deducted += 1;
          changedInRound = true;
          state = evalState();
        } else if (slot.kind === 'f' && f[slot.tpIdx] > 0) {
          f[slot.tpIdx] -= 1;
          remaining -= 1;
          deducted += 1;
          changedInRound = true;
          state = evalState();
        }
      }
      if (!changedInRound) break;
    }
  } else if (mode === 'even_formatif') {
    while (remaining > 0 && (minRapotFloor === undefined || state.rapotUnclamped > minRapotFloor)) {
      const candidates = [0, 1, 2, 3]
        .filter((i) => f[i] > 0)
        .sort((a, b) => {
          if (f[b] !== f[a]) return f[b] - f[a];
          const dropsA = (p[a] + f[a]) % 2 === 1 ? 1 : 0;
          const dropsB = (p[b] + f[b]) % 2 === 1 ? 1 : 0;
          if (dropsB !== dropsA) return dropsB - dropsA;
          return state.tps[b] - state.tps[a];
        });
      if (candidates.length === 0) break;

      let changedInRound = false;
      for (const idx of candidates) {
        if (remaining <= 0) break;
        if (minRapotFloor !== undefined && state.rapotUnclamped <= minRapotFloor) break;
        if (f[idx] > 0) {
          f[idx] -= 1;
          remaining -= 1;
          deducted += 1;
          changedInRound = true;
          state = evalState();
        }
      }
      if (!changedInRound) break;
    }
  } else {
    while (remaining > 0 && (minRapotFloor === undefined || state.rapotUnclamped > minRapotFloor)) {
      let bestIdx = -1;
      for (let i = 0; i < 4; i++) {
        if (f[i] <= 0) continue;
        if (bestIdx === -1) {
          bestIdx = i;
          continue;
        }
        if (f[i] > f[bestIdx]) {
          bestIdx = i;
        } else if (f[i] === f[bestIdx]) {
          const dropsI = (p[i] + f[i]) % 2 === 1 ? 1 : 0;
          const dropsBest = (p[bestIdx] + f[bestIdx]) % 2 === 1 ? 1 : 0;
          if (dropsI > dropsBest) {
            bestIdx = i;
          } else if (dropsI === dropsBest && state.tps[i] > state.tps[bestIdx]) {
            bestIdx = i;
          }
        }
      }
      if (bestIdx === -1) break;
      f[bestIdx] -= 1;
      remaining -= 1;
      deducted += 1;
      state = evalState();
    }
  }

  return { praktek: p, formatif: f, ...state, deducted };
}

/**
 * Penyesuaian komponen Versi 6:
 * Nilai Rapot = (Rata2 TP × 50%) + (Nilai SAS × 30%) + (Nilai Kehadiran × 20%).
 * Ketika nilai melebihi batas maksimal (atau saat penyesuaian kelas sejumlah `unitsToDeduct`),
 * kurangi penilaian yang nilainya paling tinggi dari ke-3 komponen tersebut (Rata2 TP, SAS, Nilai Kehadiran).
 */
export function adjustV6ComponentsForMaxRapot(params: {
  praktek: [number, number, number, number];
  formatif: [number, number, number, number];
  sas: number;
  kehadiran: number;
  maxNilaiRapot?: number;
  unitsToDeduct?: number;
  minRapotFloor?: number;
}): {
  praktek: [number, number, number, number];
  formatif: [number, number, number, number];
  tps: [number, number, number, number];
  rataTp: number;
  sas: number;
  kehadiran: number;
  rapotUnclamped: number;
  unitsDeducted: number;
} {
  const { praktek, formatif, sas, kehadiran, maxNilaiRapot, unitsToDeduct, minRapotFloor } = params;
  const p: [number, number, number, number] = [
    clamp(Math.round(praktek[0]), 0, 100),
    clamp(Math.round(praktek[1]), 0, 100),
    clamp(Math.round(praktek[2]), 0, 100),
    clamp(Math.round(praktek[3]), 0, 100),
  ];
  const f: [number, number, number, number] = [
    clamp(Math.round(formatif[0]), 0, 100),
    clamp(Math.round(formatif[1]), 0, 100),
    clamp(Math.round(formatif[2]), 0, 100),
    clamp(Math.round(formatif[3]), 0, 100),
  ];
  let sasCur = clamp(Math.round(sas), 0, 100);
  let hadirCur = clamp(Math.round(kehadiran), 0, 100);

  const evalState = () => {
    const tps: [number, number, number, number] = [
      Math.round((p[0] + f[0]) / 2),
      Math.round((p[1] + f[1]) / 2),
      Math.round((p[2] + f[2]) / 2),
      Math.round((p[3] + f[3]) / 2),
    ];
    const rataTp = Math.round((tps[0] + tps[1] + tps[2] + tps[3]) / 4);
    const rapotUnclamped = Math.round(rataTp * 0.5 + sasCur * 0.3 + hadirCur * 0.2);
    return { tps, rataTp, rapotUnclamped };
  };

  let state = evalState();
  let unitsDeducted = 0;

  const decrementRataTpByOne = (): boolean => {
    const startRata = state.rataTp;
    if (startRata <= 0) return false;
    const allSlots: { kind: 'p' | 'f'; tpIdx: 0 | 1 | 2 | 3 }[] = [
      { kind: 'p', tpIdx: 0 },
      { kind: 'f', tpIdx: 0 },
      { kind: 'p', tpIdx: 1 },
      { kind: 'f', tpIdx: 1 },
      { kind: 'p', tpIdx: 2 },
      { kind: 'f', tpIdx: 2 },
      { kind: 'p', tpIdx: 3 },
      { kind: 'f', tpIdx: 3 },
    ];
    const getSlotVal = (s: { kind: 'p' | 'f'; tpIdx: 0 | 1 | 2 | 3 }) =>
      s.kind === 'p' ? p[s.tpIdx] : f[s.tpIdx];

    let guard = 0;
    while (state.rataTp >= startRata && guard < 16) {
      guard += 1;
      const positiveSlots = allSlots.filter((s) => getSlotVal(s) > 0);
      if (positiveSlots.length === 0) break;
      const maxSlotVal = Math.max(...positiveSlots.map(getSlotVal));
      const candidates = positiveSlots
        .filter((s) => getSlotVal(s) === maxSlotVal)
        .sort((a, b) => {
          const dropsA = (p[a.tpIdx] + f[a.tpIdx]) % 2 === 1 ? 1 : 0;
          const dropsB = (p[b.tpIdx] + f[b.tpIdx]) % 2 === 1 ? 1 : 0;
          if (dropsB !== dropsA) return dropsB - dropsA;
          return state.tps[b.tpIdx] - state.tps[a.tpIdx];
        });
      let changed = false;
      for (const slot of candidates) {
        if (state.rataTp < startRata) break;
        if (slot.kind === 'p' && p[slot.tpIdx] > 0) {
          p[slot.tpIdx] -= 1;
          changed = true;
          state = evalState();
        } else if (slot.kind === 'f' && f[slot.tpIdx] > 0) {
          f[slot.tpIdx] -= 1;
          changed = true;
          state = evalState();
        }
      }
      if (!changed) break;
    }
    return state.rataTp < startRata;
  };

  const shouldContinue = () => {
    if (unitsToDeduct !== undefined) {
      return (
        unitsDeducted < unitsToDeduct &&
        (minRapotFloor === undefined || state.rapotUnclamped > minRapotFloor)
      );
    }
    return maxNilaiRapot !== undefined && state.rapotUnclamped > maxNilaiRapot;
  };

  while (shouldContinue()) {
    const maxComp = Math.max(state.rataTp, sasCur, hadirCur);
    if (maxComp <= 0) break;

    let changedInRound = false;
    if (state.rataTp === maxComp && shouldContinue()) {
      if (decrementRataTpByOne()) {
        unitsDeducted += 1;
        changedInRound = true;
      }
    }
    if (sasCur === maxComp && sasCur > 0 && shouldContinue()) {
      sasCur -= 1;
      unitsDeducted += 1;
      changedInRound = true;
      state = evalState();
    }
    if (hadirCur === maxComp && hadirCur > 0 && shouldContinue()) {
      hadirCur -= 1;
      unitsDeducted += 1;
      changedInRound = true;
      state = evalState();
    }
    if (!changedInRound) break;
  }

  return {
    praktek: p,
    formatif: f,
    ...state,
    sas: sasCur,
    kehadiran: hadirCur,
    unitsDeducted,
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

  // Versi 1: jika rapot > maxNilaiRapot, turunkan komponen TP sesuai mode pembatasan
  const cappedV1 = adjustFormativesForMaxRapot({
    praktek: [t1.praktekHadir, t2.praktekHadir, t3.praktekHadir, t4.praktekHadir],
    formatif: [t1.formatifHadir, t2.formatifHadir, t3.formatifHadir, t4.formatifHadir],
    sas: sasResolved,
    wTP,
    wSAS,
    maxNilaiRapot: safeConfig.maxNilaiRapot,
    mode: safeConfig.modePembatasanRapotMaks,
  });
  const p1Hadir = cappedV1.praktek[0];
  const p2Hadir = cappedV1.praktek[1];
  const p3Hadir = cappedV1.praktek[2];
  const p4Hadir = cappedV1.praktek[3];
  const f1Hadir = cappedV1.formatif[0];
  const f2Hadir = cappedV1.formatif[1];
  const f3Hadir = cappedV1.formatif[2];
  const f4Hadir = cappedV1.formatif[3];
  const tp1 = cappedV1.tps[0];
  const tp2 = cappedV1.tps[1];
  const tp3 = cappedV1.tps[2];
  const tp4 = cappedV1.tps[3];
  const rataRataTp = cappedV1.rataTp;

  const nilaiAkademikMurni = Math.round(rawTpAvg * wTP + sasResolved * wSAS);

  const kontribusiTP = Math.round(rataRataTp * wTP);
  const kontribusiSAS = Math.round(sasResolved * wSAS);
  const nilaiRapotSebelumClamp = cappedV1.rapotUnclamped;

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

  const p1AutoBaseRaw = fillUploadForAuto(t1.praktekResolved);
  const f1AutoBaseRaw = fillUploadForAuto(t1.formatifResolved);
  const p2AutoBaseRaw = fillUploadForAuto(t2.praktekResolved);
  const f2AutoBaseRaw = fillUploadForAuto(t2.formatifResolved);
  const p3AutoBaseRaw = fillUploadForAuto(t3.praktekResolved);
  const f3AutoBaseRaw = fillUploadForAuto(t3.formatifResolved);
  const p4AutoBaseRaw = fillUploadForAuto(t4.praktekResolved);
  const f4AutoBaseRaw = fillUploadForAuto(t4.formatifResolved);
  // Versi 3: Nilai SAS tetap murni sesuai nilai asli yang diupload (tidak diubah)
  const sasAutoBase = nilaiSasAsli;

  const cappedAutoBase = adjustFormativesForMaxRapot({
    praktek: [p1AutoBaseRaw, p2AutoBaseRaw, p3AutoBaseRaw, p4AutoBaseRaw],
    formatif: [f1AutoBaseRaw, f2AutoBaseRaw, f3AutoBaseRaw, f4AutoBaseRaw],
    sas: sasAutoBase,
    wTP,
    wSAS,
    maxNilaiRapot: safeConfig.maxNilaiRapot,
    mode: safeConfig.modePembatasanRapotMaks,
  });
  const p1AutoBase = cappedAutoBase.praktek[0];
  const p2AutoBase = cappedAutoBase.praktek[1];
  const p3AutoBase = cappedAutoBase.praktek[2];
  const p4AutoBase = cappedAutoBase.praktek[3];
  const f1AutoBase = cappedAutoBase.formatif[0];
  const f2AutoBase = cappedAutoBase.formatif[1];
  const f3AutoBase = cappedAutoBase.formatif[2];
  const f4AutoBase = cappedAutoBase.formatif[3];
  const tp1AutoBase = cappedAutoBase.tps[0];
  const tp2AutoBase = cappedAutoBase.tps[1];
  const tp3AutoBase = cappedAutoBase.tps[2];
  const tp4AutoBase = cappedAutoBase.tps[3];
  const rataTpAutoBase = cappedAutoBase.rataTp;
  const kontribusiTpAutoBase = Math.round(rataTpAutoBase * wTP);
  const kontribusiSasAutoBase = Math.round(sasAutoBase * wSAS);
  const rapotAutoBaseUnclamped = cappedAutoBase.rapotUnclamped;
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
  const p1RawWRaw = mulAtt(t1.praktekResolved);
  const f1RawWRaw = mulAtt(t1.formatifResolved);
  const p2RawWRaw = mulAtt(t2.praktekResolved);
  const f2RawWRaw = mulAtt(t2.formatifResolved);
  const p3RawWRaw = mulAtt(t3.praktekResolved);
  const f3RawWRaw = mulAtt(t3.formatifResolved);
  const p4RawWRaw = mulAtt(t4.praktekResolved);
  const f4RawWRaw = mulAtt(t4.formatifResolved);

  const nilaiSasRawW = nilaiSasAsli;
  const cappedV4 = adjustFormativesForMaxRapot({
    praktek: [p1RawWRaw, p2RawWRaw, p3RawWRaw, p4RawWRaw],
    formatif: [f1RawWRaw, f2RawWRaw, f3RawWRaw, f4RawWRaw],
    sas: nilaiSasRawW,
    wTP,
    wSAS,
    maxNilaiRapot: safeConfig.maxNilaiRapot,
    mode: safeConfig.modePembatasanRapotMaks,
  });
  const p1RawW = cappedV4.praktek[0];
  const p2RawW = cappedV4.praktek[1];
  const p3RawW = cappedV4.praktek[2];
  const p4RawW = cappedV4.praktek[3];
  const f1RawW = cappedV4.formatif[0];
  const f2RawW = cappedV4.formatif[1];
  const f3RawW = cappedV4.formatif[2];
  const f4RawW = cappedV4.formatif[3];
  const tp1RawW = cappedV4.tps[0];
  const tp2RawW = cappedV4.tps[1];
  const tp3RawW = cappedV4.tps[2];
  const tp4RawW = cappedV4.tps[3];
  const rataTpRawW = cappedV4.rataTp;
  const kontribusiTpRawW = Math.round(rataTpRawW * wTP);
  const kontribusiSasRawW = Math.round(nilaiSasRawW * wSAS);
  const rapotRawWUnclamped = cappedV4.rapotUnclamped;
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

  // Versi 5: Nilai Asli TP (Praktek & Formatif) × 80% + Nilai Absen × 20% (jika 0/kosong -> rentang nilai 0 Min–Maks);
  // Nilai Rapot = (Rata2 TP keseluruhan × 60%) + (Nilai SAS × 40%), dibatasi [minNilaiRapot .. maxNilaiRapot]
  const p1V5Raw = calcTpComponentV5(t1.praktekResolved, nilaiKehadiranRaw, safeConfig);
  const f1V5Raw = calcTpComponentV5(t1.formatifResolved, nilaiKehadiranRaw, safeConfig);
  const p2V5Raw = calcTpComponentV5(t2.praktekResolved, nilaiKehadiranRaw, safeConfig);
  const f2V5Raw = calcTpComponentV5(t2.formatifResolved, nilaiKehadiranRaw, safeConfig);
  const p3V5Raw = calcTpComponentV5(t3.praktekResolved, nilaiKehadiranRaw, safeConfig);
  const f3V5Raw = calcTpComponentV5(t3.formatifResolved, nilaiKehadiranRaw, safeConfig);
  const p4V5Raw = calcTpComponentV5(t4.praktekResolved, nilaiKehadiranRaw, safeConfig);
  const f4V5Raw = calcTpComponentV5(t4.formatifResolved, nilaiKehadiranRaw, safeConfig);

  const nilaiSasV5 = nilaiSasAsli;
  const cappedV5 = adjustFormativesForMaxRapot({
    praktek: [p1V5Raw, p2V5Raw, p3V5Raw, p4V5Raw],
    formatif: [f1V5Raw, f2V5Raw, f3V5Raw, f4V5Raw],
    sas: nilaiSasV5,
    wTP: 0.6,
    wSAS: 0.4,
    maxNilaiRapot: safeConfig.maxNilaiRapot,
    mode: safeConfig.modePembatasanRapotMaks,
  });
  const p1V5 = cappedV5.praktek[0];
  const p2V5 = cappedV5.praktek[1];
  const p3V5 = cappedV5.praktek[2];
  const p4V5 = cappedV5.praktek[3];
  const f1V5 = cappedV5.formatif[0];
  const f2V5 = cappedV5.formatif[1];
  const f3V5 = cappedV5.formatif[2];
  const f4V5 = cappedV5.formatif[3];
  const tp1V5 = cappedV5.tps[0];
  const tp2V5 = cappedV5.tps[1];
  const tp3V5 = cappedV5.tps[2];
  const tp4V5 = cappedV5.tps[3];
  const rataTpV5 = cappedV5.rataTp;
  const kontribusiTpV5 = Math.round(rataTpV5 * 0.6);
  const kontribusiSasV5 = Math.round(nilaiSasV5 * 0.4);
  const rapotV5Unclamped = cappedV5.rapotUnclamped;
  const rapotV5 = Math.round(
    clamp(rapotV5Unclamped, safeConfig.minNilaiRapot, safeConfig.maxNilaiRapot)
  );
  const ketercapaianTpV5 = computeTpAchievement(tp1V5, tp2V5, tp3V5, tp4V5, nilaiSasV5);

  // Versi 6: Semua nilai asli + nilai kehadiran,
  // Rapot = (Rata2 TP × 50%) + (Nilai SAS × 30%) + (Nilai Kehadiran × 20%), dibatasi [minNilaiRapot .. maxNilaiRapot].
  // Jika melebihi maxNilaiRapot, kurangi nilai tertinggi di antara 3 penilaian tersebut (Rata2 TP, SAS, Nilai Kehadiran).
  const praktekPreCapV6: [number, number, number, number] = [
    t1.praktekResolved,
    t2.praktekResolved,
    t3.praktekResolved,
    t4.praktekResolved,
  ];
  const formatifPreCapV6: [number, number, number, number] = [
    t1.formatifResolved,
    t2.formatifResolved,
    t3.formatifResolved,
    t4.formatifResolved,
  ];
  const sasPreCapV6 = nilaiSasAsli;
  const kehadiranPreCapV6 = nilaiKehadiran;
  const cappedV6 = adjustV6ComponentsForMaxRapot({
    praktek: praktekPreCapV6,
    formatif: formatifPreCapV6,
    sas: sasPreCapV6,
    kehadiran: kehadiranPreCapV6,
    maxNilaiRapot: safeConfig.maxNilaiRapot,
  });
  const p1V6 = cappedV6.praktek[0];
  const p2V6 = cappedV6.praktek[1];
  const p3V6 = cappedV6.praktek[2];
  const p4V6 = cappedV6.praktek[3];
  const f1V6 = cappedV6.formatif[0];
  const f2V6 = cappedV6.formatif[1];
  const f3V6 = cappedV6.formatif[2];
  const f4V6 = cappedV6.formatif[3];
  const tp1V6 = cappedV6.tps[0];
  const tp2V6 = cappedV6.tps[1];
  const tp3V6 = cappedV6.tps[2];
  const tp4V6 = cappedV6.tps[3];
  const rataTpV6 = cappedV6.rataTp;
  const nilaiSasV6 = cappedV6.sas;
  const nilaiKehadiranV6 = cappedV6.kehadiran;
  const kontribusiTpV6 = Math.round(rataTpV6 * 0.5);
  const kontribusiSasV6 = Math.round(nilaiSasV6 * 0.3);
  const kontribusiKehadiranV6 = Math.round(nilaiKehadiranV6 * 0.2);
  const rapotV6Unclamped = cappedV6.rapotUnclamped;
  const rapotV6 = Math.round(
    clamp(rapotV6Unclamped, safeConfig.minNilaiRapot, safeConfig.maxNilaiRapot)
  );
  const ketercapaianTpV6 = computeTpAchievement(tp1V6, tp2V6, tp3V6, tp4V6, nilaiSasV6);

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
    tp1PraktekHadir: p1Hadir,
    tp1FormatifHadir: f1Hadir,
    tp2PraktekHadir: p2Hadir,
    tp2FormatifHadir: f2Hadir,
    tp3PraktekHadir: p3Hadir,
    tp3FormatifHadir: f3Hadir,
    tp4PraktekHadir: p4Hadir,
    tp4FormatifHadir: f4Hadir,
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
    tp1PraktekV6: p1V6,
    tp1FormatifV6: f1V6,
    tp2PraktekV6: p2V6,
    tp2FormatifV6: f2V6,
    tp3PraktekV6: p3V6,
    tp3FormatifV6: f3V6,
    tp4PraktekV6: p4V6,
    tp4FormatifV6: f4V6,
    tp1V6,
    tp2V6,
    tp3V6,
    tp4V6,
    rataRataTpV6: rataTpV6,
    nilaiSasV6,
    nilaiKehadiranV6,
    kontribusiTpV6,
    kontribusiSasV6,
    kontribusiKehadiranV6,
    nilaiRapotV6SebelumClamp: rapotV6Unclamped,
    nilaiRapotV6: rapotV6,
    selisihV6: rapotV6 - nilaiRapotAsli,
    ketercapaianTpV6,
    tierLabel,
    kategoriKehadiran,
    ketercapaianTp,
    praktekPreCapV1: [t1.praktekHadir, t2.praktekHadir, t3.praktekHadir, t4.praktekHadir],
    praktekPreCapV4: [p1RawWRaw, p2RawWRaw, p3RawWRaw, p4RawWRaw],
    praktekPreCapV5: [p1V5Raw, p2V5Raw, p3V5Raw, p4V5Raw],
    praktekPreCapV6,
    formatifPreCapV1: [t1.formatifHadir, t2.formatifHadir, t3.formatifHadir, t4.formatifHadir],
    formatifPreCapV4: [f1RawWRaw, f2RawWRaw, f3RawWRaw, f4RawWRaw],
    formatifPreCapV5: [f1V5Raw, f2V5Raw, f3V5Raw, f4V5Raw],
    formatifPreCapV6,
    sasPreCapV6,
    kehadiranPreCapV6,
    formatifCapDropV1:
      t1.praktekHadir +
      t2.praktekHadir +
      t3.praktekHadir +
      t4.praktekHadir +
      t1.formatifHadir +
      t2.formatifHadir +
      t3.formatifHadir +
      t4.formatifHadir -
      (p1Hadir + p2Hadir + p3Hadir + p4Hadir + f1Hadir + f2Hadir + f3Hadir + f4Hadir),
    formatifCapDropV3:
      p1AutoBaseRaw +
      p2AutoBaseRaw +
      p3AutoBaseRaw +
      p4AutoBaseRaw +
      f1AutoBaseRaw +
      f2AutoBaseRaw +
      f3AutoBaseRaw +
      f4AutoBaseRaw -
      (p1AutoBase +
        p2AutoBase +
        p3AutoBase +
        p4AutoBase +
        f1AutoBase +
        f2AutoBase +
        f3AutoBase +
        f4AutoBase),
    formatifCapDropV4:
      p1RawWRaw +
      p2RawWRaw +
      p3RawWRaw +
      p4RawWRaw +
      f1RawWRaw +
      f2RawWRaw +
      f3RawWRaw +
      f4RawWRaw -
      (p1RawW + p2RawW + p3RawW + p4RawW + f1RawW + f2RawW + f3RawW + f4RawW),
    formatifCapDropV5:
      p1V5Raw +
      p2V5Raw +
      p3V5Raw +
      p4V5Raw +
      f1V5Raw +
      f2V5Raw +
      f3V5Raw +
      f4V5Raw -
      (p1V5 + p2V5 + p3V5 + p4V5 + f1V5 + f2V5 + f3V5 + f4V5),
    capDropV6: cappedV6.unitsDeducted,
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
  let best = picked.bestCandidate;
  const preCapAutoPraktek: [number, number, number, number] = [
    best.p1,
    best.p2,
    best.p3,
    best.p4,
  ];
  const preCapAutoFormatifs: [number, number, number, number] = [
    best.f1,
    best.f2,
    best.f3,
    best.f4,
  ];
  let formatifCapDropV3 = 0;
  const effectiveMaxCap =
    constraints?.maxAllowed !== undefined
      ? Math.min(maxBound, constraints.maxAllowed)
      : maxBound;
  if (best.unclamped > effectiveMaxCap) {
    const cappedAuto = adjustFormativesForMaxRapot({
      praktek: preCapAutoPraktek,
      formatif: preCapAutoFormatifs,
      sas: best.sas,
      wTP,
      wSAS,
      maxNilaiRapot: effectiveMaxCap,
      mode: safeCfg.modePembatasanRapotMaks,
    });
    const nextRapot = Math.round(clamp(cappedAuto.rapotUnclamped, minBound, maxBound));
    if (constraints?.minAllowed === undefined || nextRapot >= constraints.minAllowed) {
      formatifCapDropV3 =
        preCapAutoPraktek[0] +
        preCapAutoPraktek[1] +
        preCapAutoPraktek[2] +
        preCapAutoPraktek[3] +
        preCapAutoFormatifs[0] +
        preCapAutoFormatifs[1] +
        preCapAutoFormatifs[2] +
        preCapAutoFormatifs[3] -
        (cappedAuto.praktek[0] +
          cappedAuto.praktek[1] +
          cappedAuto.praktek[2] +
          cappedAuto.praktek[3] +
          cappedAuto.formatif[0] +
          cappedAuto.formatif[1] +
          cappedAuto.formatif[2] +
          cappedAuto.formatif[3]);
      best = {
        ...best,
        p1: cappedAuto.praktek[0],
        p2: cappedAuto.praktek[1],
        p3: cappedAuto.praktek[2],
        p4: cappedAuto.praktek[3],
        f1: cappedAuto.formatif[0],
        f2: cappedAuto.formatif[1],
        f3: cappedAuto.formatif[2],
        f4: cappedAuto.formatif[3],
        tp1: cappedAuto.tps[0],
        tp2: cappedAuto.tps[1],
        tp3: cappedAuto.tps[2],
        tp4: cappedAuto.tps[3],
        rataTp: cappedAuto.rataTp,
        unclamped: cappedAuto.rapotUnclamped,
        rapot: nextRapot,
      };
    }
  }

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
    formatifCapDropV3,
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

  // 3) Penyesuaian Adil 1 Kelas:
  // Jika mode bukan 'cap_rapot_only' dan ada siswa di suatu kelas yang nilai komponennya diturunkan
  // karena nilai rapot melebihi maxNilaiRapot, maka seluruh siswa di kelas tersebut juga diturunkan agar adil
  // dan tidak ada nilai yang sama/tertinggal. Khusus mode 'even_all_tp', penurunan tidak memotong ganda
  // selisih yang sudah terjadi akibat absensi dan menjaga batas bawah komponen agar nilainya tidak terlalu kecil.
  if (safeGlobal.modePembatasanRapotMaks !== 'cap_rapot_only') {
    const reportsByClass = new Map<string, ComputedStudentReport[]>();
    for (const r of baseReports) {
      const classKey = (r.kelas || '').trim().toLowerCase();
      const bucket = reportsByClass.get(classKey) ?? [];
      bucket.push(r);
      reportsByClass.set(classKey, bucket);
    }

    for (const classReports of reportsByClass.values()) {
      if (classReports.length <= 1) continue;

    // Versi 1
    const maxDropV1 = Math.max(0, ...classReports.map((r) => r.formatifCapDropV1));
    if (maxDropV1 > 0) {
      for (const r of classReports) {
        if (r.formatifCapDropV1 >= maxDropV1) continue;
        const safeCfg = resolveEffectiveFormulaForClass(config, r.kelas).config;
        const totalW = Math.max(1, safeCfg.bobotTP + safeCfg.bobotSAS);
        const wTP = safeCfg.bobotTP / totalW;
        const wSAS = safeCfg.bobotSAS / totalW;

        let pointsToDeductV1 = maxDropV1;
        if (safeCfg.modePembatasanRapotMaks === 'even_all_tp') {
          const rawSlots = [
            r.tp1Praktek,
            r.tp1Formatif,
            r.tp2Praktek,
            r.tp2Formatif,
            r.tp3Praktek,
            r.tp3Formatif,
            r.tp4Praktek,
            r.tp4Formatif,
          ];
          const fullAttSumV1 = rawSlots.reduce(
            (acc, val) =>
              acc + adjustPraktekOrFormatifWithAttendance(val, safeCfg.maxNilaiKehadiran, safeCfg).adjusted,
            0
          );
          const preCapSumV1 =
            r.praktekPreCapV1.reduce((a, b) => a + b, 0) +
            r.formatifPreCapV1.reduce((a, b) => a + b, 0);
          const attDropV1 = Math.max(0, fullAttSumV1 - preCapSumV1);
          const minFairDropV1 = Math.min(maxDropV1, 8);
          pointsToDeductV1 = Math.max(
            r.formatifCapDropV1,
            Math.max(minFairDropV1, maxDropV1 - Math.round(attDropV1 * 0.5))
          );
        }

        const adj = deductFormatifPoints({
          praktek: r.praktekPreCapV1,
          formatif: r.formatifPreCapV1,
          sas: r.nilaiSas,
          wTP,
          wSAS,
          pointsToDeduct: pointsToDeductV1,
          mode: safeCfg.modePembatasanRapotMaks,
          minRapotFloor: safeCfg.minNilaiRapot,
          minSlotFloor:
            safeCfg.modePembatasanRapotMaks === 'even_all_tp'
              ? safeCfg.nilaiMinimalKosongNol
              : undefined,
        });

        r.tp1PraktekHadir = adj.praktek[0];
        r.tp2PraktekHadir = adj.praktek[1];
        r.tp3PraktekHadir = adj.praktek[2];
        r.tp4PraktekHadir = adj.praktek[3];
        r.tp1FormatifHadir = adj.formatif[0];
        r.tp2FormatifHadir = adj.formatif[1];
        r.tp3FormatifHadir = adj.formatif[2];
        r.tp4FormatifHadir = adj.formatif[3];
        r.tp1 = adj.tps[0];
        r.tp2 = adj.tps[1];
        r.tp3 = adj.tps[2];
        r.tp4 = adj.tps[3];
        r.rataRataTp = adj.rataTp;
        r.kontribusiTP = Math.round(adj.rataTp * wTP);
        r.nilaiRapotSebelumClamp = adj.rapotUnclamped;
        r.nilaiRapot = Math.round(
          clamp(adj.rapotUnclamped, safeCfg.minNilaiRapot, safeCfg.maxNilaiRapot)
        );
        r.selisihKonversi = r.nilaiRapot - r.nilaiAkademikMurni;
        r.ketercapaianTp = computeTpAchievement(r.tp1, r.tp2, r.tp3, r.tp4, r.nilaiSas);
        r.formatifCapDropV1 = adj.deducted;
      }
    }

    // Versi 3 (tetap menjaga siswa 100% hadir > siswa <=99% hadir di kelas yang sama)
    const maxDropV3 = Math.max(0, ...classReports.map((r) => r.formatifCapDropV3));
    if (maxDropV3 > 0) {
      const classNonFull = classReports.filter((r) => !isFullAttendance(r));
      const classFull = classReports.filter(isFullAttendance);

      for (const r of classNonFull) {
        if (r.formatifCapDropV3 >= maxDropV3) continue;
        const safeCfg = resolveEffectiveFormulaForClass(config, r.kelas).config;
        const totalW = Math.max(1, safeCfg.bobotTP + safeCfg.bobotSAS);
        const wTP = safeCfg.bobotTP / totalW;
        const wSAS = safeCfg.bobotSAS / totalW;
        const remainingV3 = maxDropV3 - r.formatifCapDropV3;
        let needed = remainingV3;
        if (safeCfg.modePembatasanRapotMaks === 'even_all_tp') {
          const base = baseMap.get(r.id);
          const baseSum = base
            ? base.p1 + base.f1 + base.p2 + base.f2 + base.p3 + base.f3 + base.p4 + base.f4
            : 0;
          const curSum =
            r.tp1PraktekAuto +
            r.tp1FormatifAuto +
            r.tp2PraktekAuto +
            r.tp2FormatifAuto +
            r.tp3PraktekAuto +
            r.tp3FormatifAuto +
            r.tp4PraktekAuto +
            r.tp4FormatifAuto;
          const attDropV3 = Math.max(0, baseSum - curSum - r.formatifCapDropV3);
          const minFairExtraV3 = Math.min(remainingV3, 8);
          needed = Math.max(minFairExtraV3, remainingV3 - Math.round(attDropV3 * 0.5));
        }

        const adj = deductFormatifPoints({
          praktek: [r.tp1PraktekAuto, r.tp2PraktekAuto, r.tp3PraktekAuto, r.tp4PraktekAuto],
          formatif: [r.tp1FormatifAuto, r.tp2FormatifAuto, r.tp3FormatifAuto, r.tp4FormatifAuto],
          sas: r.nilaiSasAuto,
          wTP,
          wSAS,
          pointsToDeduct: needed,
          mode: safeCfg.modePembatasanRapotMaks,
          minRapotFloor: safeCfg.minNilaiRapot,
          minSlotFloor:
            safeCfg.modePembatasanRapotMaks === 'even_all_tp'
              ? safeCfg.nilaiMinimalKosongNol
              : undefined,
        });

        r.tp1PraktekAuto = adj.praktek[0];
        r.tp2PraktekAuto = adj.praktek[1];
        r.tp3PraktekAuto = adj.praktek[2];
        r.tp4PraktekAuto = adj.praktek[3];
        r.tp1FormatifAuto = adj.formatif[0];
        r.tp2FormatifAuto = adj.formatif[1];
        r.tp3FormatifAuto = adj.formatif[2];
        r.tp4FormatifAuto = adj.formatif[3];
        r.tp1Auto = adj.tps[0];
        r.tp2Auto = adj.tps[1];
        r.tp3Auto = adj.tps[2];
        r.tp4Auto = adj.tps[3];
        r.rataRataTpAuto = adj.rataTp;
        r.kontribusiTpAuto = Math.round(adj.rataTp * wTP);
        r.nilaiRapotAutoSebelumClamp = adj.rapotUnclamped;
        r.nilaiRapotAuto = Math.round(
          clamp(adj.rapotUnclamped, safeCfg.minNilaiRapot, safeCfg.maxNilaiRapot)
        );
        r.selisihAuto = r.nilaiRapotAuto - r.nilaiRapotAsli;
        r.ketercapaianTpAuto = computeTpAchievement(
          r.tp1Auto,
          r.tp2Auto,
          r.tp3Auto,
          r.tp4Auto,
          r.nilaiSasAuto
        );
        r.formatifCapDropV3 += adj.deducted;
      }

      const maxNonFullAfter =
        classNonFull.length > 0
          ? Math.max(...classNonFull.map((r) => r.nilaiRapotAuto))
          : minBound - 1;

      for (const r of classFull) {
        if (r.formatifCapDropV3 >= maxDropV3) continue;
        const safeCfg = resolveEffectiveFormulaForClass(config, r.kelas).config;
        const totalW = Math.max(1, safeCfg.bobotTP + safeCfg.bobotSAS);
        const wTP = safeCfg.bobotTP / totalW;
        const wSAS = safeCfg.bobotSAS / totalW;
        const needed = maxDropV3 - r.formatifCapDropV3;
        const floor100 =
          classNonFull.length > 0
            ? Math.max(safeCfg.minNilaiRapot, maxNonFullAfter + 1)
            : safeCfg.minNilaiRapot;

        const adj = deductFormatifPoints({
          praktek: [r.tp1PraktekAuto, r.tp2PraktekAuto, r.tp3PraktekAuto, r.tp4PraktekAuto],
          formatif: [r.tp1FormatifAuto, r.tp2FormatifAuto, r.tp3FormatifAuto, r.tp4FormatifAuto],
          sas: r.nilaiSasAuto,
          wTP,
          wSAS,
          pointsToDeduct: needed,
          mode: safeCfg.modePembatasanRapotMaks,
          minRapotFloor: floor100,
        });

        r.tp1PraktekAuto = adj.praktek[0];
        r.tp2PraktekAuto = adj.praktek[1];
        r.tp3PraktekAuto = adj.praktek[2];
        r.tp4PraktekAuto = adj.praktek[3];
        r.tp1FormatifAuto = adj.formatif[0];
        r.tp2FormatifAuto = adj.formatif[1];
        r.tp3FormatifAuto = adj.formatif[2];
        r.tp4FormatifAuto = adj.formatif[3];
        r.tp1Auto = adj.tps[0];
        r.tp2Auto = adj.tps[1];
        r.tp3Auto = adj.tps[2];
        r.tp4Auto = adj.tps[3];
        r.rataRataTpAuto = adj.rataTp;
        r.kontribusiTpAuto = Math.round(adj.rataTp * wTP);
        r.nilaiRapotAutoSebelumClamp = adj.rapotUnclamped;
        r.nilaiRapotAuto = Math.round(
          clamp(adj.rapotUnclamped, safeCfg.minNilaiRapot, safeCfg.maxNilaiRapot)
        );
        r.selisihAuto = r.nilaiRapotAuto - r.nilaiRapotAsli;
        r.ketercapaianTpAuto = computeTpAchievement(
          r.tp1Auto,
          r.tp2Auto,
          r.tp3Auto,
          r.tp4Auto,
          r.nilaiSasAuto
        );
        r.formatifCapDropV3 += adj.deducted;
      }
    }

    // Versi 4
    const maxDropV4 = Math.max(0, ...classReports.map((r) => r.formatifCapDropV4));
    if (maxDropV4 > 0) {
      for (const r of classReports) {
        if (r.formatifCapDropV4 >= maxDropV4) continue;
        const safeCfg = resolveEffectiveFormulaForClass(config, r.kelas).config;
        const totalW = Math.max(1, safeCfg.bobotTP + safeCfg.bobotSAS);
        const wTP = safeCfg.bobotTP / totalW;
        const wSAS = safeCfg.bobotSAS / totalW;

        let pointsToDeductV4 = maxDropV4;
        if (safeCfg.modePembatasanRapotMaks === 'even_all_tp') {
          const rawSlots = [
            r.tp1Praktek,
            r.tp1Formatif,
            r.tp2Praktek,
            r.tp2Formatif,
            r.tp3Praktek,
            r.tp3Formatif,
            r.tp4Praktek,
            r.tp4Formatif,
          ];
          const fullAttSumV4 = rawSlots.reduce(
            (acc, val) => acc + clamp(Math.round(val), 0, 100),
            0
          );
          const preCapSumV4 =
            r.praktekPreCapV4.reduce((a, b) => a + b, 0) +
            r.formatifPreCapV4.reduce((a, b) => a + b, 0);
          const attDropV4 = Math.max(0, fullAttSumV4 - preCapSumV4);
          const minFairDropV4 = Math.min(maxDropV4, 8);
          pointsToDeductV4 = Math.max(
            r.formatifCapDropV4,
            Math.max(minFairDropV4, maxDropV4 - Math.round(attDropV4 * 0.5))
          );
        }

        const adj = deductFormatifPoints({
          praktek: r.praktekPreCapV4,
          formatif: r.formatifPreCapV4,
          sas: r.nilaiSasRawWeighted,
          wTP,
          wSAS,
          pointsToDeduct: pointsToDeductV4,
          mode: safeCfg.modePembatasanRapotMaks,
          minRapotFloor: safeCfg.minNilaiRapot,
          minSlotFloor:
            safeCfg.modePembatasanRapotMaks === 'even_all_tp'
              ? safeCfg.nilaiMinimalKosongNol
              : undefined,
        });

        r.tp1PraktekRawWeighted = adj.praktek[0];
        r.tp2PraktekRawWeighted = adj.praktek[1];
        r.tp3PraktekRawWeighted = adj.praktek[2];
        r.tp4PraktekRawWeighted = adj.praktek[3];
        r.tp1FormatifRawWeighted = adj.formatif[0];
        r.tp2FormatifRawWeighted = adj.formatif[1];
        r.tp3FormatifRawWeighted = adj.formatif[2];
        r.tp4FormatifRawWeighted = adj.formatif[3];
        r.tp1RawWeighted = adj.tps[0];
        r.tp2RawWeighted = adj.tps[1];
        r.tp3RawWeighted = adj.tps[2];
        r.tp4RawWeighted = adj.tps[3];
        r.rataRataTpRawWeighted = adj.rataTp;
        r.kontribusiTpRawWeighted = Math.round(adj.rataTp * wTP);
        r.nilaiRapotRawWeightedSebelumClamp = adj.rapotUnclamped;
        r.nilaiRapotRawWeighted = Math.round(
          clamp(adj.rapotUnclamped, safeCfg.minNilaiRapot, safeCfg.maxNilaiRapot)
        );
        r.selisihRawWeighted = r.nilaiRapotRawWeighted - r.nilaiRapotAsli;
        r.ketercapaianTpRawWeighted = computeTpAchievement(
          r.tp1RawWeighted,
          r.tp2RawWeighted,
          r.tp3RawWeighted,
          r.tp4RawWeighted,
          r.nilaiSasRawWeighted
        );
        r.formatifCapDropV4 = adj.deducted;
      }
    }

    // Versi 5
    const maxDropV5 = Math.max(0, ...classReports.map((r) => r.formatifCapDropV5));
    if (maxDropV5 > 0) {
      for (const r of classReports) {
        if (r.formatifCapDropV5 >= maxDropV5) continue;
        const safeCfg = resolveEffectiveFormulaForClass(config, r.kelas).config;

        let pointsToDeductV5 = maxDropV5;
        if (safeCfg.modePembatasanRapotMaks === 'even_all_tp') {
          const rawSlots = [
            r.tp1Praktek,
            r.tp1Formatif,
            r.tp2Praktek,
            r.tp2Formatif,
            r.tp3Praktek,
            r.tp3Formatif,
            r.tp4Praktek,
            r.tp4Formatif,
          ];
          const fullAttSumV5 = rawSlots.reduce(
            (acc, val) => acc + calcTpComponentV5(val, safeCfg.maxNilaiKehadiran, safeCfg),
            0
          );
          const preCapSumV5 =
            r.praktekPreCapV5.reduce((a, b) => a + b, 0) +
            r.formatifPreCapV5.reduce((a, b) => a + b, 0);
          const attDropV5 = Math.max(0, fullAttSumV5 - preCapSumV5);
          const minFairDropV5 = Math.min(maxDropV5, 8);
          pointsToDeductV5 = Math.max(
            r.formatifCapDropV5,
            Math.max(minFairDropV5, maxDropV5 - Math.round(attDropV5 * 0.5))
          );
        }

        const adj = deductFormatifPoints({
          praktek: r.praktekPreCapV5,
          formatif: r.formatifPreCapV5,
          sas: r.nilaiSasV5,
          wTP: 0.6,
          wSAS: 0.4,
          pointsToDeduct: pointsToDeductV5,
          mode: safeCfg.modePembatasanRapotMaks,
          minRapotFloor: safeCfg.minNilaiRapot,
          minSlotFloor:
            safeCfg.modePembatasanRapotMaks === 'even_all_tp'
              ? safeCfg.nilaiMinimalKosongNol
              : undefined,
        });

        r.tp1PraktekV5 = adj.praktek[0];
        r.tp2PraktekV5 = adj.praktek[1];
        r.tp3PraktekV5 = adj.praktek[2];
        r.tp4PraktekV5 = adj.praktek[3];
        r.tp1FormatifV5 = adj.formatif[0];
        r.tp2FormatifV5 = adj.formatif[1];
        r.tp3FormatifV5 = adj.formatif[2];
        r.tp4FormatifV5 = adj.formatif[3];
        r.tp1V5 = adj.tps[0];
        r.tp2V5 = adj.tps[1];
        r.tp3V5 = adj.tps[2];
        r.tp4V5 = adj.tps[3];
        r.rataRataTpV5 = adj.rataTp;
        r.kontribusiTpV5 = Math.round(adj.rataTp * 0.6);
        r.nilaiRapotV5SebelumClamp = adj.rapotUnclamped;
        r.nilaiRapotV5 = Math.round(
          clamp(adj.rapotUnclamped, safeCfg.minNilaiRapot, safeCfg.maxNilaiRapot)
        );
        r.selisihV5 = r.nilaiRapotV5 - r.nilaiRapotAsli;
        r.ketercapaianTpV5 = computeTpAchievement(
          r.tp1V5,
          r.tp2V5,
          r.tp3V5,
          r.tp4V5,
          r.nilaiSasV5
        );
        r.formatifCapDropV5 = adj.deducted;
      }
    }

    // Versi 6
    const maxDropV6 = Math.max(0, ...classReports.map((r) => r.capDropV6));
    if (maxDropV6 > 0) {
      for (const r of classReports) {
        if (r.capDropV6 >= maxDropV6) continue;
        const safeCfg = resolveEffectiveFormulaForClass(config, r.kelas).config;
        let unitsV6 = maxDropV6;
        if (safeCfg.modePembatasanRapotMaks === 'even_all_tp') {
          const attDropV6 = Math.max(0, safeCfg.maxNilaiKehadiran - r.kehadiranPreCapV6);
          const minFairDropV6 = Math.min(maxDropV6, 2);
          unitsV6 = Math.max(
            r.capDropV6,
            Math.max(minFairDropV6, maxDropV6 - Math.round(attDropV6 * 0.25))
          );
        }
        const adj = adjustV6ComponentsForMaxRapot({
          praktek: r.praktekPreCapV6,
          formatif: r.formatifPreCapV6,
          sas: r.sasPreCapV6,
          kehadiran: r.kehadiranPreCapV6,
          unitsToDeduct: unitsV6,
          minRapotFloor: safeCfg.minNilaiRapot,
        });

        r.tp1PraktekV6 = adj.praktek[0];
        r.tp2PraktekV6 = adj.praktek[1];
        r.tp3PraktekV6 = adj.praktek[2];
        r.tp4PraktekV6 = adj.praktek[3];
        r.tp1FormatifV6 = adj.formatif[0];
        r.tp2FormatifV6 = adj.formatif[1];
        r.tp3FormatifV6 = adj.formatif[2];
        r.tp4FormatifV6 = adj.formatif[3];
        r.tp1V6 = adj.tps[0];
        r.tp2V6 = adj.tps[1];
        r.tp3V6 = adj.tps[2];
        r.tp4V6 = adj.tps[3];
        r.rataRataTpV6 = adj.rataTp;
        r.nilaiSasV6 = adj.sas;
        r.nilaiKehadiranV6 = adj.kehadiran;
        r.kontribusiTpV6 = Math.round(adj.rataTp * 0.5);
        r.kontribusiSasV6 = Math.round(adj.sas * 0.3);
        r.kontribusiKehadiranV6 = Math.round(adj.kehadiran * 0.2);
        r.nilaiRapotV6SebelumClamp = adj.rapotUnclamped;
        r.nilaiRapotV6 = Math.round(
          clamp(adj.rapotUnclamped, safeCfg.minNilaiRapot, safeCfg.maxNilaiRapot)
        );
        r.selisihV6 = r.nilaiRapotV6 - r.nilaiRapotAsli;
        r.ketercapaianTpV6 = computeTpAchievement(
          r.tp1V6,
          r.tp2V6,
          r.tp3V6,
          r.tp4V6,
          r.nilaiSasV6
        );
        r.capDropV6 = adj.unitsDeducted;
      }
    }
    }
  }

  return baseReports;
}
