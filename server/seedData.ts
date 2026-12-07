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

export const INITIAL_ATTENDANCE_MASTER: AttendanceMasterRecord[] = [];

export const INITIAL_GRADE_ENTRIES: GradeEntryRecord[] = [];

export function createInitialDatabase(): SchoolDatabaseSchema {
  return {
    attendanceMaster: [],
    gradeEntries: [],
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
