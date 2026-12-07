export type JenisKelamin = 'L' | 'P';

export type TpStatus = 'T' | 'R' | '-';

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

export interface FormulaConfig {
  hariEfektif: number;
  bobotTP: number; // %
  bobotSAS: number; // %
  nilaiMinimalKosongNol: number; // default 40 jika nilai kosong atau 0
  minNilaiHadirPenuh: number; // batas bawah Tier 1 (100% hadir, 0 absen), default 86
  minNilaiIzinSakit: number; // batas bawah Tier 2 (pernah izin/sakit, 0 alpa), default 75
  maxNilaiIzinSakit: number; // batas atas Tier 2, default 85
  maxNilaiDenganAlpa: number; // batas atas Tier 3 (ada alpa >= 1), default 74
  penaltiAlpaPerHari: number; // pengurangan poin per hari alpa di Tier 3
  schoolMeta: SchoolMeta;
}

export interface TpAchievementResult {
  minScore: number;
  maxScore: number;
  statuses: [TpStatus, TpStatus, TpStatus, TpStatus]; // TP1..TP4
  lowestLabels: string[];
  highestLabels: string[];
  summaryText: string;
  compactCode: string;
}

export interface ComputedStudentReport extends StudentRecord {
  no: number;
  rasioKehadiran: number; // 0..1
  persentaseKehadiran: number; // bilangan bulat 0..100
  // Praktek & Formatif setelah diisi min 40 (jika kosong/0) dan dikalikan kehadiran
  tp1PraktekHadir: number;
  tp1FormatifHadir: number;
  tp2PraktekHadir: number;
  tp2FormatifHadir: number;
  tp3PraktekHadir: number;
  tp3FormatifHadir: number;
  tp4PraktekHadir: number;
  tp4FormatifHadir: number;
  // Rata-rata TP 1..4 (bilangan bulat)
  tp1: number;
  tp2: number;
  tp3: number;
  tp4: number;
  rataRataTp: number; // bilangan bulat
  nilaiAkademikMurni: number; // bilangan bulat sebelum faktor kehadiran
  kontribusiTP: number;
  kontribusiSAS: number;
  nilaiGabunganSebelumTier: number;
  nilaiRapot: number; // selalu bilangan bulat (tanpa titik maupun koma)
  selisihKonversi: number; // nilaiRapot - nilaiAkademikMurni (bilangan bulat)
  tierLabel: 'Hadir Penuh (100%)' | 'Pernah Absen (Sakit/Izin)' | 'Ada Alpa';
  kategoriKehadiran: 'Sangat Rajin' | 'Baik' | 'Perlu Perhatian';
  ketercapaianTp: TpAchievementResult;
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

