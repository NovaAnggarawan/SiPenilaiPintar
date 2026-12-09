export type JenisKelamin = 'L' | 'P';

export type TpStatus = 'T' | 'R' | '';

export type GradingVersion =
  | 'weighted'
  | 'raw'
  | 'attendance_rank'
  | 'raw_weighted'
  | 'tp80_absen20'
  | 'v6_tp50_sas30_absen20';

export type MaxRapotCapMode = 'highest_formatif' | 'even_formatif' | 'even_all_tp' | 'cap_rapot_only';

export interface StudentRecord {
  id: string;
  nis: string;
  nisn: string;
  nama: string;
  kelas: string;
  jenisKelamin: JenisKelamin;
  // Data dari Integrasi Database Absensi
  totalKehadiran: number;
  sakit: number;
  izin: number;
  alpa: number;
  attendanceSource: string;
  lastAttendanceSync: string;
  // Nilai Akademik Per TP (Praktek & Formatif) + SAS (kosong / 0 otomatis diisi 40)
  tp1Praktek: number;
  tp1Formatif: number;
  tp2Praktek: number;
  tp2Formatif: number;
  tp3Praktek: number;
  tp3Formatif: number;
  tp4Praktek: number;
  tp4Formatif: number;
  nilaiSas: number;
  uploadedAt: string | null;
}

export interface SchoolMeta {
  namaSekolah: string;
  mataPelajaran: string;
  semester: string;
  tahunAjaran: string;
  guruPengampu: string;
  kepalaSekolah: string;
}

export interface ClassAttendanceFormulaOverride {
  hariEfektif?: number;
  maxNilaiKehadiran?: number;
  bobotKehadiranKomponen?: number;
  bobotNilaiAsliKomponen?: number;
  bobotHadir?: number;
  bobotSakit?: number;
  bobotIzin?: number;
  bobotAlpa?: number;
}

export interface FormulaConfig {
  hariEfektif: number; // Total Pertemuan (default 120)
  bobotTP: number; // % Bobot Rata-rata Keseluruhan TP pada Nilai Rapot (default 60)
  bobotSAS: number; // % Bobot Nilai SAS pada Nilai Rapot (default 40)
  nilaiMinimalKosongNol: number; // min nilai kosong/0 sesuai kehadiran (default 40)
  nilaiMaksimalKosong: number; // max nilai kosong/0 sesuai kehadiran (default 60)
  batasNilaiRendah: number; // nilai terisi di bawah angka ini dinaikkan ke minNilaiNaikRendah+ (default 60)
  minNilaiNaikRendah: number; // target minimal kenaikan untuk nilai < 60 (default 70)
  batasNilaiBawah: number; // nilai terisi di bawah angka ini dinaikkan (default 79)
  maxNilaiDiBawahBatas: number; // target maksimal kenaikan untuk nilai < 79 (default 78)
  maxNilaiPraktekFormatif: number; // nilai >= angka ini diturunkan maks sesuai kehadiran (default 92)
  minNilaiRapot: number; // batas minimal nilai rapot akhir (default 40)
  maxNilaiRapot: number; // batas maksimal nilai rapot akhir (default 100)
  modePembatasanRapotMaks: MaxRapotCapMode; // jika rapot > maxNilaiRapot: kurangi formatif tertinggi, merata formatif, merata semua TP, atau rapot tertinggi saja
  maxNilaiKehadiran: number; // nilai maksimal kehadiran (default 90)
  bobotKehadiranKomponen: number; // % porsi nilai kehadiran ke Praktek & Formatif (default 30)
  bobotNilaiAsliKomponen: number; // % porsi nilai asli ke Praktek & Formatif (default 70)
  bobotHadir: number; // pengali H (default 1)
  bobotSakit: number; // pengali S (default 0.8)
  bobotIzin: number; // pengali I (default 0.7)
  bobotAlpa: number; // pengali A (default 0.5)
  schoolMeta: SchoolMeta;
  classOverrides?: Record<string, ClassAttendanceFormulaOverride>;
}

export interface TpAchievementResult {
  minScore: number;
  maxScore: number;
  scores: [number, number, number, number]; // (Rata2 TP_i + SAS) / 2 (bulat)
  statuses: [TpStatus, TpStatus, TpStatus, TpStatus]; // TP1..TP4
  lowestLabels: string[];
  highestLabels: string[];
  summaryText: string;
  compactCode: string;
}

export interface ComputedStudentReport extends StudentRecord {
  no: number;
  effectiveHariEfektif: number;
  hasClassOverride: boolean;
  rasioKehadiran: number; // 0..1
  persentaseKehadiran: number; // bilangan bulat 0..100
  bobotKehadiranRasio: number; // 0..1 dari ((H*bobotHadir+S*bobotSakit+I*bobotIzin+A*bobotAlpa)/hariEfektif)
  persentaseBobotKehadiran: number; // bilangan bulat 0..100
  nilaiKehadiran: number; // bilangan bulat dari (((H*1)+(S*0.8)+(I*0.7)+(A*0.5))/Total)*90
  // Praktek & Formatif setelah pembobotan (30% Nilai Kehadiran + 70% Nilai Asli)
  tp1PraktekHadir: number;
  tp1FormatifHadir: number;
  tp2PraktekHadir: number;
  tp2FormatifHadir: number;
  tp3PraktekHadir: number;
  tp3FormatifHadir: number;
  tp4PraktekHadir: number;
  tp4FormatifHadir: number;
  // Rata-rata TP 1..4 asli hasil upload (tidak berubah)
  tp1Raw: number;
  tp2Raw: number;
  tp3Raw: number;
  tp4Raw: number;
  rataRataTpRaw: number;
  // Rata-rata TP 1..4 setelah pembobotan kehadiran (bilangan bulat)
  tp1: number;
  tp2: number;
  tp3: number;
  tp4: number;
  rataRataTp: number; // bilangan bulat
  nilaiAkademikMurni: number; // bilangan bulat sebelum faktor kehadiran
  kontribusiTP: number;
  kontribusiSAS: number;
  nilaiRapotSebelumClamp: number;
  nilaiRapot: number; // selalu bilangan bulat (tanpa titik maupun koma)
  selisihKonversi: number; // nilaiRapot - nilaiAkademikMurni (bilangan bulat)
  // Versi 2: Nilai Asli Upload (tanpa pembobotan kehadiran sama sekali)
  tp1Pure: number;
  tp2Pure: number;
  tp3Pure: number;
  tp4Pure: number;
  rataRataTpPure: number;
  nilaiSasAsli: number;
  kontribusiTpAsli: number;
  kontribusiSasAsli: number;
  nilaiRapotAsliSebelumClamp: number;
  nilaiRapotAsli: number;
  ketercapaianTpAsli: TpAchievementResult;
  // Versi 3: Nilai Otomatis Prioritas Kehadiran (100% tertinggi, <100% di bawahnya, berbasis nilai upload)
  tp1PraktekAuto: number;
  tp1FormatifAuto: number;
  tp2PraktekAuto: number;
  tp2FormatifAuto: number;
  tp3PraktekAuto: number;
  tp3FormatifAuto: number;
  tp4PraktekAuto: number;
  tp4FormatifAuto: number;
  tp1Auto: number;
  tp2Auto: number;
  tp3Auto: number;
  tp4Auto: number;
  rataRataTpAuto: number;
  nilaiSasAuto: number;
  kontribusiTpAuto: number;
  kontribusiSasAuto: number;
  nilaiRapotAutoSebelumClamp: number;
  nilaiRapotAuto: number;
  selisihAuto: number;
  ketercapaianTpAuto: TpAchievementResult;
  // Versi 4: Nilai Asli × Bobot Kehadiran pada setiap TP (Praktek & Formatif), SAS & rumus rapot tetap sama
  tp1PraktekRawWeighted: number;
  tp1FormatifRawWeighted: number;
  tp2PraktekRawWeighted: number;
  tp2FormatifRawWeighted: number;
  tp3PraktekRawWeighted: number;
  tp3FormatifRawWeighted: number;
  tp4PraktekRawWeighted: number;
  tp4FormatifRawWeighted: number;
  tp1RawWeighted: number;
  tp2RawWeighted: number;
  tp3RawWeighted: number;
  tp4RawWeighted: number;
  rataRataTpRawWeighted: number;
  nilaiSasRawWeighted: number;
  kontribusiTpRawWeighted: number;
  kontribusiSasRawWeighted: number;
  nilaiRapotRawWeightedSebelumClamp: number;
  nilaiRapotRawWeighted: number;
  selisihRawWeighted: number;
  ketercapaianTpRawWeighted: TpAchievementResult;
  // Versi 5: (Nilai Asli TP × 80%) + (Nilai Absen × 20%), Rapot = (Rata2 TP × 60%) + (SAS × 40%)
  tp1PraktekV5: number;
  tp1FormatifV5: number;
  tp2PraktekV5: number;
  tp2FormatifV5: number;
  tp3PraktekV5: number;
  tp3FormatifV5: number;
  tp4PraktekV5: number;
  tp4FormatifV5: number;
  tp1V5: number;
  tp2V5: number;
  tp3V5: number;
  tp4V5: number;
  rataRataTpV5: number;
  nilaiSasV5: number;
  kontribusiTpV5: number;
  kontribusiSasV5: number;
  nilaiRapotV5SebelumClamp: number;
  nilaiRapotV5: number;
  selisihV5: number;
  ketercapaianTpV5: TpAchievementResult;
  // Versi 6: Nilai Asli + Kehadiran, Rapot = (Rata2 TP × 50%) + (SAS × 30%) + (Kehadiran × 20%)
  tp1PraktekV6: number;
  tp1FormatifV6: number;
  tp2PraktekV6: number;
  tp2FormatifV6: number;
  tp3PraktekV6: number;
  tp3FormatifV6: number;
  tp4PraktekV6: number;
  tp4FormatifV6: number;
  tp1V6: number;
  tp2V6: number;
  tp3V6: number;
  tp4V6: number;
  rataRataTpV6: number;
  nilaiSasV6: number;
  nilaiKehadiranV6: number;
  kontribusiTpV6: number;
  kontribusiSasV6: number;
  kontribusiKehadiranV6: number;
  nilaiRapotV6SebelumClamp: number;
  nilaiRapotV6: number;
  selisihV6: number;
  ketercapaianTpV6: TpAchievementResult;
  tierLabel: 'Hadir Penuh (100%)' | 'Pernah Absen (Sakit/Izin)' | 'Ada Alpa';
  kategoriKehadiran: 'Sangat Rajin' | 'Baik' | 'Perlu Perhatian';
  ketercapaianTp: TpAchievementResult;
  praktekPreCapV1: [number, number, number, number];
  praktekPreCapV4: [number, number, number, number];
  praktekPreCapV5: [number, number, number, number];
  praktekPreCapV6: [number, number, number, number];
  formatifPreCapV1: [number, number, number, number];
  formatifPreCapV4: [number, number, number, number];
  formatifPreCapV5: [number, number, number, number];
  formatifPreCapV6: [number, number, number, number];
  sasPreCapV6: number;
  kehadiranPreCapV6: number;
  formatifCapDropV1: number;
  formatifCapDropV3: number;
  formatifCapDropV4: number;
  formatifCapDropV5: number;
  capDropV6: number;
}

export interface AttendanceDbStatus {
  connected: boolean;
  databaseName: string;
  endpointPath: string;
  totalRecords: number;
  lastSyncedAt: string;
  hariEfektif: number;
}

export interface UploadMatchDiagnostic {
  totalProcessed: number;
  matchedWithAttendance: number;
  createdNewStudents: number;
  unmatchedNisList: string[];
  timestamp: string;
}

export interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  default_branch: string;
  html_url: string;
  updated_at: string;
  owner: {
    login: string;
  };
}

export interface GitHubConfigStatus {
  configured: boolean;
  callbackUrl: string;
}

export interface GitHubBackupResult {
  message: string;
  branch: string;
  files: Array<{
    path: string;
    htmlUrl: string;
    commitSha: string;
  }>;
}

export interface LocalHistorySnapshot {
  id: string;
  savedAt: string;
  label: string;
  reason: 'clear' | 'manual' | 'before_restore';
  gradingVersion: GradingVersion;
  schoolMeta: SchoolMeta;
  studentCount: number;
  attendanceCount: number;
  classesSummary: string;
  formulaConfig: FormulaConfig;
  attendanceRecords: Array<{
    nis: string;
    nisn: string;
    nama: string;
    kelas: string;
    jenisKelamin: JenisKelamin;
    totalKehadiran: number;
    sakit: number;
    izin: number;
    alpa: number;
    source: string;
    updatedAt: string;
  }>;
  gradeEntries: Array<{
    id: string;
    nis: string;
    nisn: string;
    nama: string;
    kelas: string;
    jenisKelamin: JenisKelamin;
    tp1Praktek: number;
    tp1Formatif: number;
    tp2Praktek: number;
    tp2Formatif: number;
    tp3Praktek: number;
    tp3Formatif: number;
    tp4Praktek: number;
    tp4Formatif: number;
    nilaiSas: number;
    uploadedAt: string | null;
  }>;
}
