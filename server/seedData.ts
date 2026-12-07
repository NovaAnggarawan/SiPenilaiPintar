import type {
  FormulaConfig,
  JenisKelamin,
  StudentRecord,
} from '../src/types/grading';
import { DEFAULT_FORMULA_CONFIG } from '../src/utils/formulaEngine';

export interface AttendanceMasterRecord {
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
}

export interface GradeEntryRecord {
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
}

export interface SchoolDatabaseSchema {
  attendanceMaster: AttendanceMasterRecord[];
  gradeEntries: GradeEntryRecord[];
  formulaConfig: FormulaConfig;
  lastSyncedAt: string;
  databaseName: string;
}

const NOW_ISO = new Date().toISOString();

export const INITIAL_ATTENDANCE_MASTER: AttendanceMasterRecord[] = [
  { nis: '24250101', nisn: '0094128801', nama: 'Ahmad Fauzan Pratama', kelas: 'X-A', jenisKelamin: 'L', totalKehadiran: 120, sakit: 0, izin: 0, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250102', nisn: '0094128802', nama: 'Aulia Rahmawati', kelas: 'X-A', jenisKelamin: 'P', totalKehadiran: 118, sakit: 1, izin: 1, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250103', nisn: '0094128803', nama: 'Bagas Adriansyah', kelas: 'X-A', jenisKelamin: 'L', totalKehadiran: 98, sakit: 4, izin: 6, alpa: 12, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250104', nisn: '0094128804', nama: 'Citra Dewi Lestari', kelas: 'X-A', jenisKelamin: 'P', totalKehadiran: 119, sakit: 1, izin: 0, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250105', nisn: '0094128805', nama: 'Dimas Saputra', kelas: 'X-A', jenisKelamin: 'L', totalKehadiran: 109, sakit: 3, izin: 3, alpa: 5, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250106', nisn: '0094128806', nama: 'Eka Putri Maharani', kelas: 'X-A', jenisKelamin: 'P', totalKehadiran: 116, sakit: 2, izin: 2, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250107', nisn: '0094128807', nama: 'Fajar Ramadhan', kelas: 'X-A', jenisKelamin: 'L', totalKehadiran: 102, sakit: 2, izin: 4, alpa: 12, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250108', nisn: '0094128808', nama: 'Gita Nurhaliza', kelas: 'X-A', jenisKelamin: 'P', totalKehadiran: 120, sakit: 0, izin: 0, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250201', nisn: '0094128901', nama: 'Hafiz Maulana Malik', kelas: 'X-B', jenisKelamin: 'L', totalKehadiran: 117, sakit: 2, izin: 1, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250202', nisn: '0094128902', nama: 'Intan Permata Sari', kelas: 'X-B', jenisKelamin: 'P', totalKehadiran: 120, sakit: 0, izin: 0, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250203', nisn: '0094128903', nama: 'Joko Susilo Wibowo', kelas: 'X-B', jenisKelamin: 'L', totalKehadiran: 94, sakit: 5, izin: 7, alpa: 14, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250204', nisn: '0094128904', nama: 'Kartika Ayuningtyas', kelas: 'X-B', jenisKelamin: 'P', totalKehadiran: 115, sakit: 3, izin: 2, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250205', nisn: '0094128905', nama: 'Lukman Hakim', kelas: 'X-B', jenisKelamin: 'L', totalKehadiran: 111, sakit: 2, izin: 3, alpa: 4, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250206', nisn: '0094128906', nama: 'Maya Puspita Ningrum', kelas: 'X-B', jenisKelamin: 'P', totalKehadiran: 119, sakit: 0, izin: 1, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250301', nisn: '0084129001', nama: 'Nadia Khairunnisa', kelas: 'XI-A', jenisKelamin: 'P', totalKehadiran: 120, sakit: 0, izin: 0, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250302', nisn: '0084129002', nama: 'Omar Syarifuddin', kelas: 'XI-A', jenisKelamin: 'L', totalKehadiran: 105, sakit: 3, izin: 4, alpa: 8, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250303', nisn: '0084129003', nama: 'Putri Anindya Kusuma', kelas: 'XI-A', jenisKelamin: 'P', totalKehadiran: 116, sakit: 2, izin: 1, alpa: 1, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
  { nis: '24250304', nisn: '0084129004', nama: 'Rizky Ramadhan Putra', kelas: 'XI-A', jenisKelamin: 'L', totalKehadiran: 118, sakit: 1, izin: 1, alpa: 0, source: 'DB Absensi Sekolah (Finger & Dapodik)', updatedAt: NOW_ISO },
];

export const INITIAL_GRADE_ENTRIES: GradeEntryRecord[] = [
  { id: 'std-101', nis: '24250101', nisn: '0094128801', nama: 'Ahmad Fauzan Pratama', kelas: 'X-A', jenisKelamin: 'L', tp1Praktek: 88, tp1Formatif: 84, tp2Praktek: 84, tp2Formatif: 80, tp3Praktek: 76, tp3Formatif: 80, tp4Praktek: 92, tp4Formatif: 88, nilaiSas: 84, uploadedAt: NOW_ISO },
  { id: 'std-102', nis: '24250102', nisn: '0094128802', nama: 'Aulia Rahmawati', kelas: 'X-A', jenisKelamin: 'P', tp1Praktek: 90, tp1Formatif: 86, tp2Praktek: 94, tp2Formatif: 90, tp3Praktek: 78, tp3Formatif: 82, tp4Praktek: 86, tp4Formatif: 82, nilaiSas: 86, uploadedAt: NOW_ISO },
  { id: 'std-103', nis: '24250103', nisn: '0094128803', nama: 'Bagas Adriansyah', kelas: 'X-A', jenisKelamin: 'L', tp1Praktek: 88, tp1Formatif: 84, tp2Praktek: 84, tp2Formatif: 80, tp3Praktek: 76, tp3Formatif: 80, tp4Praktek: 92, tp4Formatif: 88, nilaiSas: 84, uploadedAt: NOW_ISO },
  { id: 'std-104', nis: '24250104', nisn: '0094128804', nama: 'Citra Dewi Lestari', kelas: 'X-A', jenisKelamin: 'P', tp1Praktek: 96, tp1Formatif: 92, tp2Praktek: 90, tp2Formatif: 86, tp3Praktek: 84, tp3Formatif: 86, tp4Praktek: 78, tp4Formatif: 80, nilaiSas: 90, uploadedAt: NOW_ISO },
  { id: 'std-105', nis: '24250105', nisn: '0094128805', nama: 'Dimas Saputra', kelas: 'X-A', jenisKelamin: 'L', tp1Praktek: 76, tp1Formatif: 74, tp2Praktek: 86, tp2Formatif: 82, tp3Praktek: 70, tp3Formatif: 40, tp4Praktek: 82, tp4Formatif: 78, nilaiSas: 78, uploadedAt: NOW_ISO },
  { id: 'std-106', nis: '24250106', nisn: '0094128806', nama: 'Eka Putri Maharani', kelas: 'X-A', jenisKelamin: 'P', tp1Praktek: 84, tp1Formatif: 80, tp2Praktek: 74, tp2Formatif: 78, tp3Praktek: 90, tp3Formatif: 88, tp4Praktek: 86, tp4Formatif: 84, nilaiSas: 83, uploadedAt: NOW_ISO },
  { id: 'std-107', nis: '24250107', nisn: '0094128807', nama: 'Fajar Ramadhan', kelas: 'X-A', jenisKelamin: 'L', tp1Praktek: 80, tp1Formatif: 76, tp2Praktek: 76, tp2Formatif: 72, tp3Praktek: 85, tp3Formatif: 81, tp4Praktek: 68, tp4Formatif: 72, nilaiSas: 76, uploadedAt: NOW_ISO },
  { id: 'std-108', nis: '24250108', nisn: '0094128808', nama: 'Gita Nurhaliza', kelas: 'X-A', jenisKelamin: 'P', tp1Praktek: 92, tp1Formatif: 90, tp2Praktek: 96, tp2Formatif: 94, tp3Praktek: 86, tp3Formatif: 88, tp4Praktek: 90, tp4Formatif: 88, nilaiSas: 92, uploadedAt: NOW_ISO },
  { id: 'std-201', nis: '24250201', nisn: '0094128901', nama: 'Hafiz Maulana Malik', kelas: 'X-B', jenisKelamin: 'L', tp1Praktek: 86, tp1Formatif: 82, tp2Praktek: 78, tp2Formatif: 80, tp3Praktek: 90, tp3Formatif: 86, tp4Praktek: 82, tp4Formatif: 80, nilaiSas: 82, uploadedAt: NOW_ISO },
  { id: 'std-202', nis: '24250202', nisn: '0094128902', nama: 'Intan Permata Sari', kelas: 'X-B', jenisKelamin: 'P', tp1Praktek: 92, tp1Formatif: 88, tp2Praktek: 88, tp2Formatif: 84, tp3Praktek: 80, tp3Formatif: 84, tp4Praktek: 96, tp4Formatif: 92, nilaiSas: 88, uploadedAt: NOW_ISO },
  { id: 'std-203', nis: '24250203', nisn: '0094128903', nama: 'Joko Susilo Wibowo', kelas: 'X-B', jenisKelamin: 'L', tp1Praktek: 86, tp1Formatif: 84, tp2Praktek: 82, tp2Formatif: 78, tp3Praktek: 74, tp3Formatif: 76, tp4Praktek: 90, tp4Formatif: 86, nilaiSas: 82, uploadedAt: NOW_ISO },
  { id: 'std-204', nis: '24250204', nisn: '0094128904', nama: 'Kartika Ayuningtyas', kelas: 'X-B', jenisKelamin: 'P', tp1Praktek: 80, tp1Formatif: 78, tp2Praktek: 88, tp2Formatif: 86, tp3Praktek: 86, tp3Formatif: 82, tp4Praktek: 72, tp4Formatif: 76, nilaiSas: 81, uploadedAt: NOW_ISO },
  { id: 'std-205', nis: '24250205', nisn: '0094128905', nama: 'Lukman Hakim', kelas: 'X-B', jenisKelamin: 'L', tp1Praktek: 78, tp1Formatif: 74, tp2Praktek: 84, tp2Formatif: 80, tp3Praktek: 76, tp3Formatif: 80, tp4Praktek: 86, tp4Formatif: 84, nilaiSas: 79, uploadedAt: NOW_ISO },
  { id: 'std-206', nis: '24250206', nisn: '0094128906', nama: 'Maya Puspita Ningrum', kelas: 'X-B', jenisKelamin: 'P', tp1Praktek: 90, tp1Formatif: 88, tp2Praktek: 92, tp2Formatif: 90, tp3Praktek: 82, tp3Formatif: 84, tp4Praktek: 88, tp4Formatif: 84, nilaiSas: 87, uploadedAt: NOW_ISO },
  { id: 'std-301', nis: '24250301', nisn: '0084129001', nama: 'Nadia Khairunnisa', kelas: 'XI-A', jenisKelamin: 'P', tp1Praktek: 94, tp1Formatif: 92, tp2Praktek: 90, tp2Formatif: 88, tp3Praktek: 97, tp3Formatif: 95, tp4Praktek: 84, tp4Formatif: 86, nilaiSas: 91, uploadedAt: NOW_ISO },
  { id: 'std-302', nis: '24250302', nisn: '0084129002', nama: 'Omar Syarifuddin', kelas: 'XI-A', jenisKelamin: 'L', tp1Praktek: 84, tp1Formatif: 82, tp2Praktek: 88, tp2Formatif: 86, tp3Praktek: 76, tp3Formatif: 78, tp4Praktek: 82, tp4Formatif: 80, nilaiSas: 84, uploadedAt: NOW_ISO },
  { id: 'std-303', nis: '24250303', nisn: '0084129003', nama: 'Putri Anindya Kusuma', kelas: 'XI-A', jenisKelamin: 'P', tp1Praktek: 82, tp1Formatif: 80, tp2Praktek: 76, tp2Formatif: 78, tp3Praktek: 88, tp3Formatif: 84, tp4Praktek: 86, tp4Formatif: 82, nilaiSas: 80, uploadedAt: NOW_ISO },
  { id: 'std-304', nis: '24250304', nisn: '0084129004', nama: 'Rizky Ramadhan Putra', kelas: 'XI-A', jenisKelamin: 'L', tp1Praktek: 88, tp1Formatif: 86, tp2Praktek: 84, tp2Formatif: 82, tp3Praktek: 92, tp3Formatif: 90, tp4Praktek: 78, tp4Formatif: 80, nilaiSas: 86, uploadedAt: NOW_ISO },
];

export function createInitialDatabase(): SchoolDatabaseSchema {
  return {
    attendanceMaster: JSON.parse(JSON.stringify(INITIAL_ATTENDANCE_MASTER)),
    gradeEntries: JSON.parse(JSON.stringify(INITIAL_GRADE_ENTRIES)),
    formulaConfig: JSON.parse(JSON.stringify(DEFAULT_FORMULA_CONFIG)),
    lastSyncedAt: new Date().toISOString(),
    databaseName: 'DB_ABSENSI_SIAKAD_SEKOLAH',
  };
}

export function mergeGradesWithAttendance(db: SchoolDatabaseSchema): StudentRecord[] {
  const attendanceByNis = new Map<string, AttendanceMasterRecord>();
  const attendanceByNisn = new Map<string, AttendanceMasterRecord>();

  for (const att of db.attendanceMaster) {
    if (att.nis) attendanceByNis.set(att.nis.trim(), att);
    if (att.nisn) attendanceByNisn.set(att.nisn.trim(), att);
  }

  return db.gradeEntries.map((grade) => {
    const matched =
      attendanceByNis.get(grade.nis.trim()) ||
      attendanceByNisn.get(grade.nisn.trim());

    return {
      id: grade.id,
      nis: grade.nis,
      nisn: grade.nisn,
      nama: matched?.nama || grade.nama,
      kelas: matched?.kelas || grade.kelas,
      jenisKelamin: matched?.jenisKelamin || grade.jenisKelamin,
      totalKehadiran: matched ? matched.totalKehadiran : 0,
      sakit: matched ? matched.sakit : 0,
      izin: matched ? matched.izin : 0,
      alpa: matched ? matched.alpa : 0,
      attendanceSource: matched ? matched.source : 'Belum Terhubung ke DB Absensi',
      lastAttendanceSync: matched ? matched.updatedAt : '',
      tp1Praktek: grade.tp1Praktek,
      tp1Formatif: grade.tp1Formatif,
      tp2Praktek: grade.tp2Praktek,
      tp2Formatif: grade.tp2Formatif,
      tp3Praktek: grade.tp3Praktek,
      tp3Formatif: grade.tp3Formatif,
      tp4Praktek: grade.tp4Praktek,
      tp4Formatif: grade.tp4Formatif,
      nilaiSas: grade.nilaiSas,
      uploadedAt: grade.uploadedAt,
    };
  });
}
