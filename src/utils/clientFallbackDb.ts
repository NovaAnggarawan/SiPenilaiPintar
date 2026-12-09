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
  GradingVersion,
  JenisKelamin,
  LocalHistorySnapshot,
  StudentRecord,
  UploadMatchDiagnostic,
} from '../types/grading';
import type { ParsedGradeRow } from './fileParsers';
import {
  DEFAULT_FORMULA_CONFIG,
  normalizeFormulaConfig,
  resolveEffectiveFormulaForClass,
} from './formulaEngine';

const STORAGE_KEY = 'sinilai_hadir_db_v2';
const CLEARED_FLAG_KEY = 'sinilai_hadir_cleared_v1';
const VERSION_STORAGE_KEY = 'sinilai_hadir_version_v1';
const HISTORY_STORAGE_KEY = 'sinilai_hadir_history_v1';

export interface AppStateResponse {
  students: StudentRecord[];
  attendanceRecords: AttendanceMasterRecord[];
  formulaConfig: FormulaConfig;
  attendanceDbStatus: AttendanceDbStatus;
}

export interface LocalBackupPayload {
  app: 'SiNilai Hadir';
  version: 2;
  exportedAt: string;
  gradingVersion: GradingVersion;
  formulaConfig: FormulaConfig;
  attendanceRecords: AttendanceMasterRecord[];
  gradeEntries: GradeEntryRecord[];
}

function normalizeScore(val: unknown): number {
  if (val === null || val === undefined) return 0;
  const trimmed = String(val).trim();
  if (trimmed === '' || trimmed === '-') return 0;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(100, Math.round(num));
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
        parsed.formulaConfig
      ) {
        if (
          parsed.formulaConfig.maxNilaiKehadiran === undefined ||
          parsed.formulaConfig.bobotKehadiranKomponen === undefined ||
          parsed.formulaConfig.bobotNilaiAsliKomponen === undefined ||
          parsed.formulaConfig.bobotHadir === undefined ||
          parsed.formulaConfig.nilaiMaksimalKosong === undefined ||
          parsed.formulaConfig.batasNilaiRendah === undefined ||
          parsed.formulaConfig.minNilaiNaikRendah === undefined ||
          parsed.formulaConfig.batasNilaiBawah === undefined ||
          parsed.formulaConfig.maxNilaiDiBawahBatas === undefined ||
          parsed.formulaConfig.maxNilaiPraktekFormatif === undefined ||
          parsed.formulaConfig.minNilaiRapot === undefined ||
          parsed.formulaConfig.maxNilaiRapot === undefined ||
          parsed.formulaConfig.modePembatasanRapotMaks === undefined
        ) {
          const prevCfg = { ...parsed.formulaConfig } as Partial<FormulaConfig>;
          if (prevCfg.minNilaiNaikRendah === undefined && prevCfg.nilaiMaksimalKosong === 70) {
            prevCfg.nilaiMaksimalKosong = 60;
          }
          parsed.formulaConfig = normalizeFormulaConfig(
            prevCfg,
            DEFAULT_FORMULA_CONFIG
          );
          saveLocalDb(parsed);
        }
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

function loadHistoryList(): LocalHistorySnapshot[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as LocalHistorySnapshot[];
  } catch {
    return [];
  }
}

function saveHistoryList(list: LocalHistorySnapshot[]): void {
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(list.slice(0, 30)));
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
  getSavedGradingVersion(): GradingVersion {
    try {
      const v = window.localStorage.getItem(VERSION_STORAGE_KEY);
      if (
        v === 'raw' ||
        v === 'weighted' ||
        v === 'attendance_rank' ||
        v === 'raw_weighted' ||
        v === 'tp80_absen20' ||
        v === 'v6_tp50_sas30_absen20'
      ) {
        return v;
      }
    } catch {
      // Ignore storage errors
    }
    return 'weighted';
  },

  saveGradingVersion(version: GradingVersion): void {
    try {
      window.localStorage.setItem(VERSION_STORAGE_KEY, version);
    } catch {
      // Ignore storage errors
    }
  },

  markCleared(cleared: boolean): void {
    try {
      if (cleared) {
        window.localStorage.setItem(CLEARED_FLAG_KEY, '1');
      } else {
        window.localStorage.removeItem(CLEARED_FLAG_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  },

  hasRestorableData(): boolean {
    try {
      if (window.localStorage.getItem(CLEARED_FLAG_KEY) === '1') {
        return false;
      }
      const db = loadLocalDb();
      return db.gradeEntries.length > 0 || db.attendanceMaster.length > 0;
    } catch {
      return false;
    }
  },

  syncFromServerState(payload: {
    students: StudentRecord[];
    attendanceRecords: AttendanceMasterRecord[];
    formulaConfig: FormulaConfig;
    lastSyncedAt?: string;
  }): void {
    const db = loadLocalDb();
    const now = payload.lastSyncedAt || new Date().toISOString();
    db.formulaConfig = normalizeFormulaConfig(payload.formulaConfig, db.formulaConfig);
    db.attendanceMaster = payload.attendanceRecords.map((a) => ({ ...a }));
    db.gradeEntries = payload.students.map((s) => ({
      id: s.id,
      nis: s.nis,
      nisn: s.nisn,
      nama: s.nama,
      kelas: s.kelas,
      jenisKelamin: s.jenisKelamin,
      tp1Praktek: normalizeScore(s.tp1Praktek),
      tp1Formatif: normalizeScore(s.tp1Formatif),
      tp2Praktek: normalizeScore(s.tp2Praktek),
      tp2Formatif: normalizeScore(s.tp2Formatif),
      tp3Praktek: normalizeScore(s.tp3Praktek),
      tp3Formatif: normalizeScore(s.tp3Formatif),
      tp4Praktek: normalizeScore(s.tp4Praktek),
      tp4Formatif: normalizeScore(s.tp4Formatif),
      nilaiSas: normalizeScore(s.nilaiSas),
      uploadedAt: s.uploadedAt,
    }));
    db.lastSyncedAt = now;
    saveLocalDb(db);
    if (db.gradeEntries.length > 0 || db.attendanceMaster.length > 0) {
      this.markCleared(false);
    }
  },

  getRawRestorePayload(): {
    formulaConfig: FormulaConfig;
    attendanceRecords: AttendanceMasterRecord[];
    gradeEntries: GradeEntryRecord[];
  } {
    const db = loadLocalDb();
    return {
      formulaConfig: db.formulaConfig,
      attendanceRecords: db.attendanceMaster,
      gradeEntries: db.gradeEntries,
    };
  },

  buildBackupPayload(gradingVersion: GradingVersion): LocalBackupPayload {
    const db = loadLocalDb();
    return {
      app: 'SiNilai Hadir',
      version: 2,
      exportedAt: new Date().toISOString(),
      gradingVersion,
      formulaConfig: db.formulaConfig,
      attendanceRecords: db.attendanceMaster,
      gradeEntries: db.gradeEntries,
    };
  },

  restoreFromBackupPayload(raw: unknown): {
    state: AppStateResponse;
    gradingVersion?: GradingVersion;
    restoreRequestBody: {
      formulaConfig: FormulaConfig;
      attendanceRecords: AttendanceMasterRecord[];
      gradeEntries: GradeEntryRecord[];
    };
  } {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Format file backup JSON tidak valid.');
    }
    const obj = raw as Record<string, unknown>;
    const rawAttendance = Array.isArray(obj.attendanceRecords)
      ? obj.attendanceRecords
      : Array.isArray(obj.attendanceMaster)
      ? obj.attendanceMaster
      : null;
    const rawGrades = Array.isArray(obj.gradeEntries)
      ? obj.gradeEntries
      : Array.isArray(obj.students)
      ? obj.students
      : null;

    if (!rawAttendance && !rawGrades) {
      throw new Error('File backup tidak memuat data siswa atau absensi.');
    }

    const db = createInitialDatabase();
    const now = new Date().toISOString();
    if (obj.formulaConfig && typeof obj.formulaConfig === 'object') {
      db.formulaConfig = normalizeFormulaConfig(
        obj.formulaConfig as Partial<FormulaConfig>,
        DEFAULT_FORMULA_CONFIG
      );
    }

    db.attendanceMaster = ((rawAttendance ?? []) as Array<Record<string, unknown>>)
      .map((row, idx): AttendanceMasterRecord | null => {
        const nis = String(row.nis ?? '').trim();
        const nisn = String(row.nisn ?? '-').trim();
        if (!nis && !nisn) return null;
        return {
          nis: nis || `NIS-${idx + 1}`,
          nisn: nisn || '-',
          nama: String(row.nama ?? 'Siswa').trim(),
          kelas: String(row.kelas ?? 'X-A').trim(),
          jenisKelamin: normalizeGender(row.jenisKelamin ?? 'L'),
          totalKehadiran: Math.min(
            resolveEffectiveFormulaForClass(
              db.formulaConfig,
              String(row.kelas ?? 'X-A').trim()
            ).config.hariEfektif,
            normalizeCount(row.totalKehadiran ?? 0)
          ),
          sakit: normalizeCount(row.sakit ?? 0),
          izin: normalizeCount(row.izin ?? 0),
          alpa: normalizeCount(row.alpa ?? 0),
          source: String(row.source ?? row.attendanceSource ?? 'Backup Lokal').trim(),
          updatedAt: String(row.updatedAt ?? row.lastAttendanceSync ?? now),
        };
      })
      .filter((r): r is AttendanceMasterRecord => r !== null);

    db.gradeEntries = ((rawGrades ?? []) as Array<Record<string, unknown>>)
      .map((row, idx): GradeEntryRecord | null => {
        const nis = String(row.nis ?? '').trim();
        const nisn = String(row.nisn ?? '-').trim();
        const nama = String(row.nama ?? '').trim();
        if (!nis && !nisn && !nama) return null;
        return {
          id: String(row.id ?? `std-${Date.now()}-${idx}`),
          nis: nis || `UPL-${idx + 1}`,
          nisn: nisn || '-',
          nama: nama || 'Siswa',
          kelas: String(row.kelas ?? 'X-A').trim(),
          jenisKelamin: normalizeGender(row.jenisKelamin ?? 'L'),
          tp1Praktek: normalizeScore(row.tp1Praktek),
          tp1Formatif: normalizeScore(row.tp1Formatif),
          tp2Praktek: normalizeScore(row.tp2Praktek),
          tp2Formatif: normalizeScore(row.tp2Formatif),
          tp3Praktek: normalizeScore(row.tp3Praktek),
          tp3Formatif: normalizeScore(row.tp3Formatif),
          tp4Praktek: normalizeScore(row.tp4Praktek),
          tp4Formatif: normalizeScore(row.tp4Formatif),
          nilaiSas: normalizeScore(row.nilaiSas),
          uploadedAt: row.uploadedAt ? String(row.uploadedAt) : now,
        };
      })
      .filter((r): r is GradeEntryRecord => r !== null);

    db.lastSyncedAt = now;
    saveLocalDb(db);
    this.markCleared(false);

    const restoredVersion =
      obj.gradingVersion === 'raw' ||
      obj.gradingVersion === 'weighted' ||
      obj.gradingVersion === 'attendance_rank' ||
      obj.gradingVersion === 'raw_weighted' ||
      obj.gradingVersion === 'tp80_absen20' ||
      obj.gradingVersion === 'v6_tp50_sas30_absen20'
        ? obj.gradingVersion
        : undefined;
    if (restoredVersion) {
      this.saveGradingVersion(restoredVersion);
    }

    return {
      state: buildResponse(db),
      gradingVersion: restoredVersion,
      restoreRequestBody: {
        formulaConfig: db.formulaConfig,
        attendanceRecords: db.attendanceMaster,
        gradeEntries: db.gradeEntries,
      },
    };
  },

  getState(): AppStateResponse {
    return buildResponse(loadLocalDb());
  },

  saveFormula(incoming: FormulaConfig): AppStateResponse {
    const db = loadLocalDb();
    db.formulaConfig = normalizeFormulaConfig(incoming, db.formulaConfig);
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
        tp1Praktek: normalizeScore(r.tp1Praktek),
        tp1Formatif: normalizeScore(r.tp1Formatif),
        tp2Praktek: normalizeScore(r.tp2Praktek),
        tp2Formatif: normalizeScore(r.tp2Formatif),
        tp3Praktek: normalizeScore(r.tp3Praktek),
        tp3Formatif: normalizeScore(r.tp3Formatif),
        tp4Praktek: normalizeScore(r.tp4Praktek),
        tp4Formatif: normalizeScore(r.tp4Formatif),
        nilaiSas: normalizeScore(r.nilaiSas),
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
    const classHariEfektif = resolveEffectiveFormulaForClass(
      db.formulaConfig,
      kelas
    ).config.hariEfektif;
    const totalKehadiran = Math.min(
      classHariEfektif,
      normalizeCount(body.totalKehadiran ?? classHariEfektif)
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

    db.gradeEntries.push({
      id: `std-${Date.now()}`,
      nis,
      nisn: nisn || '-',
      nama,
      kelas,
      jenisKelamin,
      tp1Praktek: normalizeScore(body.tp1Praktek),
      tp1Formatif: normalizeScore(body.tp1Formatif),
      tp2Praktek: normalizeScore(body.tp2Praktek),
      tp2Formatif: normalizeScore(body.tp2Formatif),
      tp3Praktek: normalizeScore(body.tp3Praktek),
      tp3Formatif: normalizeScore(body.tp3Formatif),
      tp4Praktek: normalizeScore(body.tp4Praktek),
      tp4Formatif: normalizeScore(body.tp4Formatif),
      nilaiSas: normalizeScore(body.nilaiSas),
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
    db.gradeEntries[idx] = {
      ...current,
      tp1Praktek: patch.tp1Praktek !== undefined ? normalizeScore(patch.tp1Praktek) : current.tp1Praktek,
      tp1Formatif: patch.tp1Formatif !== undefined ? normalizeScore(patch.tp1Formatif) : current.tp1Formatif,
      tp2Praktek: patch.tp2Praktek !== undefined ? normalizeScore(patch.tp2Praktek) : current.tp2Praktek,
      tp2Formatif: patch.tp2Formatif !== undefined ? normalizeScore(patch.tp2Formatif) : current.tp2Formatif,
      tp3Praktek: patch.tp3Praktek !== undefined ? normalizeScore(patch.tp3Praktek) : current.tp3Praktek,
      tp3Formatif: patch.tp3Formatif !== undefined ? normalizeScore(patch.tp3Formatif) : current.tp3Formatif,
      tp4Praktek: patch.tp4Praktek !== undefined ? normalizeScore(patch.tp4Praktek) : current.tp4Praktek,
      tp4Formatif: patch.tp4Formatif !== undefined ? normalizeScore(patch.tp4Formatif) : current.tp4Formatif,
      nilaiSas: patch.nilaiSas !== undefined ? normalizeScore(patch.nilaiSas) : current.nilaiSas,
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
          ? Math.min(
              resolveEffectiveFormulaForClass(
                db.formulaConfig,
                db.attendanceMaster[idx].kelas
              ).config.hariEfektif,
              normalizeCount(patch.totalKehadiran)
            )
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
    this.markCleared(true);
    return buildResponse(fresh);
  },

  getHistoryList(): LocalHistorySnapshot[] {
    return loadHistoryList();
  },

  saveToHistory(params: {
    label: string;
    reason: 'clear' | 'manual' | 'before_restore';
    gradingVersion: GradingVersion;
    students: StudentRecord[];
    attendanceRecords: AttendanceMasterRecord[];
    formulaConfig: FormulaConfig;
  }): LocalHistorySnapshot | null {
    if (params.students.length === 0 && params.attendanceRecords.length === 0) {
      return null;
    }

    const classes = Array.from(
      new Set([
        ...params.students.map((s) => s.kelas).filter(Boolean),
        ...params.attendanceRecords.map((a) => a.kelas).filter(Boolean),
      ])
    ).sort();

    const snapshot: LocalHistorySnapshot = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      savedAt: new Date().toISOString(),
      label: params.label,
      reason: params.reason,
      gradingVersion: params.gradingVersion,
      schoolMeta: { ...params.formulaConfig.schoolMeta },
      studentCount: params.students.length,
      attendanceCount: params.attendanceRecords.length,
      classesSummary: classes.length > 0 ? classes.join(', ') : '-',
      formulaConfig: normalizeFormulaConfig(params.formulaConfig, DEFAULT_FORMULA_CONFIG),
      attendanceRecords: params.attendanceRecords.map((a) => ({ ...a })),
      gradeEntries: params.students.map((s) => ({
        id: s.id,
        nis: s.nis,
        nisn: s.nisn,
        nama: s.nama,
        kelas: s.kelas,
        jenisKelamin: s.jenisKelamin,
        tp1Praktek: normalizeScore(s.tp1Praktek),
        tp1Formatif: normalizeScore(s.tp1Formatif),
        tp2Praktek: normalizeScore(s.tp2Praktek),
        tp2Formatif: normalizeScore(s.tp2Formatif),
        tp3Praktek: normalizeScore(s.tp3Praktek),
        tp3Formatif: normalizeScore(s.tp3Formatif),
        tp4Praktek: normalizeScore(s.tp4Praktek),
        tp4Formatif: normalizeScore(s.tp4Formatif),
        nilaiSas: normalizeScore(s.nilaiSas),
        uploadedAt: s.uploadedAt,
      })),
    };

    const current = loadHistoryList();
    saveHistoryList([snapshot, ...current]);
    return snapshot;
  },

  deleteHistoryItem(id: string): LocalHistorySnapshot[] {
    const next = loadHistoryList().filter((item) => item.id !== id);
    saveHistoryList(next);
    return next;
  },

  clearAllHistory(): LocalHistorySnapshot[] {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return [];
  },

  restoreHistorySnapshot(snapshot: LocalHistorySnapshot): {
    state: AppStateResponse;
    gradingVersion: GradingVersion;
    restoreRequestBody: {
      formulaConfig: FormulaConfig;
      attendanceRecords: AttendanceMasterRecord[];
      gradeEntries: GradeEntryRecord[];
    };
  } {
    const restored = this.restoreFromBackupPayload({
      gradingVersion: snapshot.gradingVersion,
      formulaConfig: snapshot.formulaConfig,
      attendanceRecords: snapshot.attendanceRecords,
      gradeEntries: snapshot.gradeEntries,
    });
    return {
      state: restored.state,
      gradingVersion: restored.gradingVersion ?? snapshot.gradingVersion,
      restoreRequestBody: restored.restoreRequestBody,
    };
  },
};
