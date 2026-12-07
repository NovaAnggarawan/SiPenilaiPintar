import {
  createInitialDatabase,
  mergeGradesWithAttendance,
  type AttendanceMasterRecord,
  type GradeEntryRecord,
  type SchoolDatabaseSchema,
} from '../../server/seedData';
import type {
  AttendanceDbStatus,
  FormulaConfig,
  JenisKelamin,
  StudentRecord,
  UploadMatchDiagnostic,
} from '../types/grading';
import type { ParsedGradeRow } from './fileParsers';
import { DEFAULT_FORMULA_CONFIG } from './formulaEngine';

const STORAGE_KEY = 'sinilai_hadir_vercel_db_v1';

export interface AppStateResponse {
  students: StudentRecord[];
  attendanceRecords: AttendanceMasterRecord[];
  formulaConfig: FormulaConfig;
  attendanceDbStatus: AttendanceDbStatus;
}

function normalizeScore(val: unknown, minVal = 40): number {
  if (val === null || val === undefined) return minVal;
  const trimmed = String(val).trim();
  if (trimmed === '' || trimmed === '-') return minVal;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return minVal;
  return Math.min(100, Math.max(minVal, Math.round(num)));
}

function normalizeCount(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.round(num));
}

function normalizeGender(val: unknown): JenisKelamin {
  const s = String(val ?? '').trim().toUpperCase();
  if (s === 'P' || s === 'PEREMPUAN' || s === 'F' || s === 'FEMALE' || s === 'W') {
    return 'P';
  }
  return 'L';
}

function loadLocalDb(): SchoolDatabaseSchema {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SchoolDatabaseSchema;
      if (
        Array.isArray(parsed.attendanceMaster) &&
        Array.isArray(parsed.gradeEntries) &&
        parsed.formulaConfig?.minNilaiHadirPenuh !== undefined
      ) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  const initial = createInitialDatabase();
  saveLocalDb(initial);
  return initial;
}

function saveLocalDb(db: SchoolDatabaseSchema): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

function buildResponse(db: SchoolDatabaseSchema): AppStateResponse {
  return {
    students: mergeGradesWithAttendance(db),
    attendanceRecords: db.attendanceMaster,
    formulaConfig: db.formulaConfig,
    attendanceDbStatus: {
      connected: true,
      databaseName: `${db.databaseName} (Penyimpanan Browser)`,
      endpointPath: 'localStorage',
      totalRecords: db.attendanceMaster.length,
      lastSyncedAt: db.lastSyncedAt,
      hariEfektif: db.formulaConfig.hariEfektif,
    },
  };
}

export const localFallbackApi = {
  getState(): AppStateResponse {
    return buildResponse(loadLocalDb());
  },

  saveFormula(incoming: FormulaConfig): AppStateResponse {
    const db = loadLocalDb();
    const minKosong = Math.max(
      1,
      Math.min(75, Math.round(Number(incoming.nilaiMinimalKosongNol ?? 40)))
    );
    const minHadirPenuh = Math.max(
      minKosong + 2,
      Math.min(100, Math.round(Number(incoming.minNilaiHadirPenuh ?? 86)))
    );
    const maxIzinSakit = Math.min(
      minHadirPenuh - 1,
      Math.max(minKosong + 1, Math.round(Number(incoming.maxNilaiIzinSakit ?? 85)))
    );
    const minIzinSakit = Math.min(
      maxIzinSakit,
      Math.max(minKosong + 1, Math.round(Number(incoming.minNilaiIzinSakit ?? 75)))
    );
    const maxDenganAlpa = Math.min(
      minIzinSakit - 1,
      Math.max(minKosong, Math.round(Number(incoming.maxNilaiDenganAlpa ?? 74)))
    );

    db.formulaConfig = {
      ...DEFAULT_FORMULA_CONFIG,
      ...incoming,
      hariEfektif: Math.max(1, normalizeCount(incoming.hariEfektif)),
      bobotTP: Math.max(0, Math.round(Number(incoming.bobotTP))),
      bobotSAS: Math.max(0, Math.round(Number(incoming.bobotSAS))),
      nilaiMinimalKosongNol: minKosong,
      minNilaiHadirPenuh: minHadirPenuh,
      minNilaiIzinSakit: minIzinSakit,
      maxNilaiIzinSakit: maxIzinSakit,
      maxNilaiDenganAlpa: maxDenganAlpa,
      penaltiAlpaPerHari: Math.max(0, Math.round(Number(incoming.penaltiAlpaPerHari ?? 1))),
    };
    saveLocalDb(db);
    return buildResponse(db);
  },

  uploadGrades(
    rows: ParsedGradeRow[],
    mode: 'merge' | 'replace'
  ): { state: AppStateResponse; diagnostic: UploadMatchDiagnostic } {
    const db = loadLocalDb();
    const now = new Date().toISOString();
    const attendanceByNis = new Map(db.attendanceMaster.map((a) => [a.nis.trim(), a]));
    const attendanceByNisn = new Map(db.attendanceMaster.map((a) => [a.nisn.trim(), a]));

    let matchedWithAttendance = 0;
    let createdNewStudents = 0;
    const unmatchedNisList: string[] = [];

    if (mode === 'replace') {
      db.gradeEntries = [];
    }

    const minVal = db.formulaConfig.nilaiMinimalKosongNol ?? 40;
    rows.forEach((r, i) => {
      const nis = String(r.nis ?? '').trim();
      const nisn = String(r.nisn ?? '').trim();
      const nama = String(r.nama ?? '').trim();
      if (!nis && !nisn && !nama) return;

      const matchedAtt =
        (nis ? attendanceByNis.get(nis) : undefined) ||
        (nisn ? attendanceByNisn.get(nisn) : undefined);

      if (matchedAtt) {
        matchedWithAttendance++;
      } else {
        unmatchedNisList.push(nis || nisn || nama);
        if (r.totalKehadiran !== undefined && Number.isFinite(Number(r.totalKehadiran))) {
          db.attendanceMaster.push({
            nis: nis || `UPL-${Date.now()}-${i}`,
            nisn: nisn || '-',
            nama: nama || 'Siswa Upload',
            kelas: String(r.kelas ?? 'X-A').trim(),
            jenisKelamin: normalizeGender(r.jenisKelamin ?? 'L'),
            totalKehadiran: normalizeCount(r.totalKehadiran),
            sakit: normalizeCount(r.sakit ?? 0),
            izin: normalizeCount(r.izin ?? 0),
            alpa: normalizeCount(r.alpa ?? 0),
            source: 'Upload Nilai + Kehadiran',
            updatedAt: now,
          });
        }
      }

      const existingIdx = db.gradeEntries.findIndex(
        (g) => (nis && g.nis === nis) || (nisn && g.nisn === nisn)
      );

      const entry: GradeEntryRecord = {
        id: existingIdx >= 0 ? db.gradeEntries[existingIdx].id : `std-${Date.now()}-${i}`,
        nis: nis || matchedAtt?.nis || `UPL-${i + 1}`,
        nisn: nisn || matchedAtt?.nisn || '-',
        nama: nama || matchedAtt?.nama || 'Siswa Tanpa Nama',
        kelas: String(r.kelas ?? matchedAtt?.kelas ?? 'X-A').trim(),
        jenisKelamin: r.jenisKelamin
          ? normalizeGender(r.jenisKelamin)
          : matchedAtt?.jenisKelamin || 'L',
        tp1Praktek: normalizeScore(r.tp1Praktek, minVal),
        tp1Formatif: normalizeScore(r.tp1Formatif, minVal),
        tp2Praktek: normalizeScore(r.tp2Praktek, minVal),
        tp2Formatif: normalizeScore(r.tp2Formatif, minVal),
        tp3Praktek: normalizeScore(r.tp3Praktek, minVal),
        tp3Formatif: normalizeScore(r.tp3Formatif, minVal),
        tp4Praktek: normalizeScore(r.tp4Praktek, minVal),
        tp4Formatif: normalizeScore(r.tp4Formatif, minVal),
        nilaiSas: normalizeScore(r.nilaiSas, minVal),
        uploadedAt: now,
      };

      if (existingIdx >= 0) {
        db.gradeEntries[existingIdx] = entry;
      } else {
        db.gradeEntries.push(entry);
        createdNewStudents++;
      }
    });

    db.lastSyncedAt = now;
    saveLocalDb(db);
    return {
      state: buildResponse(db),
      diagnostic: {
        totalProcessed: rows.length,
        matchedWithAttendance,
        createdNewStudents,
        unmatchedNisList,
        timestamp: now,
      },
    };
  },

  addManualStudent(body: Record<string, unknown>): AppStateResponse {
    const db = loadLocalDb();
    const nis = String(body.nis ?? '').trim();
    const nisn = String(body.nisn ?? '').trim();
    const nama = String(body.nama ?? '').trim();
    if (!nis || !nama) throw new Error('NIS dan Nama siswa wajib diisi.');

    const now = new Date().toISOString();
    const kelas = String(body.kelas ?? 'X-A').trim();
    const jenisKelamin = normalizeGender(body.jenisKelamin ?? 'L');
    const attIdx = db.attendanceMaster.findIndex((a) => a.nis === nis);
    const totalKehadiran = Math.min(
      db.formulaConfig.hariEfektif,
      normalizeCount(body.totalKehadiran ?? db.formulaConfig.hariEfektif)
    );
    const attRecord: AttendanceMasterRecord = {
      nis,
      nisn: nisn || '-',
      nama,
      kelas,
      jenisKelamin,
      totalKehadiran,
      sakit: normalizeCount(body.sakit ?? 0),
      izin: normalizeCount(body.izin ?? 0),
      alpa: normalizeCount(body.alpa ?? 0),
      source: 'Input Manual + DB Absensi',
      updatedAt: now,
    };
    if (attIdx >= 0) {
      db.attendanceMaster[attIdx] = attRecord;
    } else {
      db.attendanceMaster.push(attRecord);
    }

    const minVal = db.formulaConfig.nilaiMinimalKosongNol ?? 40;
    db.gradeEntries.push({
      id: `std-${Date.now()}`,
      nis,
      nisn: nisn || '-',
      nama,
      kelas,
      jenisKelamin,
      tp1Praktek: normalizeScore(body.tp1Praktek, minVal),
      tp1Formatif: normalizeScore(body.tp1Formatif, minVal),
      tp2Praktek: normalizeScore(body.tp2Praktek, minVal),
      tp2Formatif: normalizeScore(body.tp2Formatif, minVal),
      tp3Praktek: normalizeScore(body.tp3Praktek, minVal),
      tp3Formatif: normalizeScore(body.tp3Formatif, minVal),
      tp4Praktek: normalizeScore(body.tp4Praktek, minVal),
      tp4Formatif: normalizeScore(body.tp4Formatif, minVal),
      nilaiSas: normalizeScore(body.nilaiSas, minVal),
      uploadedAt: now,
    });

    db.lastSyncedAt = now;
    saveLocalDb(db);
    return buildResponse(db);
  },

  updateStudentGrades(id: string, patch: Partial<GradeEntryRecord>): AppStateResponse {
    const db = loadLocalDb();
    const idx = db.gradeEntries.findIndex((g) => g.id === id);
    if (idx === -1) throw new Error('Siswa tidak ditemukan.');
    const current = db.gradeEntries[idx];
    const minVal = db.formulaConfig.nilaiMinimalKosongNol ?? 40;
    db.gradeEntries[idx] = {
      ...current,
      tp1Praktek: patch.tp1Praktek !== undefined ? normalizeScore(patch.tp1Praktek, minVal) : current.tp1Praktek,
      tp1Formatif: patch.tp1Formatif !== undefined ? normalizeScore(patch.tp1Formatif, minVal) : current.tp1Formatif,
      tp2Praktek: patch.tp2Praktek !== undefined ? normalizeScore(patch.tp2Praktek, minVal) : current.tp2Praktek,
      tp2Formatif: patch.tp2Formatif !== undefined ? normalizeScore(patch.tp2Formatif, minVal) : current.tp2Formatif,
      tp3Praktek: patch.tp3Praktek !== undefined ? normalizeScore(patch.tp3Praktek, minVal) : current.tp3Praktek,
      tp3Formatif: patch.tp3Formatif !== undefined ? normalizeScore(patch.tp3Formatif, minVal) : current.tp3Formatif,
      tp4Praktek: patch.tp4Praktek !== undefined ? normalizeScore(patch.tp4Praktek, minVal) : current.tp4Praktek,
      tp4Formatif: patch.tp4Formatif !== undefined ? normalizeScore(patch.tp4Formatif, minVal) : current.tp4Formatif,
      nilaiSas: patch.nilaiSas !== undefined ? normalizeScore(patch.nilaiSas, minVal) : current.nilaiSas,
    };
    saveLocalDb(db);
    return buildResponse(db);
  },

  deleteStudent(id: string): AppStateResponse {
    const db = loadLocalDb();
    db.gradeEntries = db.gradeEntries.filter((g) => g.id !== id);
    saveLocalDb(db);
    return buildResponse(db);
  },

  syncInternal(): { message: string; state: AppStateResponse } {
    const db = loadLocalDb();
    const now = new Date().toISOString();
    db.attendanceMaster = db.attendanceMaster.map((r) => ({ ...r, updatedAt: now }));
    db.lastSyncedAt = now;
    saveLocalDb(db);
    return {
      message: `Sinkronisasi otomatis selesai (${db.attendanceMaster.length} data kehadiran terhubung).`,
      state: buildResponse(db),
    };
  },

  importAttendance(
    rows: Array<Record<string, unknown>>,
    sourceName: string
  ): { message: string; state: AppStateResponse } {
    const db = loadLocalDb();
    const now = new Date().toISOString();
    let updated = 0;
    let added = 0;

    for (const row of rows) {
      const nis = String(row.nis ?? '').trim();
      const nisn = String(row.nisn ?? '').trim();
      if (!nis && !nisn) continue;
      const idx = db.attendanceMaster.findIndex(
        (a) => (nis && a.nis === nis) || (nisn && a.nisn === nisn)
      );
      const nextRec: AttendanceMasterRecord = {
        nis: nis || (idx >= 0 ? db.attendanceMaster[idx].nis : `NIS-${Date.now()}`),
        nisn: nisn || (idx >= 0 ? db.attendanceMaster[idx].nisn : '-'),
        nama: String(row.nama ?? (idx >= 0 ? db.attendanceMaster[idx].nama : 'Siswa Baru')).trim(),
        kelas: String(row.kelas ?? (idx >= 0 ? db.attendanceMaster[idx].kelas : 'X-A')).trim(),
        jenisKelamin: row.jenisKelamin
          ? normalizeGender(row.jenisKelamin)
          : idx >= 0
          ? db.attendanceMaster[idx].jenisKelamin
          : 'L',
        totalKehadiran: normalizeCount(row.totalKehadiran),
        sakit: normalizeCount(row.sakit),
        izin: normalizeCount(row.izin),
        alpa: normalizeCount(row.alpa),
        source: sourceName.trim() || 'Import File Database Absensi',
        updatedAt: now,
      };
      if (idx >= 0) {
        db.attendanceMaster[idx] = nextRec;
        updated++;
      } else {
        db.attendanceMaster.push(nextRec);
        added++;
      }
    }

    db.lastSyncedAt = now;
    saveLocalDb(db);
    return {
      message: `Database absensi diperbarui: ${updated} diperbarui, ${added} siswa baru ditambahkan.`,
      state: buildResponse(db),
    };
  },

  updateAttendanceRow(nis: string, patch: Partial<AttendanceMasterRecord>): AppStateResponse {
    const db = loadLocalDb();
    const idx = db.attendanceMaster.findIndex((a) => a.nis === nis.trim());
    if (idx === -1) throw new Error('Data absensi siswa tidak ditemukan.');
    const now = new Date().toISOString();
    db.attendanceMaster[idx] = {
      ...db.attendanceMaster[idx],
      totalKehadiran:
        patch.totalKehadiran !== undefined
          ? Math.min(db.formulaConfig.hariEfektif, normalizeCount(patch.totalKehadiran))
          : db.attendanceMaster[idx].totalKehadiran,
      sakit: patch.sakit !== undefined ? normalizeCount(patch.sakit) : db.attendanceMaster[idx].sakit,
      izin: patch.izin !== undefined ? normalizeCount(patch.izin) : db.attendanceMaster[idx].izin,
      alpa: patch.alpa !== undefined ? normalizeCount(patch.alpa) : db.attendanceMaster[idx].alpa,
      updatedAt: now,
    };
    db.lastSyncedAt = now;
    saveLocalDb(db);
    return buildResponse(db);
  },

  resetDemo(): AppStateResponse {
    const fresh = createInitialDatabase();
    saveLocalDb(fresh);
    return buildResponse(fresh);
  },
};
