import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Link2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import type { AttendanceDbStatus, FormulaConfig } from '../types/grading';
import type { AttendanceMasterRecord } from '../../server/seedData';
import {
  downloadAttendanceTemplateExcel,
  parseAttendanceSpreadsheet,
} from '../utils/fileParsers';
import { resolveEffectiveFormulaForClass } from '../utils/formulaEngine';

interface AttendanceDbViewProps {
  records: AttendanceMasterRecord[];
  status: AttendanceDbStatus;
  formulaConfig?: FormulaConfig;
  onSyncInternal: () => Promise<string>;
  onSyncExternalUrl: (externalUrl: string, sourceLabel: string) => Promise<string>;
  onImportAttendance: (
    rows: Array<Record<string, unknown>>,
    sourceName: string
  ) => Promise<string>;
  onUpdateAttendanceRow: (
    nis: string,
    patch: Partial<AttendanceMasterRecord>
  ) => Promise<void>;
}

export function AttendanceDbView({
  records,
  status,
  formulaConfig,
  onSyncInternal,
  onSyncExternalUrl,
  onImportAttendance,
  onUpdateAttendanceRow,
}: AttendanceDbViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [externalUrl, setExternalUrl] = useState<string>('');
  const [sourceLabel, setSourceLabel] = useState<string>('API Absensi Sekolah');
  const [search, setSearch] = useState('');
  const [editingNis, setEditingNis] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    totalKehadiran: 0,
    sakit: 0,
    izin: 0,
    alpa: 0,
  });

  const filtered = records.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.nama.toLowerCase().includes(q) ||
      r.nis.toLowerCase().includes(q) ||
      r.kelas.toLowerCase().includes(q)
    );
  });

  async function handleAutoSync() {
    setSyncing(true);
    setErrorMsg('');
    try {
      const msg = await onSyncInternal();
      setFeedback(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal sinkronisasi.');
    } finally {
      setSyncing(false);
    }
  }

  async function handleExternalSync(e: React.FormEvent) {
    e.preventDefault();
    if (!externalUrl.trim()) return;
    setSyncing(true);
    setErrorMsg('');
    try {
      const msg = await onSyncExternalUrl(externalUrl.trim(), sourceLabel.trim());
      setFeedback(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengambil endpoint absensi.');
    } finally {
      setSyncing(false);
    }
  }

  async function handleFileImport(file: File) {
    setSyncing(true);
    setErrorMsg('');
    try {
      const parsed = await parseAttendanceSpreadsheet(file);
      if (parsed.length === 0) {
        setErrorMsg('Tidak ada baris absensi valid di file tersebut.');
        return;
      }
      const msg = await onImportAttendance(
        parsed as unknown as Array<Record<string, unknown>>,
        `Import File (${file.name})`
      );
      setFeedback(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file absensi.');
    } finally {
      setSyncing(false);
    }
  }

  function startEdit(rec: AttendanceMasterRecord) {
    setEditingNis(rec.nis);
    setEditDraft({
      totalKehadiran: rec.totalKehadiran,
      sakit: rec.sakit,
      izin: rec.izin,
      alpa: rec.alpa,
    });
  }

  async function saveEdit(nis: string) {
    await onUpdateAttendanceRow(nis, editDraft);
    setEditingNis(null);
    setFeedback(`Data kehadiran NIS ${nis} diperbarui & nilai rapot tersinkronisasi otomatis.`);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Integrasi Database Absensi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Sumber data kehadiran terhubung: <span className="font-mono-num font-medium text-slate-800">{status.databaseName}</span> · Sinkron terakhir{' '}
            <span className="font-mono-num">{new Date(status.lastSyncedAt).toLocaleString('id-ID')}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={downloadAttendanceTemplateExcel}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Template Absensi
          </button>
          <button
            type="button"
            onClick={handleAutoSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Menyinkronkan...' : 'Sinkronisasi Otomatis'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-lg px-4 py-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-lg px-4 py-3">
          {errorMsg}
        </div>
      )}

      {/* Dua Sumber Integrasi: Import File Absensi & Connector API Eksternal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Impor Rekap Database Absensi (Excel / CSV)
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            Unggah ekspor absensi dari mesin fingerprint, Dapodik, atau e-Absensi sekolah. Setiap perubahan langsung memperbarui Nilai Rapot siswa secara otomatis.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileImport(file);
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <Upload className="w-4 h-4" />
            Impor File Absensi (.xlsx / .csv)
          </button>
        </div>

        <form
          onSubmit={handleExternalSync}
          className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <Link2 className="w-5 h-5 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Konektor Endpoint REST API Absensi
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            Tarik data JSON secara langsung dari server absensi eksternal sekolah (format array JSON dengan field <span className="font-mono-num">nis, totalKehadiran, sakit, izin, alpa</span>).
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://absensi.sekolah.sch.id/api/rekap"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <input
              type="text"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="Label Sumber"
              className="sm:w-40 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              disabled={syncing || !externalUrl.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Tarik API
            </button>
          </div>
        </form>
      </div>

      {/* Tabel Master Database Absensi */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Rekord Master Kehadiran ({filtered.length} Siswa · Hari Efektif: {status.hariEfektif})
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIS, nama, atau kelas..."
            className="w-full sm:w-64 px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-separate border-spacing-0">
            <thead className="bg-slate-50 text-slate-600 [&_th]:border-b [&_th]:border-slate-200">
              <tr>
                <th className="sticky left-0 z-20 bg-slate-50 text-left font-medium px-4 py-3 min-w-[185px] border-r border-slate-300 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                  NAMA SISWA
                </th>
                <th className="text-left font-medium px-4 py-3">NIS</th>
                <th className="text-left font-medium px-4 py-3">NISN</th>
                <th className="text-center font-medium px-3 py-3">KELAS</th>
                <th className="text-right font-medium px-3 py-3">HADIR</th>
                <th className="text-right font-medium px-3 py-3">SAKIT</th>
                <th className="text-right font-medium px-3 py-3">IZIN</th>
                <th className="text-right font-medium px-3 py-3">ALPA</th>
                <th className="text-right font-medium px-3 py-3">% HADIR</th>
                <th className="text-left font-medium px-4 py-3">SUMBER DB</th>
                <th className="text-right font-medium px-4 py-3">AKSI</th>
              </tr>
            </thead>
            <tbody className="font-mono-num [&_td]:border-b [&_td]:border-slate-200">
              {filtered.map((rec) => {
                const isEditing = editingNis === rec.nis;
                const effectiveHari = formulaConfig
                  ? resolveEffectiveFormulaForClass(formulaConfig, rec.kelas).config.hariEfektif
                  : status.hariEfektif;
                const pct = Math.round(
                  (Math.min(effectiveHari, rec.totalKehadiran) / Math.max(1, effectiveHari)) *
                    100
                );
                return (
                  <tr key={rec.nis} className="group hover:bg-slate-50">
                    <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 px-4 py-2.5 font-sans font-medium text-slate-900 min-w-[185px] whitespace-nowrap border-r border-slate-300 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                      {rec.nama}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">{rec.nis}</td>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{rec.nisn}</td>
                    <td className="px-3 py-2.5 text-center text-slate-700 whitespace-nowrap">{rec.kelas}</td>
                    <td className="px-3 py-2.5 text-right">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          max={effectiveHari}
                          value={editDraft.totalKehadiran}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              totalKehadiran: Number(e.target.value) || 0,
                            })
                          }
                          className="w-16 px-2 py-1 text-right border border-teal-500 rounded"
                        />
                      ) : (
                        <span
                          className="font-semibold text-slate-900"
                          title={`Basis ${effectiveHari} pertemuan (${rec.kelas})`}
                        >
                          {rec.totalKehadiran}/{effectiveHari}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          value={editDraft.sakit}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, sakit: Number(e.target.value) || 0 })
                          }
                          className="w-12 px-2 py-1 text-right border border-teal-500 rounded"
                        />
                      ) : (
                        rec.sakit
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          value={editDraft.izin}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, izin: Number(e.target.value) || 0 })
                          }
                          className="w-12 px-2 py-1 text-right border border-teal-500 rounded"
                        />
                      ) : (
                        rec.izin
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          value={editDraft.alpa}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, alpa: Number(e.target.value) || 0 })
                          }
                          className="w-12 px-2 py-1 text-right border border-teal-500 rounded"
                        />
                      ) : (
                        <span className={rec.alpa > 0 ? 'text-rose-700 font-semibold' : ''}>
                          {rec.alpa}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span
                        className={
                          pct >= 95
                            ? 'text-emerald-700 font-semibold'
                            : pct < 85
                            ? 'text-rose-700 font-semibold'
                            : 'text-slate-700'
                        }
                      >
                        {pct}%
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-sans text-slate-500 max-w-[180px] truncate">
                      {rec.source}
                    </td>
                    <td className="px-4 py-2.5 text-right font-sans">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(rec.nis)}
                            className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNis(null)}
                            className="text-xs text-slate-500 hover:text-slate-800"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(rec)}
                          className="text-xs font-medium text-teal-700 hover:text-teal-900"
                        >
                          Ubah Absen
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
