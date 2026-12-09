import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Upload,
} from 'lucide-react';
import type {
  AttendanceDbStatus,
  FormulaConfig,
  JenisKelamin,
  UploadMatchDiagnostic,
} from '../types/grading';
import type { AttendanceMasterRecord } from '../../server/seedData';
import {
  downloadGradeTemplateExcel,
  parseGradeSpreadsheet,
  type ParsedGradeRow,
} from '../utils/fileParsers';
import { computeAllStudentReports } from '../utils/formulaEngine';

interface GradeUploadViewProps {
  attendanceRecords: AttendanceMasterRecord[];
  attendanceStatus: AttendanceDbStatus;
  formulaConfig: FormulaConfig;
  onUploadGrades: (
    rows: ParsedGradeRow[],
    mode: 'merge' | 'replace'
  ) => Promise<UploadMatchDiagnostic>;
  onAddManualStudent: (payload: Record<string, unknown>) => Promise<void>;
  onNavigateToLedger: () => void;
}

export function GradeUploadView({
  attendanceRecords,
  attendanceStatus,
  formulaConfig,
  onUploadGrades,
  onAddManualStudent,
  onNavigateToLedger,
}: GradeUploadViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedGradeRow[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [uploadMode, setUploadMode] = useState<'merge' | 'replace'>('merge');
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [diagnostic, setDiagnostic] = useState<UploadMatchDiagnostic | null>(null);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    nis: '',
    nisn: '',
    nama: '',
    kelas: 'X-A',
    jenisKelamin: 'L' as JenisKelamin,
    totalKehadiran: String(formulaConfig.hariEfektif),
    alpa: '0',
    tp1Praktek: '86',
    tp1Formatif: '84',
    tp2Praktek: '82',
    tp2Formatif: '80',
    tp3Praktek: '78',
    tp3Formatif: '76',
    tp4Praktek: '90',
    tp4Formatif: '86',
    nilaiSas: '84',
  });

  const attendanceByNis = new Map(attendanceRecords.map((a) => [a.nis.trim(), a]));
  const attendanceByNisn = new Map(attendanceRecords.map((a) => [a.nisn.trim(), a]));

  const previewReports = useMemo(() => {
    if (parsedRows.length === 0) return [];
    const byNis = new Map(attendanceRecords.map((a) => [a.nis.trim(), a]));
    const byNisn = new Map(attendanceRecords.map((a) => [a.nisn.trim(), a]));
    const records = parsedRows.map((r, idx) => {
      const att =
        (r.nis ? byNis.get(r.nis) : undefined) ||
        (r.nisn ? byNisn.get(r.nisn) : undefined);
      return {
        id: `prev-${idx}`,
        nis: r.nis,
        nisn: r.nisn,
        nama: att?.nama || r.nama,
        kelas: att?.kelas || r.kelas,
        jenisKelamin: att?.jenisKelamin || r.jenisKelamin || 'L',
        totalKehadiran: att ? att.totalKehadiran : r.totalKehadiran ?? 0,
        sakit: att?.sakit ?? r.sakit ?? 0,
        izin: att?.izin ?? r.izin ?? 0,
        alpa: att ? att.alpa : r.alpa ?? 0,
        attendanceSource: att ? att.source : 'Dari File Upload',
        lastAttendanceSync: '',
        tp1Praktek: r.tp1Praktek,
        tp1Formatif: r.tp1Formatif,
        tp2Praktek: r.tp2Praktek,
        tp2Formatif: r.tp2Formatif,
        tp3Praktek: r.tp3Praktek,
        tp3Formatif: r.tp3Formatif,
        tp4Praktek: r.tp4Praktek,
        tp4Formatif: r.tp4Formatif,
        nilaiSas: r.nilaiSas,
        uploadedAt: null,
      };
    });
    return computeAllStudentReports(records, formulaConfig);
  }, [parsedRows, attendanceRecords, formulaConfig]);

  async function handleFileSelect(file: File) {
    setErrorMsg('');
    setDiagnostic(null);
    try {
      const rows = await parseGradeSpreadsheet(
        file,
        formulaConfig.nilaiMinimalKosongNol ?? 40
      );
      if (rows.length === 0) {
        setErrorMsg(
          'File terbaca tetapi tidak ditemukan baris nilai yang valid. Pastikan kolom NIS/NAMA/TP 1-4 (Praktek & Formatif)/SAS tersedia.'
        );
        return;
      }
      setParsedRows(rows);
      setFileName(file.name);
    } catch {
      setErrorMsg(
        'Gagal membaca file Excel/CSV. Pastikan format file valid (.xlsx, .xls, atau .csv).'
      );
    }
  }

  async function handleConfirmUpload() {
    if (parsedRows.length === 0) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const result = await onUploadGrades(parsedRows, uploadMode);
      setDiagnostic(result);
      setParsedRows([]);
      setFileName('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data nilai.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualForm.nis.trim() || !manualForm.nama.trim()) {
      setErrorMsg('NIS dan Nama siswa wajib diisi.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const toScoreOrZero = (v: string) => {
        if (v.trim() === '') return 0;
        const num = Number(v);
        if (!Number.isFinite(num) || num <= 0) return 0;
        return Math.min(100, Math.round(num));
      };
      await onAddManualStudent({
        ...manualForm,
        totalKehadiran: Number(manualForm.totalKehadiran) || 0,
        alpa: Number(manualForm.alpa) || 0,
        tp1Praktek: toScoreOrZero(manualForm.tp1Praktek),
        tp1Formatif: toScoreOrZero(manualForm.tp1Formatif),
        tp2Praktek: toScoreOrZero(manualForm.tp2Praktek),
        tp2Formatif: toScoreOrZero(manualForm.tp2Formatif),
        tp3Praktek: toScoreOrZero(manualForm.tp3Praktek),
        tp3Formatif: toScoreOrZero(manualForm.tp3Formatif),
        tp4Praktek: toScoreOrZero(manualForm.tp4Praktek),
        tp4Formatif: toScoreOrZero(manualForm.tp4Formatif),
        nilaiSas: toScoreOrZero(manualForm.nilaiSas),
      });
      setManualForm({
        ...manualForm,
        nis: '',
        nisn: '',
        nama: '',
      });
      setManualOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah siswa.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Upload &amp; Konversi Nilai Otomatis
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Unggah file nilai mentah (Praktek &amp; Formatif TP 1–4 + SAS) untuk dipasangkan otomatis dengan {attendanceStatus.databaseName} ({attendanceStatus.totalRecords} siswa).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={downloadGradeTemplateExcel}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Unduh Template Excel
          </button>
          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Input Siswa Manual
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-lg px-4 py-3">
          {errorMsg}
        </div>
      )}

      {diagnostic && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                Upload &amp; Konversi Nilai Berhasil Diproses
              </p>
              <p className="text-xs text-emerald-800 mt-1 font-mono-num">
                {diagnostic.totalProcessed} baris diproses · {diagnostic.matchedWithAttendance} cocok otomatis dengan Database Absensi · {diagnostic.createdNewStudents} siswa baru ditambahkan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateToLedger}
            className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
          >
            Lihat Hasil di Dasbor Leger
          </button>
        </div>
      )}

      {/* Form Input Manual */}
      {manualOpen && (
        <form
          onSubmit={handleManualSubmit}
          className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Tambah Nilai (Praktek &amp; Formatif TP 1–4) &amp; Data Siswa
            </h2>
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Batal
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NIS *</label>
              <input
                type="text"
                required
                value={manualForm.nis}
                onChange={(e) => setManualForm({ ...manualForm, nis: e.target.value })}
                placeholder="24250401"
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NISN</label>
              <input
                type="text"
                value={manualForm.nisn}
                onChange={(e) => setManualForm({ ...manualForm, nisn: e.target.value })}
                placeholder="0094129901"
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Siswa *</label>
              <input
                type="text"
                required
                value={manualForm.nama}
                onChange={(e) => setManualForm({ ...manualForm, nama: e.target.value })}
                placeholder="Nama lengkap siswa"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kelas</label>
                <input
                  type="text"
                  value={manualForm.kelas}
                  onChange={(e) => setManualForm({ ...manualForm, kelas: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">JK</label>
                <select
                  value={manualForm.jenisKelamin}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, jenisKelamin: e.target.value as JenisKelamin })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="L">L</option>
                  <option value="P">P</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Hadir</label>
                <input
                  type="number"
                  min={0}
                  max={formulaConfig.hariEfektif}
                  value={manualForm.totalKehadiran}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, totalKehadiran: e.target.value })
                  }
                  className="w-full px-2.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Alpa</label>
                <input
                  type="number"
                  min={0}
                  value={manualForm.alpa}
                  onChange={(e) => setManualForm({ ...manualForm, alpa: e.target.value })}
                  className="w-full px-2.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-2 border-t border-slate-200">
            {([1, 2, 3, 4] as const).map((tpNum) => {
              const pKey = `tp${tpNum}Praktek` as keyof typeof manualForm;
              const fKey = `tp${tpNum}Formatif` as keyof typeof manualForm;
              const minVal = formulaConfig.nilaiMinimalKosongNol ?? 40;
              const pNum = (Number(manualForm[pKey]) || 0) <= 0 ? minVal : Number(manualForm[pKey]);
              const fNum = (Number(manualForm[fKey]) || 0) <= 0 ? minVal : Number(manualForm[fKey]);
              const avg = Math.round((pNum + fNum) / 2);
              return (
                <div key={tpNum} className="border border-slate-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">TP {tpNum}</span>
                    <span className="font-mono-num text-teal-700 font-medium">
                      Rata2: {avg}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Praktek</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={manualForm[pKey]}
                        onChange={(e) =>
                          setManualForm({ ...manualForm, [pKey]: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-sm font-mono-num border border-slate-300 rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Formatif</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={manualForm[fKey]}
                        onChange={(e) =>
                          setManualForm({ ...manualForm, [fKey]: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-sm font-mono-num border border-slate-300 rounded"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="border border-slate-200 rounded-lg p-3 flex flex-col justify-between">
              <span className="text-xs font-semibold text-slate-800">Nilai SAS</span>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Sumatif Akhir Semester
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={manualForm.nilaiSas}
                  onChange={(e) => setManualForm({ ...manualForm, nilaiSas: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-sm font-mono-num border border-slate-300 rounded"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan & Konversi Otomatis'}
            </button>
          </div>
        </form>
      )}

      {/* Dropzone Upload Excel / CSV */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFileSelect(file);
        }}
        className={`bg-white border-2 border-dashed rounded-lg p-10 text-center transition-colors ${
          isDragging
            ? 'border-teal-600 bg-teal-50/40'
            : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelect(file);
          }}
        />
        <div className="mx-auto w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700 mb-4">
          <FileSpreadsheet className="w-6 h-6" />
        </div>
        <h2 className="text-base font-semibold text-slate-900">
          Seret &amp; lepas file nilai Excel (.xlsx, .xls) atau CSV di sini
        </h2>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl mx-auto">
          Kolom yang dikenali otomatis: <span className="font-mono-num text-xs">NIS, NISN, NAMA, KELAS, JENIS KELAMIN, TP 1 Praktek, TP 1 Formatif ... TP 4 Praktek, TP 4 Formatif, NILAI SAS</span>. Total kehadiran ditarik otomatis dari database absensi berdasarkan NIS/NISN.
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <Upload className="w-4 h-4" />
            Pilih File Nilai
          </button>
        </div>
      </div>

      {/* Preview Hasil Parse & Pencocokan Otomatis Sebelum Simpan */}
      {parsedRows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Pratinjau Konversi Otomatis · {fileName}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 font-mono-num">
                {parsedRows.length} siswa siap diproses · 0/Kosong = {formulaConfig.nilaiMinimalKosongNol}–{formulaConfig.nilaiMaksimalKosong} · &lt;{formulaConfig.batasNilaiRendah}→{formulaConfig.minNilaiNaikRendah}–{formulaConfig.maxNilaiDiBawahBatas} · ≥{formulaConfig.maxNilaiPraktekFormatif}→maks {formulaConfig.maxNilaiPraktekFormatif} · TP {formulaConfig.bobotTP}% &amp; SAS {formulaConfig.bobotSAS}%
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={uploadMode}
                onChange={(e) => setUploadMode(e.target.value as 'merge' | 'replace')}
                className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
              >
                <option value="merge">Perbarui &amp; Gabung (Merge by NIS)</option>
                <option value="replace">Ganti Seluruh Daftar Nilai</option>
              </select>
              <button
                type="button"
                onClick={handleConfirmUpload}
                disabled={submitting}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {submitting ? 'Memproses...' : 'Terapkan & Konversi Nilai'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-separate border-spacing-0">
              <thead className="bg-slate-50 text-slate-600 [&_th]:border-b [&_th]:border-slate-200">
                <tr>
                  <th className="sticky left-0 z-20 bg-slate-50 text-left font-medium px-4 py-2.5 min-w-[180px] border-r border-slate-300 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                    NAMA
                  </th>
                  <th className="text-left font-medium px-4 py-2.5">NIS</th>
                  <th className="text-center font-medium px-3 py-2.5">KELAS</th>
                  <th className="text-left font-medium px-3 py-2.5">STATUS DB ABSENSI</th>
                  <th className="text-right font-medium px-3 py-2.5">HADIR</th>
                  <th className="text-right font-medium px-2.5 py-2.5">TP 1</th>
                  <th className="text-right font-medium px-2.5 py-2.5">TP 2</th>
                  <th className="text-right font-medium px-2.5 py-2.5">TP 3</th>
                  <th className="text-right font-medium px-2.5 py-2.5">TP 4</th>
                  <th className="text-right font-medium px-3 py-2.5">RATA2 TP</th>
                  <th className="text-right font-medium px-3 py-2.5">TP × HADIR</th>
                  <th className="text-right font-medium px-3 py-2.5">SAS</th>
                  <th className="text-right font-medium px-4 py-2.5">EST. RAPOT</th>
                </tr>
              </thead>
              <tbody className="font-mono-num [&_td]:border-b [&_td]:border-slate-200">
                {parsedRows.slice(0, 25).map((r, idx) => {
                  const att =
                    (r.nis ? attendanceByNis.get(r.nis) : undefined) ||
                    (r.nisn ? attendanceByNisn.get(r.nisn) : undefined);
                  const totalHadir = att ? att.totalKehadiran : r.totalKehadiran ?? 0;
                  const preview = previewReports[idx];
                  if (!preview) return null;
                  return (
                    <tr key={`${r.nis}-${idx}`} className="group hover:bg-slate-50">
                      <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 px-4 py-2.5 font-sans font-medium text-slate-900 min-w-[180px] whitespace-nowrap border-r border-slate-300 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                        {att?.nama || r.nama}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">{r.nis || '-'}</td>
                      <td className="px-3 py-2.5 text-center text-slate-600 whitespace-nowrap">
                        {att?.kelas || r.kelas}
                      </td>
                      <td className="px-3 py-2.5 font-sans whitespace-nowrap">
                        {att ? (
                          <span className="text-emerald-700 font-medium">
                            Terhubung Otomatis
                          </span>
                        ) : (
                          <span className="text-amber-700 font-medium">Siswa Baru</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700 whitespace-nowrap">
                        {totalHadir}/{preview.effectiveHariEfektif}
                      </td>
                      <td className="px-2.5 py-2.5 text-right text-slate-700" title={`Awal: ${preview.tp1Raw}`}>
                        {preview.tp1}
                      </td>
                      <td className="px-2.5 py-2.5 text-right text-slate-700" title={`Awal: ${preview.tp2Raw}`}>
                        {preview.tp2}
                      </td>
                      <td className="px-2.5 py-2.5 text-right text-slate-700" title={`Awal: ${preview.tp3Raw}`}>
                        {preview.tp3}
                      </td>
                      <td className="px-2.5 py-2.5 text-right text-slate-700" title={`Awal: ${preview.tp4Raw}`}>
                        {preview.tp4}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-800 font-semibold">
                        {preview.rataRataTpRaw}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-600">
                        {preview.rataRataTp}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {preview.nilaiSas}
                      </td>
                      <td
                        className="px-4 py-2.5 text-right font-bold text-teal-800 whitespace-nowrap"
                        title={`V1: ${preview.nilaiRapot} · V2 Asli: ${preview.nilaiRapotAsli} · V3 Otomatis 100%: ${preview.nilaiRapotAuto} · V4 Asli×Hadir (${preview.persentaseBobotKehadiran}%): ${preview.nilaiRapotRawWeighted} · V5 (80/20): ${preview.nilaiRapotV5} · V6 (50/30/20): ${preview.nilaiRapotV6}`}
                      >
                        {preview.nilaiRapot}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
