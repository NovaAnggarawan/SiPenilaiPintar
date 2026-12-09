import 'dotenv/config';
import crypto from 'crypto';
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
  GitHubRepo,
  GitHubUser,
  JenisKelamin,
} from './src/types/grading';
import {
  computeStudentReport,
  DEFAULT_FORMULA_CONFIG,
  normalizeFormulaConfig,
  resolveEffectiveFormulaForClass,
} from './src/utils/formulaEngine';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'school-db.json');

interface OAuthStateEntry {
  redirectUri: string;
  createdAt: number;
}

interface GitHubSessionEntry {
  accessToken: string;
  user: GitHubUser;
  createdAt: number;
}

const githubOauthStates = new Map<string, OAuthStateEntry>();
const githubSessions = new Map<string, GitHubSessionEntry>();

function pruneGitHubStores() {
  const now = Date.now();
  for (const [key, val] of githubOauthStates.entries()) {
    if (now - val.createdAt > 10 * 60 * 1000) {
      githubOauthStates.delete(key);
    }
  }
  for (const [key, val] of githubSessions.entries()) {
    if (now - val.createdAt > 24 * 60 * 60 * 1000) {
      githubSessions.delete(key);
    }
  }
}

function isAllowedPublicUrl(parsed: URL): boolean {
  if (!['http:', 'https:'].includes(parsed.protocol)) return false;
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host === '169.254.169.254' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return false;
  }
  if (/^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
    return false;
  }
  const m172 = host.match(/^172\.(\d+)\./);
  if (m172) {
    const oct = Number(m172[1]);
    if (oct >= 16 && oct <= 31) return false;
  }
  return true;
}

function getGitHubRedirectUri(originHint?: string): string {
  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl && appUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(appUrl);
      return `${parsed.origin}/auth/callback`;
    } catch {
      // Fallback below
    }
  }
  if (originHint) {
    try {
      const parsed = new URL(originHint);
      if (parsed.hostname.endsWith('.run.app') || parsed.hostname === 'localhost') {
        return `${parsed.origin}/auth/callback`;
      }
    } catch {
      // Ignore invalid hint
    }
  }
  return 'http://localhost:3000/auth/callback';
}

function getBearerSession(req: express.Request): { token: string; session: GitHubSessionEntry } | null {
  pruneGitHubStores();
  const auth = req.headers.authorization || '';
  const match = auth.match(/^Bearer\s+([a-f0-9]{32,128})$/i);
  if (!match) return null;
  const token = match[1];
  const session = githubSessions.get(token);
  if (!session) return null;
  return { token, session };
}

function isValidGitHubIdentifier(val: string): boolean {
  return /^[a-zA-Z0-9_.-]{1,100}$/.test(val) && !val.includes('..');
}

function isValidBranchName(val: string): boolean {
  return /^[a-zA-Z0-9_./-]{1,120}$/.test(val) && !val.includes('..') && !val.startsWith('/');
}

function sanitizeGitHubFolder(val: string): string {
  const cleaned = val
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter((seg) => seg && seg !== '.' && seg !== '..' && /^[a-zA-Z0-9_.-]+$/.test(seg))
    .join('/');
  return cleaned || 'arsip-nilai';
}

function encodeGitHubPath(repoPath: string): string {
  return repoPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function upsertGitHubRepoFile(params: {
  accessToken: string;
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  content: string;
  message: string;
}): Promise<{ path: string; htmlUrl: string; commitSha: string }> {
  const { accessToken, owner, repo, branch, filePath, content, message } = params;
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodeGitHubPath(filePath)}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'SiNilai-Hadir-App',
    'Content-Type': 'application/json',
  };

  let existingSha: string | undefined;
  const checkRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers });
  if (checkRes.ok) {
    const existingData = (await checkRes.json()) as { sha?: string };
    existingSha = existingData.sha;
  }

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message,
      content: Buffer.from(content, 'utf-8').toString('base64'),
      branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errBody = await putRes.json().catch(() => ({}));
    throw new Error(
      (errBody as { message?: string }).message ||
        `Gagal menyimpan ${filePath} ke GitHub (HTTP ${putRes.status}).`
    );
  }

  const putData = (await putRes.json()) as {
    content?: { path?: string; html_url?: string };
    commit?: { sha?: string; html_url?: string };
  };

  return {
    path: putData.content?.path || filePath,
    htmlUrl: putData.commit?.html_url || putData.content?.html_url || '',
    commitSha: putData.commit?.sha || '',
  };
}

function normalizeScore(val: unknown): number {
  if (val === null || val === undefined) return 0;
  const trimmed = String(val).trim();
  if (trimmed === '' || trimmed === '-') return 0;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(100, Math.round(num));
}

function migrateLegacyGradeEntries(db: SchoolDatabaseSchema): boolean {
  let migrated = false;

  if (
    !db.formulaConfig ||
    db.formulaConfig.maxNilaiKehadiran === undefined ||
    db.formulaConfig.bobotKehadiranKomponen === undefined ||
    db.formulaConfig.bobotNilaiAsliKomponen === undefined ||
    db.formulaConfig.bobotHadir === undefined ||
    db.formulaConfig.nilaiMinimalKosongNol === undefined ||
    db.formulaConfig.nilaiMaksimalKosong === undefined ||
    db.formulaConfig.batasNilaiRendah === undefined ||
    db.formulaConfig.minNilaiNaikRendah === undefined ||
    db.formulaConfig.batasNilaiBawah === undefined ||
    db.formulaConfig.maxNilaiDiBawahBatas === undefined ||
    db.formulaConfig.maxNilaiPraktekFormatif === undefined ||
    db.formulaConfig.minNilaiRapot === undefined ||
    db.formulaConfig.maxNilaiRapot === undefined ||
    db.formulaConfig.modePembatasanRapotMaks === undefined
  ) {
    const prev = { ...(db.formulaConfig || {}) } as Partial<FormulaConfig>;
    if (prev.minNilaiNaikRendah === undefined && prev.nilaiMaksimalKosong === 70) {
      prev.nilaiMaksimalKosong = 60;
    }
    db.formulaConfig = normalizeFormulaConfig(prev, DEFAULT_FORMULA_CONFIG);
    migrated = true;
  }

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
      tp1Praktek: normalizeScore(raw.tp1Praktek ?? raw.tp1),
      tp1Formatif: normalizeScore(raw.tp1Formatif ?? raw.tp1),
      tp2Praktek: normalizeScore(raw.tp2Praktek ?? raw.tp2),
      tp2Formatif: normalizeScore(raw.tp2Formatif ?? raw.tp2),
      tp3Praktek: normalizeScore(raw.tp3Praktek ?? raw.tp3),
      tp3Formatif: normalizeScore(raw.tp3Formatif ?? raw.tp3),
      tp4Praktek: normalizeScore(raw.tp4Praktek ?? raw.tp4),
      tp4Formatif: normalizeScore(raw.tp4Formatif ?? raw.tp4),
      nilaiSas: normalizeScore(raw.nilaiSas),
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
        if (!isAllowedPublicUrl(parsed)) {
          return res.status(400).json({
            error: 'URL harus menggunakan http/https publik dan tidak boleh mengarah ke jaringan lokal.',
          });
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
          ? Math.min(
              resolveEffectiveFormulaForClass(
                db.formulaConfig,
                db.attendanceMaster[idx].kelas
              ).config.hariEfektif,
              normalizeCount(body.totalKehadiran)
            )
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

      const entry: GradeEntryRecord = {
        id: existingIdx >= 0 ? db.gradeEntries[existingIdx].id : `std-${Date.now()}-${i}`,
        nis: nis || matchedAtt?.nis || `UPL-${i + 1}`,
        nisn: nisn || matchedAtt?.nisn || '-',
        nama: nama || matchedAtt?.nama || 'Siswa Tanpa Nama',
        kelas: String(r.kelas ?? matchedAtt?.kelas ?? 'X-A').trim(),
        jenisKelamin: r.jenisKelamin
          ? normalizeGender(r.jenisKelamin)
          : matchedAtt?.jenisKelamin || 'L',
        tp1Praktek: normalizeScore(r.tp1Praktek ?? r.tp1),
        tp1Formatif: normalizeScore(r.tp1Formatif ?? r.tp1),
        tp2Praktek: normalizeScore(r.tp2Praktek ?? r.tp2),
        tp2Formatif: normalizeScore(r.tp2Formatif ?? r.tp2),
        tp3Praktek: normalizeScore(r.tp3Praktek ?? r.tp3),
        tp3Formatif: normalizeScore(r.tp3Formatif ?? r.tp3),
        tp4Praktek: normalizeScore(r.tp4Praktek ?? r.tp4),
        tp4Formatif: normalizeScore(r.tp4Formatif ?? r.tp4),
        nilaiSas: normalizeScore(r.nilaiSas),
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
        body.tp1Praktek !== undefined ? normalizeScore(body.tp1Praktek) : current.tp1Praktek,
      tp1Formatif:
        body.tp1Formatif !== undefined ? normalizeScore(body.tp1Formatif) : current.tp1Formatif,
      tp2Praktek:
        body.tp2Praktek !== undefined ? normalizeScore(body.tp2Praktek) : current.tp2Praktek,
      tp2Formatif:
        body.tp2Formatif !== undefined ? normalizeScore(body.tp2Formatif) : current.tp2Formatif,
      tp3Praktek:
        body.tp3Praktek !== undefined ? normalizeScore(body.tp3Praktek) : current.tp3Praktek,
      tp3Formatif:
        body.tp3Formatif !== undefined ? normalizeScore(body.tp3Formatif) : current.tp3Formatif,
      tp4Praktek:
        body.tp4Praktek !== undefined ? normalizeScore(body.tp4Praktek) : current.tp4Praktek,
      tp4Formatif:
        body.tp4Formatif !== undefined ? normalizeScore(body.tp4Formatif) : current.tp4Formatif,
      nilaiSas: body.nilaiSas !== undefined ? normalizeScore(body.nilaiSas) : current.nilaiSas,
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
              ? Math.min(
                  resolveEffectiveFormulaForClass(
                    db.formulaConfig,
                    db.attendanceMaster[attIdx].kelas
                  ).config.hariEfektif,
                  normalizeCount(body.totalKehadiran)
                )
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
      tp1Praktek: normalizeScore(body.tp1Praktek ?? body.tp1),
      tp1Formatif: normalizeScore(body.tp1Formatif ?? body.tp1),
      tp2Praktek: normalizeScore(body.tp2Praktek ?? body.tp2),
      tp2Formatif: normalizeScore(body.tp2Formatif ?? body.tp2),
      tp3Praktek: normalizeScore(body.tp3Praktek ?? body.tp3),
      tp3Formatif: normalizeScore(body.tp3Formatif ?? body.tp3),
      tp4Praktek: normalizeScore(body.tp4Praktek ?? body.tp4),
      tp4Formatif: normalizeScore(body.tp4Formatif ?? body.tp4),
      nilaiSas: normalizeScore(body.nilaiSas),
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

    db.formulaConfig = normalizeFormulaConfig(incoming, db.formulaConfig);
    saveDb(db);
    return res.json(buildStateResponse(db));
  });

  app.post('/api/grades/fill-missing', (_req, res) => {
    const db = ensureDb();

    db.gradeEntries = db.gradeEntries.map((entry) => ({
      ...entry,
      tp1Praktek: normalizeScore(entry.tp1Praktek),
      tp1Formatif: normalizeScore(entry.tp1Formatif),
      tp2Praktek: normalizeScore(entry.tp2Praktek),
      tp2Formatif: normalizeScore(entry.tp2Formatif),
      tp3Praktek: normalizeScore(entry.tp3Praktek),
      tp3Formatif: normalizeScore(entry.tp3Formatif),
      tp4Praktek: normalizeScore(entry.tp4Praktek),
      tp4Formatif: normalizeScore(entry.tp4Formatif),
      nilaiSas: normalizeScore(entry.nilaiSas),
    }));

    saveDb(db);
    return res.json(buildStateResponse(db));
  });

  app.post('/api/reset-demo', (_req, res) => {
    const fresh = createInitialDatabase();
    saveDb(fresh);
    return res.json(buildStateResponse(fresh));
  });

  app.post('/api/state/restore', (req, res) => {
    const body = req.body as {
      formulaConfig?: Partial<FormulaConfig>;
      attendanceRecords?: Array<Record<string, unknown>>;
      attendanceMaster?: Array<Record<string, unknown>>;
      students?: Array<Record<string, unknown>>;
      gradeEntries?: Array<Record<string, unknown>>;
    };

    const db = ensureDb();
    const now = new Date().toISOString();

    const rawAttendance = Array.isArray(body.attendanceRecords)
      ? body.attendanceRecords
      : Array.isArray(body.attendanceMaster)
      ? body.attendanceMaster
      : [];

    const rawGrades = Array.isArray(body.gradeEntries)
      ? body.gradeEntries
      : Array.isArray(body.students)
      ? body.students
      : [];

    db.formulaConfig = body.formulaConfig
      ? normalizeFormulaConfig(body.formulaConfig, db.formulaConfig)
      : db.formulaConfig;

    db.attendanceMaster = rawAttendance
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

    db.gradeEntries = rawGrades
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
    saveDb(db);
    return res.json(buildStateResponse(db));
  });

  // ==========================================
  // GitHub OAuth & Repository Integration API
  // ==========================================
  app.get('/api/github/config', (req, res) => {
    const originHint = typeof req.query.origin === 'string' ? req.query.origin : undefined;
    const configured = Boolean(
      process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim()
    );
    res.json({
      configured,
      callbackUrl: getGitHubRedirectUri(originHint),
    });
  });

  app.get('/api/github/auth/url', (req, res) => {
    pruneGitHubStores();
    const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();

    if (!clientId || !clientSecret) {
      return res.status(400).json({
        error:
          'GITHUB_CLIENT_ID dan GITHUB_CLIENT_SECRET belum diatur di Secrets AI Studio.',
      });
    }

    const originHint = typeof req.query.origin === 'string' ? req.query.origin : undefined;
    const redirectUri = getGitHubRedirectUri(originHint);
    const state = crypto.randomBytes(24).toString('hex');
    githubOauthStates.set(state, { redirectUri, createdAt: Date.now() });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'repo read:user',
      state,
    });

    res.json({
      url: `https://github.com/login/oauth/authorize?${params.toString()}`,
      redirectUri,
    });
  });

  const handleGitHubCallback: express.RequestHandler = async (req, res) => {
    pruneGitHubStores();
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

    const sendPopupResult = (payload: Record<string, unknown>, messageText: string) => {
      const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(`<!doctype html>
<html lang="id">
  <head><meta charset="utf-8"><title>Otorisasi GitHub - SiNilai Hadir</title></head>
  <body style="font-family:system-ui,sans-serif;padding:24px;color:#0f172a;background:#f8fafc;">
    <p>${messageText}</p>
    <script>
      (function() {
        var payload = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(payload, '*');
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`);
    };

    if (oauthError) {
      return sendPopupResult(
        { type: 'OAUTH_AUTH_ERROR', error: 'Otorisasi GitHub dibatalkan oleh pengguna.' },
        'Otorisasi GitHub dibatalkan. Anda dapat menutup jendela ini.'
      );
    }

    const savedState = githubOauthStates.get(state);
    if (!code || !state || !savedState) {
      return sendPopupResult(
        { type: 'OAUTH_AUTH_ERROR', error: 'Parameter state OAuth tidak valid atau kedaluwarsa.' },
        'Sesi otorisasi tidak valid atau kedaluwarsa. Silakan ulangi koneksi dari aplikasi.'
      );
    }
    githubOauthStates.delete(state);

    const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
    if (!clientId || !clientSecret) {
      return sendPopupResult(
        { type: 'OAUTH_AUTH_ERROR', error: 'Konfigurasi OAuth GitHub di server belum lengkap.' },
        'Konfigurasi OAuth GitHub belum lengkap.'
      );
    }

    try {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: savedState.redirectUri,
        }),
      });

      const tokenData = (await tokenRes.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };

      if (!tokenRes.ok || !tokenData.access_token) {
        return sendPopupResult(
          {
            type: 'OAUTH_AUTH_ERROR',
            error: tokenData.error_description || 'Gagal menukar kode OAuth menjadi token GitHub.',
          },
          'Gagal terhubung ke GitHub. Silakan coba lagi.'
        );
      }

      const userRes = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'SiNilai-Hadir-App',
        },
      });

      if (!userRes.ok) {
        return sendPopupResult(
          { type: 'OAUTH_AUTH_ERROR', error: 'Gagal mengambil profil akun GitHub.' },
          'Gagal membaca profil akun GitHub.'
        );
      }

      const rawUser = (await userRes.json()) as GitHubUser;
      const user: GitHubUser = {
        id: rawUser.id,
        login: rawUser.login,
        name: rawUser.name,
        avatar_url: rawUser.avatar_url,
        html_url: rawUser.html_url,
      };

      const sessionToken = crypto.randomBytes(32).toString('hex');
      githubSessions.set(sessionToken, {
        accessToken: tokenData.access_token,
        user,
        createdAt: Date.now(),
      });

      return sendPopupResult(
        { type: 'OAUTH_AUTH_SUCCESS', sessionToken, user },
        'Berhasil terhubung ke GitHub. Jendela ini akan tertutup otomatis...'
      );
    } catch {
      return sendPopupResult(
        { type: 'OAUTH_AUTH_ERROR', error: 'Terjadi kesalahan jaringan saat otorisasi GitHub.' },
        'Terjadi kesalahan saat menghubungkan ke GitHub.'
      );
    }
  };

  app.get(['/auth/callback', '/auth/callback/'], handleGitHubCallback);

  app.get('/api/github/me', (req, res) => {
    const auth = getBearerSession(req);
    if (!auth) {
      return res.status(401).json({ error: 'Sesi GitHub tidak aktif atau kedaluwarsa.' });
    }
    return res.json({ user: auth.session.user });
  });

  app.post('/api/github/disconnect', (req, res) => {
    const auth = getBearerSession(req);
    if (auth) {
      githubSessions.delete(auth.token);
    }
    return res.json({ ok: true });
  });

  app.get('/api/github/repos', async (req, res) => {
    const auth = getBearerSession(req);
    if (!auth) {
      return res.status(401).json({ error: 'Silakan hubungkan akun GitHub terlebih dahulu.' });
    }

    try {
      const ghRes = await fetch(
        'https://api.github.com/user/repos?sort=updated&per_page=50&affiliation=owner,collaborator',
        {
          headers: {
            Authorization: `Bearer ${auth.session.accessToken}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'SiNilai-Hadir-App',
          },
        }
      );
      if (!ghRes.ok) {
        return res
          .status(ghRes.status)
          .json({ error: `Gagal memuat daftar repositori GitHub (HTTP ${ghRes.status}).` });
      }
      const list = (await ghRes.json()) as GitHubRepo[];
      const repos: GitHubRepo[] = list.map((r) => ({
        id: r.id,
        name: r.name,
        full_name: r.full_name,
        private: Boolean(r.private),
        default_branch: r.default_branch || 'main',
        html_url: r.html_url,
        updated_at: r.updated_at,
        owner: { login: r.owner?.login || '' },
      }));
      return res.json({ repos });
    } catch {
      return res.status(502).json({ error: 'Gagal menghubungi API GitHub.' });
    }
  });

  app.post('/api/github/repos', async (req, res) => {
    const auth = getBearerSession(req);
    if (!auth) {
      return res.status(401).json({ error: 'Silakan hubungkan akun GitHub terlebih dahulu.' });
    }

    const { name, description, isPrivate } = req.body as {
      name?: string;
      description?: string;
      isPrivate?: boolean;
    };

    const repoName = String(name ?? '').trim();
    if (!isValidGitHubIdentifier(repoName)) {
      return res.status(400).json({
        error: 'Nama repositori hanya boleh berisi huruf, angka, titik, strip, atau garis bawah.',
      });
    }

    try {
      const ghRes = await fetch('https://api.github.com/user/repos', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.session.accessToken}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'SiNilai-Hadir-App',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: repoName,
          description:
            String(description ?? '').trim() ||
            'Arsip database nilai rapot & absensi SiNilai Hadir',
          private: isPrivate !== false,
          auto_init: true,
        }),
      });

      const payload = (await ghRes.json()) as GitHubRepo & { message?: string };
      if (!ghRes.ok) {
        return res
          .status(ghRes.status)
          .json({ error: payload.message || 'Gagal membuat repositori baru di GitHub.' });
      }

      return res.json({
        repo: {
          id: payload.id,
          name: payload.name,
          full_name: payload.full_name,
          private: Boolean(payload.private),
          default_branch: payload.default_branch || 'main',
          html_url: payload.html_url,
          updated_at: payload.updated_at,
          owner: { login: payload.owner?.login || auth.session.user.login },
        },
      });
    } catch {
      return res.status(502).json({ error: 'Gagal membuat repositori di GitHub.' });
    }
  });

  app.post('/api/github/backup', async (req, res) => {
    const auth = getBearerSession(req);
    if (!auth) {
      return res.status(401).json({ error: 'Silakan hubungkan akun GitHub terlebih dahulu.' });
    }

    const { owner, repo, branch, folderPath } = req.body as {
      owner?: string;
      repo?: string;
      branch?: string;
      folderPath?: string;
    };

    const safeOwner = String(owner ?? '').trim();
    const safeRepo = String(repo ?? '').trim();
    const safeBranch = String(branch ?? 'main').trim() || 'main';
    const safeFolder = sanitizeGitHubFolder(String(folderPath ?? 'arsip-nilai'));

    if (!isValidGitHubIdentifier(safeOwner) || !isValidGitHubIdentifier(safeRepo)) {
      return res.status(400).json({ error: 'Nama pemilik atau repositori GitHub tidak valid.' });
    }
    if (!isValidBranchName(safeBranch)) {
      return res.status(400).json({ error: 'Nama branch GitHub tidak valid.' });
    }

    try {
      const db = ensureDb();
      const students = mergeGradesWithAttendance(db);
      const reports = students.map((s, idx) => computeStudentReport(s, db.formulaConfig, idx));

      const jsonPayload = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          exportedBy: auth.session.user.login,
          databaseName: db.databaseName,
          lastSyncedAt: db.lastSyncedAt,
          formulaConfig: db.formulaConfig,
          attendanceMaster: db.attendanceMaster,
          gradeEntries: db.gradeEntries,
        },
        null,
        2
      );

      const csvEscape = (v: string | number) => {
        const str = String(v);
        return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
      };
      const csvHeader = [
        'No',
        'NIS',
        'NISN',
        'NAMA',
        'KELAS',
        'JK',
        'TOTAL KEHADIRAN',
        'TP1 Praktek',
        'TP1 Formatif',
        'TP1 Rata2',
        'TP2 Praktek',
        'TP2 Formatif',
        'TP2 Rata2',
        'TP3 Praktek',
        'TP3 Formatif',
        'TP3 Rata2',
        'TP4 Praktek',
        'TP4 Formatif',
        'TP4 Rata2',
        'RATA2 TP',
        'NILAI SAS',
        'NILAI RAPOT',
        'KETERCAPAIAN TP1',
        'KETERCAPAIAN TP2',
        'KETERCAPAIAN TP3',
        'KETERCAPAIAN TP4',
      ].join(',');

      const csvLines = reports.map((r, idx) =>
        [
          idx + 1,
          r.nis,
          r.nisn,
          r.nama,
          r.kelas,
          r.jenisKelamin,
          `${r.totalKehadiran}/${r.effectiveHariEfektif}`,
          r.tp1PraktekHadir,
          r.tp1FormatifHadir,
          r.tp1,
          r.tp2PraktekHadir,
          r.tp2FormatifHadir,
          r.tp2,
          r.tp3PraktekHadir,
          r.tp3FormatifHadir,
          r.tp3,
          r.tp4PraktekHadir,
          r.tp4FormatifHadir,
          r.tp4,
          r.rataRataTp,
          r.nilaiSas,
          r.nilaiRapot,
          r.ketercapaianTp.statuses[0],
          r.ketercapaianTp.statuses[1],
          r.ketercapaianTp.statuses[2],
          r.ketercapaianTp.statuses[3],
        ]
          .map(csvEscape)
          .join(',')
      );
      const csvPayload = [csvHeader, ...csvLines].join('\n');

      const timestampLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const dbCommit = await upsertGitHubRepoFile({
        accessToken: auth.session.accessToken,
        owner: safeOwner,
        repo: safeRepo,
        branch: safeBranch,
        filePath: `${safeFolder}/sinilai-database.json`,
        content: jsonPayload,
        message: `chore(sinilai): simpan backup database nilai & absensi (${timestampLabel})`,
      });

      const csvCommit = await upsertGitHubRepoFile({
        accessToken: auth.session.accessToken,
        owner: safeOwner,
        repo: safeRepo,
        branch: safeBranch,
        filePath: `${safeFolder}/laporan-nilai-rapot.csv`,
        content: csvPayload,
        message: `docs(sinilai): perbarui laporan nilai rapot CSV (${timestampLabel})`,
      });

      return res.json({
        message: `Berhasil menyimpan ${reports.length} data siswa & laporan ke ${safeOwner}/${safeRepo} (${safeBranch}).`,
        branch: safeBranch,
        files: [dbCommit, csvCommit],
      });
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal mengirim backup ke GitHub.',
      });
    }
  });

  app.post('/api/github/restore', async (req, res) => {
    const auth = getBearerSession(req);
    if (!auth) {
      return res.status(401).json({ error: 'Silakan hubungkan akun GitHub terlebih dahulu.' });
    }

    const { owner, repo, branch, folderPath } = req.body as {
      owner?: string;
      repo?: string;
      branch?: string;
      folderPath?: string;
    };

    const safeOwner = String(owner ?? '').trim();
    const safeRepo = String(repo ?? '').trim();
    const safeBranch = String(branch ?? 'main').trim() || 'main';
    const safeFolder = sanitizeGitHubFolder(String(folderPath ?? 'arsip-nilai'));

    if (!isValidGitHubIdentifier(safeOwner) || !isValidGitHubIdentifier(safeRepo)) {
      return res.status(400).json({ error: 'Nama pemilik atau repositori GitHub tidak valid.' });
    }
    if (!isValidBranchName(safeBranch)) {
      return res.status(400).json({ error: 'Nama branch GitHub tidak valid.' });
    }

    const filePath = `${safeFolder}/sinilai-database.json`;
    try {
      const apiUrl = `https://api.github.com/repos/${encodeURIComponent(safeOwner)}/${encodeURIComponent(safeRepo)}/contents/${encodeGitHubPath(filePath)}?ref=${encodeURIComponent(safeBranch)}`;
      const ghRes = await fetch(apiUrl, {
        headers: {
          Authorization: `Bearer ${auth.session.accessToken}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'SiNilai-Hadir-App',
        },
      });

      if (!ghRes.ok) {
        return res.status(ghRes.status === 404 ? 404 : 502).json({
          error:
            ghRes.status === 404
              ? `File ${filePath} belum ditemukan di ${safeOwner}/${safeRepo}.`
              : `Gagal mengambil backup dari GitHub (HTTP ${ghRes.status}).`,
        });
      }

      const fileData = (await ghRes.json()) as { content?: string; encoding?: string };
      if (!fileData.content) {
        return res.status(400).json({ error: 'Isi file backup GitHub kosong.' });
      }

      const decoded = Buffer.from(fileData.content, 'base64').toString('utf-8');
      const parsed = JSON.parse(decoded) as Partial<SchoolDatabaseSchema>;

      if (!Array.isArray(parsed.attendanceMaster) || !Array.isArray(parsed.gradeEntries)) {
        return res.status(400).json({
          error: 'Format JSON backup tidak valid (harus memuat attendanceMaster & gradeEntries).',
        });
      }

      const currentDb = ensureDb();
      const nextDb: SchoolDatabaseSchema = {
        attendanceMaster: parsed.attendanceMaster,
        gradeEntries: parsed.gradeEntries,
        formulaConfig: parsed.formulaConfig || currentDb.formulaConfig,
        lastSyncedAt: new Date().toISOString(),
        databaseName: parsed.databaseName || currentDb.databaseName,
      };
      migrateLegacyGradeEntries(nextDb);
      saveDb(nextDb);

      return res.json({
        message: `Data berhasil dipulihkan dari ${safeOwner}/${safeRepo}/${filePath} (${nextDb.gradeEntries.length} siswa).`,
        ...buildStateResponse(nextDb),
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal memulihkan database dari GitHub.',
      });
    }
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
