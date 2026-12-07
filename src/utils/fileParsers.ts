import * as XLSX from 'xlsx';
import type { JenisKelamin } from '../types/grading';

export interface ParsedGradeRow {
  nis: string;
  nisn: string;
  nama: string;
  kelas: string;
  jenisKelamin?: JenisKelamin;
  tp1Praktek: number;
  tp1Formatif: number;
  tp2Praktek: number;
  tp2Formatif: number;
  tp3Praktek: number;
  tp3Formatif: number;
  tp4Praktek: number;
  tp4Formatif: number;
  nilaiSas: number;
  totalKehadiran?: number;
  sakit?: number;
  izin?: number;
  alpa?: number;
}

export interface ParsedAttendanceRow {
  nis: string;
  nisn: string;
  nama: string;
  kelas: string;
  jenisKelamin?: JenisKelamin;
  totalKehadiran: number;
  sakit: number;
  izin: number;
  alpa: number;
}

function normalizeHeaderKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findValue(row: Record<string, unknown>, candidates: string[]): unknown {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const found = entries.find(([k]) => normalizeHeaderKey(k) === cand);
    if (found && found[1] !== undefined && found[1] !== '') {
      return found[1];
    }
  }
  return undefined;
}

function toScoreMin40(val: unknown, minVal = 40): number {
  if (val === null || val === undefined) return minVal;
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val <= 0) return minVal;
    return Math.min(100, Math.max(minVal, Math.round(val)));
  }
  const trimmed = String(val).trim();
  if (trimmed === '' || trimmed === '-') return minVal;
  const cleaned = trimmed.replace(',', '.').replace(/[^\d.-]/g, '');
  if (!cleaned) return minVal;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) return minVal;
  return Math.min(100, Math.max(minVal, Math.round(parsed)));
}

function toNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val);
  const cleaned = String(val ?? '').replace(',', '.').replace(/[^\d.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed) : fallback;
}

function parseGender(val: unknown): JenisKelamin | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const s = String(val).trim().toUpperCase();
  if (s.startsWith('P') || s.startsWith('F') || s === 'WANITA') return 'P';
  if (s.startsWith('L') || s.startsWith('M') || s === 'PRIA') return 'L';
  return undefined;
}

function readTpPair(
  row: Record<string, unknown>,
  idx: 1 | 2 | 3 | 4,
  minVal = 40
): {
  praktek: number;
  formatif: number;
} {
  const fallbackTp = findValue(row, [
    `tp${idx}`,
    `nilaitp${idx}`,
    `rata2tp${idx}`,
    `ratatp${idx}`,
    `uh${idx}`,
  ]);
  const fallbackNum = toScoreMin40(fallbackTp, minVal);

  const praktekRaw = findValue(row, [
    `tp${idx}praktek`,
    `tp${idx}praket`,
    `tp${idx}praktik`,
    `tp${idx}prk`,
    `praktek${idx}`,
    `praket${idx}`,
    `praktik${idx}`,
    `praktektp${idx}`,
    `praketp${idx}`,
  ]);

  const formatifRaw = findValue(row, [
    `tp${idx}formatif`,
    `tp${idx}frm`,
    `formatif${idx}`,
    `formatiftp${idx}`,
  ]);

  return {
    praktek: praktekRaw !== undefined ? toScoreMin40(praktekRaw, minVal) : fallbackNum,
    formatif: formatifRaw !== undefined ? toScoreMin40(formatifRaw, minVal) : fallbackNum,
  };
}

export async function parseGradeSpreadsheet(
  file: File,
  minVal = 40
): Promise<ParsedGradeRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });

  const results: ParsedGradeRow[] = [];

  for (const row of rawRows) {
    const nis = String(findValue(row, ['nis', 'nomorinduksiswa', 'nomorinduk']) ?? '').trim();
    const nisn = String(findValue(row, ['nisn']) ?? '').trim();
    const namaRaw = String(
      findValue(row, ['nama', 'namasiswa', 'namalengkap', 'namamurid']) ?? ''
    ).trim();
    const kelasRaw = String(findValue(row, ['kelas', 'rombel', 'namakelas']) ?? '').trim();

    let nama = namaRaw;
    let kelas = kelasRaw;

    if (!nama && kelasRaw) {
      const match = kelasRaw.match(/^(.+?)\s*[-/(]\s*([A-Za-z0-9\s-]+)\)?$/);
      if (match) {
        nama = match[1].trim();
        kelas = match[2].trim();
      } else {
        nama = kelasRaw;
        kelas = 'X-A';
      }
    }

    if (!nis && !nisn && !nama) continue;

    const tp1 = readTpPair(row, 1, minVal);
    const tp2 = readTpPair(row, 2, minVal);
    const tp3 = readTpPair(row, 3, minVal);
    const tp4 = readTpPair(row, 4, minVal);
    const nilaiSas = toScoreMin40(findValue(row, ['nilaisas', 'sas', 'uas', 'pas']), minVal);
    const jenisKelamin = parseGender(findValue(row, ['jeniskelamin', 'jk', 'lp', 'gender']));

    const totalKehadiranRaw = findValue(row, ['totalkehadiran', 'kehadiran', 'hadir', 'jumlahhadir']);
    const sakitRaw = findValue(row, ['sakit', 's']);
    const izinRaw = findValue(row, ['izin', 'i']);
    const alpaRaw = findValue(row, ['alpa', 'alpha', 'a', 'tanpaketerangan']);

    results.push({
      nis,
      nisn,
      nama: nama || 'Siswa Upload',
      kelas: kelas || 'X-A',
      jenisKelamin,
      tp1Praktek: tp1.praktek,
      tp1Formatif: tp1.formatif,
      tp2Praktek: tp2.praktek,
      tp2Formatif: tp2.formatif,
      tp3Praktek: tp3.praktek,
      tp3Formatif: tp3.formatif,
      tp4Praktek: tp4.praktek,
      tp4Formatif: tp4.formatif,
      nilaiSas,
      totalKehadiran: totalKehadiranRaw !== undefined ? toNumber(totalKehadiranRaw, 0) : undefined,
      sakit: sakitRaw !== undefined ? toNumber(sakitRaw, 0) : undefined,
      izin: izinRaw !== undefined ? toNumber(izinRaw, 0) : undefined,
      alpa: alpaRaw !== undefined ? toNumber(alpaRaw, 0) : undefined,
    });
  }

  return results;
}

export async function parseAttendanceSpreadsheet(file: File): Promise<ParsedAttendanceRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });

  const results: ParsedAttendanceRow[] = [];

  for (const row of rawRows) {
    const nis = String(findValue(row, ['nis', 'nomorinduksiswa']) ?? '').trim();
    const nisn = String(findValue(row, ['nisn']) ?? '').trim();
    const nama = String(findValue(row, ['nama', 'namasiswa', 'namalengkap']) ?? '').trim();
    const kelas = String(findValue(row, ['kelas', 'rombel']) ?? 'X-A').trim();
    if (!nis && !nisn) continue;

    results.push({
      nis,
      nisn,
      nama: nama || 'Siswa',
      kelas,
      jenisKelamin: parseGender(findValue(row, ['jeniskelamin', 'jk', 'lp'])),
      totalKehadiran: toNumber(findValue(row, ['totalkehadiran', 'kehadiran', 'hadir', 'jumlahhadir']), 0),
      sakit: toNumber(findValue(row, ['sakit', 's']), 0),
      izin: toNumber(findValue(row, ['izin', 'i']), 0),
      alpa: toNumber(findValue(row, ['alpa', 'alpha', 'a']), 0),
    });
  }

  return results;
}

export function downloadGradeTemplateExcel() {
  const rows = [
    {
      NIS: '24250101',
      NISN: '0094128801',
      NAMA: 'Ahmad Fauzan Pratama',
      KELAS: 'X-A',
      'JENIS KELAMIN': 'L',
      'TP 1 Praktek': 88,
      'TP 1 Formatif': 84,
      'TP 2 Praktek': 84,
      'TP 2 Formatif': 80,
      'TP 3 Praktek': 76,
      'TP 3 Formatif': 80,
      'TP 4 Praktek': 92,
      'TP 4 Formatif': 88,
      'NILAI SAS': 86,
    },
    {
      NIS: '24250102',
      NISN: '0094128802',
      NAMA: 'Aulia Rahmawati',
      KELAS: 'X-A',
      'JENIS KELAMIN': 'P',
      'TP 1 Praktek': 90,
      'TP 1 Formatif': 86,
      'TP 2 Praktek': 94,
      'TP 2 Formatif': 90,
      'TP 3 Praktek': 78,
      'TP 3 Formatif': 82,
      'TP 4 Praktek': 86,
      'TP 4 Formatif': 82,
      'NILAI SAS': 89,
    },
    {
      NIS: '24250103',
      NISN: '0094128803',
      NAMA: 'Bagas Adriansyah',
      KELAS: 'X-A',
      'JENIS KELAMIN': 'L',
      'TP 1 Praktek': 88,
      'TP 1 Formatif': 84,
      'TP 2 Praktek': 84,
      'TP 2 Formatif': 80,
      'TP 3 Praktek': 76,
      'TP 3 Formatif': 80,
      'TP 4 Praktek': 92,
      'TP 4 Formatif': 88,
      'NILAI SAS': 86,
    },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 14 },
    { wch: 26 },
    { wch: 10 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Upload Nilai');
  XLSX.writeFile(wb, 'Template_Upload_Nilai_Praktek_Formatif.xlsx');
}

export function downloadAttendanceTemplateExcel() {
  const rows = [
    {
      NIS: '24250101',
      NISN: '0094128801',
      NAMA: 'Ahmad Fauzan Pratama',
      KELAS: 'X-A',
      'JENIS KELAMIN': 'L',
      'TOTAL KEHADIRAN': 120,
      SAKIT: 0,
      IZIN: 0,
      ALPA: 0,
    },
    {
      NIS: '24250103',
      NISN: '0094128803',
      NAMA: 'Bagas Adriansyah',
      KELAS: 'X-A',
      'JENIS KELAMIN': 'L',
      'TOTAL KEHADIRAN': 98,
      SAKIT: 4,
      IZIN: 6,
      ALPA: 12,
    },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 14 },
    { wch: 26 },
    { wch: 10 },
    { wch: 14 },
    { wch: 18 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template DB Absensi');
  XLSX.writeFile(wb, 'Template_Database_Absensi.xlsx');
}
