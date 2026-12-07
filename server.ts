import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  createInitialDatabase,
  mergeGradesWithAttendance,
  type AttendanceMasterRecord,
  type GradeEntryRecord,
  type SchoolDatabaseSchema,
} from './server/seedData';
import type {
  FormulaConfig,
  JenisKelamin,
} from './src/types/grading';
import { DEFAULT_FORMULA_CONFIG } from './src/utils/formulaEngine';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'school-db.json');

function normalizeScore(val: unknown, minVal = 40): number {
  if (val === null || val === undefined) return minVal;
  const trimmed = String(val).trim();
  if (trimmed === '' || trimmed === '-') return minVal;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return minVal;
  return Math.min(100, Math.max(minVal, Math.round(num)));
}

function migrateLegacyGradeEntries(db: SchoolDatabaseSchema): boolean {
  let migrated = false;

  if (
    !db.formulaConfig ||
    db.formulaConfig.minNilaiHadirPenuh === undefined ||
    db.formulaConfig.nilaiMinimalKosongNol === undefined
  ) {
    const prev = (db.formulaConfig || {}) as Partial<FormulaConfig>;
    db.formulaConfig = {
      ...DEFAULT_FORMULA_CONFIG,
      hariEfektif: prev.hariEfektif || DEFAULT_FORMULA_CONFIG.hariEfektif,
      bobotTP: prev.bobotTP ?? DEFAULT_FORMULA_CONFIG.bobotTP,
      bobotSAS: prev.bobotSAS ?? DEFAULT_FORMULA_CONFIG.bobotSAS,
      penaltiAlpaPerHari:
        prev.penaltiAlpaPerHari ?? DEFAULT_FORMULA_CONFIG.penaltiAlpaPerHari,
      schoolMeta: {
        ...DEFAULT_FORMULA_CONFIG.schoolMeta,
        ...(prev.schoolMeta || {}),
      },
    };
    migrated = true;
  }

  const minVal = db.formulaConfig.nilaiMinimalKosongNol ?? 40;

  db.gradeEntries = db.gradeEntries.map((entry) => {
    const raw = entry as GradeEntryRecord & {
      tp1?: number;
      tp2?: number;
      tp3?: number;
      tp4?: number;
    };
    const nextEntry: GradeEntryRecord = {
      id: raw.id,
      nis: raw.nis,
      nisn: raw.nisn,
      nama: raw.nama,
      kelas: raw.kelas,
      jenisKelamin: raw.jenisKelamin,
      tp1Praktek: normalizeScore(raw.tp1Praktek ?? raw.tp1, minVal),
      tp1Formatif: normalizeScore(raw.tp1Formatif ?? raw.tp1, minVal),
      tp2Praktek: normalizeScore(raw.tp2Praktek ?? raw.tp2, minVal),
      tp2Formatif: normalizeScore(raw.tp2Formatif ?? raw.tp2, minVal),
      tp3Praktek: normalizeScore(raw.tp3Praktek ?? raw.tp3, minVal),
      tp3Formatif: normalizeScore(raw.tp3Formatif ?? raw.tp3, minVal),
      tp4Praktek: normalizeScore(raw.tp4Praktek ?? raw.tp4, minVal),
      tp4Formatif: normalizeScore(raw.tp4Formatif ?? raw.tp4, minVal),
      nilaiSas: normalizeScore(raw.nilaiSas, minVal),
      uploadedAt: raw.uploadedAt,
    };

    if (
      raw.tp1Praktek !== nextEntry.tp1Praktek ||
      raw.tp1Formatif !== nextEntry.tp1Formatif ||
      raw.tp2Praktek !== nextEntry.tp2Praktek ||
      raw.tp2Formatif !== nextEntry.tp2Formatif ||
      raw.tp3Praktek !== nextEntry.tp3Praktek ||
      raw.tp3Formatif !== nextEntry.tp3Formatif ||
      raw.tp4Praktek !== nextEntry.tp4Praktek ||
      raw.tp4Formatif !== nextEntry.tp4Formatif ||
      raw.nilaiSas !== nextEntry.nilaiSas
    ) {
      migrated = true;
    }

    return nextEntry;
  });

  return migrated;
}

function ensureDb(): SchoolDatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as SchoolDatabaseSchema;
    if (migrateLegacyGradeEntries(parsed)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(parsed, null, 2), 'utf-8');
    }
    return parsed;
  } catch {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function saveDb(db: SchoolDatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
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

function buildStateResponse(db: SchoolDatabaseSchema) {
  return {
    students: mergeGradesWithAttendance(db),
    attendanceRecords: db.attendanceMaster,
    formulaConfig: db.formulaConfig,
    attendanceDbStatus: {
      connected: true,
      databaseName: db.databaseName,
      endpointPath: '/api/attendance',
      totalRecords: db.attendanceMaster.length,
      lastSyncedAt: db.lastSyncedAt,
      hariEfektif: db.formulaConfig.hariEfektif,
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/state', (_req, res) => {
    const db = ensureDb();
    res.json(buildStateResponse(db));
  });

  app.get('/api/attendance', (req, res) => {
    const db = ensureDb();
    const kelas = typeof req.query.kelas === 'string' ? req.query.kelas.trim() : '';
    const records =
      kelas && kelas !== 'ALL'
        ? db.attendanceMaster.filter((r) => r.kelas.toLowerCase() === kelas.toLowerCase())
        : db.attendanceMaster;
    res.json({
      databaseName: db.databaseName,
      lastSyncedAt: db.lastSyncedAt,
      hariEfektif: db.formulaConfig.hariEfektif,
      records,
    });
  });

  app.post('/api/attendance/sync', async (req, res) => {
    const db = ensureDb();
    const { externalUrl, sourceLabel } = req.body as {
      externalUrl?: string;
      sourceLabel?: string;
    };

    const now = new Date().toISOString();

    if (externalUrl && typeof externalUrl === 'string' && externalUrl.trim()) {
      try {
        const parsed = new URL(externalUrl.trim());
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          return res.status(400).json({ error: 'Protokol URL harus http atau https.' });
        }
        const response = await fetch(parsed.toString(), { signal: AbortSignal.timeout(8000) });
        if (!response.ok) {
          return res
            .status(502)
            .json({ error: `Gagal mengambil data dari endpoint absensi (HTTP ${response.status}).` });
        }
        const payload = await response.json();
        const list = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.records)
          ? payload.records
          : null;
        if (!list) {
          return res
            .status(400)
            .json({ error: 'Format JSON endpoint harus berupa array atau { records: [...] }.' });
        }
        let upserted = 0;
        for (const item of list) {
          const nis = String(item.nis ?? item.NIS ?? '').trim();
          const nisn = String(item.nisn ?? item.NISN ?? '').trim();
          if (!nis && !nisn) continue;
          const idx = db.attendanceMaster.findIndex(
            (a) => (nis && a.nis === nis) || (nisn && a.nisn === nisn)
          );
          const nextRec: AttendanceMasterRecord = {
            nis: nis || (idx >= 0 ? db.attendanceMaster[idx].nis : ''),
            nisn: nisn || (idx >= 0 ? db.attendanceMaster[idx].nisn : ''),
            nama: String(
              item.nama ?? item.NAMA ?? (idx >= 0 ? db.attendanceMaster[idx].nama : 'Siswa')
            ).trim(),
            kelas: String(
              item.kelas ?? item.KELAS ?? (idx >= 0 ? db.attendanceMaster[idx].kelas : 'X-A')
            ).trim(),
            jenisKelamin: normalizeGender(
              item.jenisKelamin ?? item.JENIS_KELAMIN ?? item.jk ?? 'L'
            ),
            totalKehadiran: normalizeCount(
              item.totalKehadiran ?? item.TOTAL_KEHADIRAN ?? item.hadir ?? 0
            ),
            sakit: normalizeCount(item.sakit ?? item.S ?? 0),
            izin: normalizeCount(item.izin ?? item.I ?? 0),
            alpa: normalizeCount(item.alpa ?? item.A ?? 0),
            source: sourceLabel?.trim() || `API Eksternal (${parsed.hostname})`,
            updatedAt: now,
          };
          if (idx >= 0) {
            db.attendanceMaster[idx] = nextRec;
          } else {
            db.attendanceMaster.push(nextRec);
          }
          upserted++;
        }
        db.lastSyncedAt = now;
        saveDb(db);
        return res.json({
          message: `Sinkronisasi API eksternal berhasil (${upserted} data absensi diperbarui).`,
          ...buildStateResponse(db),
        });
      } catch (err) {
        return res.status(500).json({
          error:
            err instanceof Error ? err.message : 'Gagal terhubung ke endpoint database absensi.',
        });
      }
    }

    db.attendanceMaster = db.attendanceMaster.map((rec) => ({
      ...rec,
      updatedAt: now,
    }));
    db.lastSyncedAt = now;
    saveDb(db);

    return res.json({
      message: `Sinkronisasi otomatis selesai (${db.attendanceMaster.length} data kehadiran terhubung).`,
      ...buildStateResponse(db),
    });
  });

  app.post('/api/attendance/import', (req, res) => {
    const db = ensureDb();
    const { records, sourceName, hariEfektif } = req.body as {
      records?: Array<Record<string, unknown>>;
      sourceName?: string;
      hariEfektif?: number;
    };

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ error: 'Data absensi kosong atau tidak valid.' });
    }

    const now = new Date().toISOString();
    let updatedCount = 0;
    let addedCount = 0;

    if (hariEfektif && Number.isFinite(Number(hariEfektif)) && Number(hariEfektif) > 0) {
      db.formulaConfig.hariEfektif = Math.round(Number(hariEfektif));
    }

    for (const row of records) {
      const nis = String(row.nis ?? '').trim();
      const nisn = String(row.nisn ?? '').trim();
      if (!nis && !nisn) continue;

      const idx = db.attendanceMaster.findIndex(
        (a) => (nis && a.nis === nis) || (nisn && a.nisn === nisn)
      );

      const newRec: AttendanceMasterRecord = {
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
        source: sourceName?.trim() || 'Import File Database Absensi',
        updatedAt: now,
      };

      if (idx >= 0) {
        db.attendanceMaster[idx] = newRec;
        updatedCount++;
      } else {
        db.attendanceMaster.push(newRec);
        addedCount++;
      }
    }

    db.lastSyncedAt = now;
    saveDb(db);

    return res.json({
      message: `Database absensi diperbarui: ${updatedCount} diperbarui, ${addedCount} siswa baru ditambahkan.`,
      ...buildStateResponse(db),
    });
  });

  app.patch('/api/attendance/:nis', (req, res) => {
    const db = ensureDb();
    const targetNis = req.params.nis.trim();
    const idx = db.attendanceMaster.findIndex((a) => a.nis === targetNis);
    if (idx === -1) {
      return res.status(404).json({ error: 'Data absensi siswa tidak ditemukan.' });
    }

    const body = req.body as Partial<AttendanceMasterRecord>;
    const now = new Date().toISOString();
    db.attendanceMaster[idx] = {
      ...db.attendanceMaster[idx],
      totalKehadiran:
        body.totalKehadiran !== undefined
          ? Math.min(db.formulaConfig.hariEfektif, normalizeCount(body.totalKehadiran))
          : db.attendanceMaster[idx].totalKehadiran,
      sakit: body.sakit !== undefined ? normalizeCount(body.sakit) : db.attendanceMaster[idx].sakit,
      izin: body.izin !== undefined ? normalizeCount(body.izin) : db.attendanceMaster[idx].izin,
      alpa: body.alpa !== undefined ? normalizeCount(body.alpa) : db.attendanceMaster[idx].alpa,
      updatedAt: now,
    };
    db.lastSyncedAt = now;
    saveDb(db);

    return res.json(buildStateResponse(db));
  });

  app.post('/api/grades/upload', (req, res) => {
    const db = ensureDb();
    const { rows, mode } = req.body as {
      rows?: Array<Record<string, unknown>>;
      mode?: 'merge' | 'replace';
    };

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: 'Tidak ada baris nilai yang diupload.' });
    }

    const now = new Date().toISOString();
    const attendanceByNis = new Map(db.attendanceMaster.map((a) => [a.nis.trim(), a]));
    const attendanceByNisn = new Map(db.attendanceMaster.map((a) => [a.nisn.trim(), a]));

    let matchedWithAttendance = 0;
    let createdNewStudents = 0;
    const unmatchedNisList: string[] = [];

    if (mode === 'replace') {
      db.gradeEntries = [];
    }

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const nis = String(r.nis ?? '').trim();
      const nisn = String(r.nisn ?? '').trim();
      const nama = String(r.nama ?? '').trim();
      if (!nis && !nisn && !nama) continue;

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

      const minVal = db.formulaConfig.nilaiMinimalKosongNol ?? 40;
      const entry: GradeEntryRecord = {
        id: existingIdx >= 0 ? db.gradeEntries[existingIdx].id : `std-${Date.now()}-${i}`,
        nis: nis || matchedAtt?.nis || `UPL-${i + 1}`,
        nisn: nisn || matchedAtt?.nisn || '-',
        nama: nama || matchedAtt?.nama || 'Siswa Tanpa Nama',
        kelas: String(r.kelas ?? matchedAtt?.kelas ?? 'X-A').trim(),
        jenisKelamin: r.jenisKelamin
          ? normalizeGender(r.jenisKelamin)
          : matchedAtt?.jenisKelamin || 'L',
        tp1Praktek: normalizeScore(r.tp1Praktek ?? r.tp1, minVal),
        tp1Formatif: normalizeScore(r.tp1Formatif ?? r.tp1, minVal),
        tp2Praktek: normalizeScore(r.tp2Praktek ?? r.tp2, minVal),
        tp2Formatif: normalizeScore(r.tp2Formatif ?? r.tp2, minVal),
        tp3Praktek: normalizeScore(r.tp3Praktek ?? r.tp3, minVal),
        tp3Formatif: normalizeScore(r.tp3Formatif ?? r.tp3, minVal),
        tp4Praktek: normalizeScore(r.tp4Praktek ?? r.tp4, minVal),
        tp4Formatif: normalizeScore(r.tp4Formatif ?? r.tp4, minVal),
        nilaiSas: normalizeScore(r.nilaiSas, minVal),
        uploadedAt: now,
      };

      if (existingIdx >= 0) {
        db.gradeEntries[existingIdx] = entry;
      } else {
        db.gradeEntries.push(entry);
        createdNewStudents++;
      }
    }

    db.lastSyncedAt = now;
    saveDb(db);

    return res.json({
      diagnostic: {
        totalProcessed: rows.length,
        matchedWithAttendance,
        createdNewStudents,
        unmatchedNisList,
        timestamp: now,
      },
      ...buildStateResponse(db),
    });
  });

  app.patch('/api/students/:id', (req, res) => {
    const db = ensureDb();
    const idx = db.gradeEntries.findIndex((g) => g.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
    }

    const body = req.body as Partial<
      GradeEntryRecord & { totalKehadiran?: number; alpa?: number; sakit?: number; izin?: number }
    >;
    const current = db.gradeEntries[idx];
    const minVal = db.formulaConfig.nilaiMinimalKosongNol ?? 40;

    db.gradeEntries[idx] = {
      ...current,
      nis: body.nis !== undefined ? String(body.nis).trim() : current.nis,
      nisn: body.nisn !== undefined ? String(body.nisn).trim() : current.nisn,
      nama: body.nama !== undefined ? String(body.nama).trim() : current.nama,
      kelas: body.kelas !== undefined ? String(body.kelas).trim() : current.kelas,
      jenisKelamin:
        body.jenisKelamin !== undefined
          ? normalizeGender(body.jenisKelamin)
          : current.jenisKelamin,
      tp1Praktek:
        body.tp1Praktek !== undefined ? normalizeScore(body.tp1Praktek, minVal) : current.tp1Praktek,
      tp1Formatif:
        body.tp1Formatif !== undefined ? normalizeScore(body.tp1Formatif, minVal) : current.tp1Formatif,
      tp2Praktek:
        body.tp2Praktek !== undefined ? normalizeScore(body.tp2Praktek, minVal) : current.tp2Praktek,
      tp2Formatif:
        body.tp2Formatif !== undefined ? normalizeScore(body.tp2Formatif, minVal) : current.tp2Formatif,
      tp3Praktek:
        body.tp3Praktek !== undefined ? normalizeScore(body.tp3Praktek, minVal) : current.tp3Praktek,
      tp3Formatif:
        body.tp3Formatif !== undefined ? normalizeScore(body.tp3Formatif, minVal) : current.tp3Formatif,
      tp4Praktek:
        body.tp4Praktek !== undefined ? normalizeScore(body.tp4Praktek, minVal) : current.tp4Praktek,
      tp4Formatif:
        body.tp4Formatif !== undefined ? normalizeScore(body.tp4Formatif, minVal) : current.tp4Formatif,
      nilaiSas: body.nilaiSas !== undefined ? normalizeScore(body.nilaiSas, minVal) : current.nilaiSas,
    };

    if (
      body.totalKehadiran !== undefined ||
      body.alpa !== undefined ||
      body.sakit !== undefined ||
      body.izin !== undefined
    ) {
      const attIdx = db.attendanceMaster.findIndex((a) => a.nis === current.nis);
      const now = new Date().toISOString();
      if (attIdx >= 0) {
        db.attendanceMaster[attIdx] = {
          ...db.attendanceMaster[attIdx],
          totalKehadiran:
            body.totalKehadiran !== undefined
              ? Math.min(db.formulaConfig.hariEfektif, normalizeCount(body.totalKehadiran))
              : db.attendanceMaster[attIdx].totalKehadiran,
          sakit:
            body.sakit !== undefined
              ? normalizeCount(body.sakit)
              : db.attendanceMaster[attIdx].sakit,
          izin:
            body.izin !== undefined
              ? normalizeCount(body.izin)
              : db.attendanceMaster[attIdx].izin,
          alpa:
            body.alpa !== undefined
              ? normalizeCount(body.alpa)
              : db.attendanceMaster[attIdx].alpa,
          updatedAt: now,
        };
      }
      db.lastSyncedAt = now;
    }

    saveDb(db);
    return res.json(buildStateResponse(db));
  });

  app.post('/api/students', (req, res) => {
    const db = ensureDb();
    const body = req.body as Record<string, unknown>;
    const nis = String(body.nis ?? '').trim();
    const nisn = String(body.nisn ?? '').trim();
    const nama = String(body.nama ?? '').trim();

    if (!nis || !nama) {
      return res.status(400).json({ error: 'NIS dan Nama siswa wajib diisi.' });
    }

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
      tp1Praktek: normalizeScore(body.tp1Praktek ?? body.tp1, minVal),
      tp1Formatif: normalizeScore(body.tp1Formatif ?? body.tp1, minVal),
      tp2Praktek: normalizeScore(body.tp2Praktek ?? body.tp2, minVal),
      tp2Formatif: normalizeScore(body.tp2Formatif ?? body.tp2, minVal),
      tp3Praktek: normalizeScore(body.tp3Praktek ?? body.tp3, minVal),
      tp3Formatif: normalizeScore(body.tp3Formatif ?? body.tp3, minVal),
      tp4Praktek: normalizeScore(body.tp4Praktek ?? body.tp4, minVal),
      tp4Formatif: normalizeScore(body.tp4Formatif ?? body.tp4, minVal),
      nilaiSas: normalizeScore(body.nilaiSas, minVal),
      uploadedAt: now,
    });

    db.lastSyncedAt = now;
    saveDb(db);
    return res.json(buildStateResponse(db));
  });

  app.delete('/api/students/:id', (req, res) => {
    const db = ensureDb();
    db.gradeEntries = db.gradeEntries.filter((g) => g.id !== req.params.id);
    saveDb(db);
    return res.json(buildStateResponse(db));
  });

  app.put('/api/formula', (req, res) => {
    const db = ensureDb();
    const incoming = req.body as Partial<FormulaConfig>;

    const minKosong = Math.max(
      1,
      Math.min(75, Math.round(Number(incoming.nilaiMinimalKosongNol ?? db.formulaConfig.nilaiMinimalKosongNol ?? 40)))
    );
    const minHadirPenuh = Math.max(
      minKosong + 2,
      Math.min(100, Math.round(Number(incoming.minNilaiHadirPenuh ?? db.formulaConfig.minNilaiHadirPenuh ?? 86)))
    );
    const maxIzinSakit = Math.min(
      minHadirPenuh - 1,
      Math.max(minKosong + 1, Math.round(Number(incoming.maxNilaiIzinSakit ?? db.formulaConfig.maxNilaiIzinSakit ?? 85)))
    );
    const minIzinSakit = Math.min(
      maxIzinSakit,
      Math.max(minKosong + 1, Math.round(Number(incoming.minNilaiIzinSakit ?? db.formulaConfig.minNilaiIzinSakit ?? 75)))
    );
    const maxDenganAlpa = Math.min(
      minIzinSakit - 1,
      Math.max(minKosong, Math.round(Number(incoming.maxNilaiDenganAlpa ?? db.formulaConfig.maxNilaiDenganAlpa ?? 74)))
    );

    db.formulaConfig = {
      hariEfektif: Math.max(
        1,
        normalizeCount(incoming.hariEfektif ?? db.formulaConfig.hariEfektif)
      ),
      bobotTP: Math.max(0, Math.round(Number(incoming.bobotTP ?? db.formulaConfig.bobotTP))),
      bobotSAS: Math.max(0, Math.round(Number(incoming.bobotSAS ?? db.formulaConfig.bobotSAS))),
      nilaiMinimalKosongNol: minKosong,
      minNilaiHadirPenuh: minHadirPenuh,
      minNilaiIzinSakit: minIzinSakit,
      maxNilaiIzinSakit: maxIzinSakit,
      maxNilaiDenganAlpa: maxDenganAlpa,
      penaltiAlpaPerHari: Math.max(
        0,
        Math.round(Number(incoming.penaltiAlpaPerHari ?? db.formulaConfig.penaltiAlpaPerHari ?? 1))
      ),
      schoolMeta: {
        ...db.formulaConfig.schoolMeta,
        ...(incoming.schoolMeta || {}),
      },
    };
    saveDb(db);
    return res.json(buildStateResponse(db));
  });

  app.post('/api/grades/fill-missing', (_req, res) => {
    const db = ensureDb();
    const minVal = db.formulaConfig.nilaiMinimalKosongNol ?? 40;

    db.gradeEntries = db.gradeEntries.map((entry) => ({
      ...entry,
      tp1Praktek: normalizeScore(entry.tp1Praktek, minVal),
      tp1Formatif: normalizeScore(entry.tp1Formatif, minVal),
      tp2Praktek: normalizeScore(entry.tp2Praktek, minVal),
      tp2Formatif: normalizeScore(entry.tp2Formatif, minVal),
      tp3Praktek: normalizeScore(entry.tp3Praktek, minVal),
      tp3Formatif: normalizeScore(entry.tp3Formatif, minVal),
      tp4Praktek: normalizeScore(entry.tp4Praktek, minVal),
      tp4Formatif: normalizeScore(entry.tp4Formatif, minVal),
      nilaiSas: normalizeScore(entry.nilaiSas, minVal),
    }));

    saveDb(db);
    return res.json(buildStateResponse(db));
  });

  app.post('/api/reset-demo', (_req, res) => {
    const fresh = createInitialDatabase();
    saveDb(fresh);
    return res.json(buildStateResponse(fresh));
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SiNilai Hadir server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
