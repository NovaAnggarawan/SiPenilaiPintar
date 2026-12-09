import { useState } from 'react';
import {
  Archive,
  Clock,
  Download,
  History,
  RotateCcw,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import type { LocalHistorySnapshot } from '../types/grading';
import type { LocalBackupPayload } from '../utils/clientFallbackDb';

interface LocalHistoryViewProps {
  historyList: LocalHistorySnapshot[];
  hasActiveData: boolean;
  activeStudentCount: number;
  activeAttendanceCount: number;
  restoringId: string | null;
  onSaveManual: () => void;
  onRestoreSnapshot: (snapshot: LocalHistorySnapshot) => Promise<void> | void;
  onDeleteItem: (id: string) => void;
  onClearAllHistory: () => void;
}

const REASON_LABELS: Record<
  LocalHistorySnapshot['reason'],
  { text: string; className: string }
> = {
  clear: {
    text: 'Otomatis Sebelum Kosongkan Data',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  manual: {
    text: 'Disimpan Manual',
    className: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  before_restore: {
    text: 'Cadangan Sebelum Pulihkan',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function downloadSnapshotJson(snapshot: LocalHistorySnapshot) {
  const payload: LocalBackupPayload = {
    app: 'SiNilai Hadir',
    version: 2,
    exportedAt: snapshot.savedAt,
    gradingVersion: snapshot.gradingVersion,
    formulaConfig: snapshot.formulaConfig,
    attendanceRecords: snapshot.attendanceRecords,
    gradeEntries: snapshot.gradeEntries,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = snapshot.savedAt.slice(0, 16).replace(/[:T]/g, '-');
  link.href = url;
  link.download = `Riwayat_SiNilai_Hadir_${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function LocalHistoryView({
  historyList,
  hasActiveData,
  activeStudentCount,
  activeAttendanceCount,
  restoringId,
  onSaveManual,
  onRestoreSnapshot,
  onDeleteItem,
  onClearAllHistory,
}: LocalHistoryViewProps) {
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Riwayat Penyimpanan Lokal
              </h1>
              <p className="text-xs text-slate-500">
                Data aktif ({activeStudentCount} siswa · {activeAttendanceCount} absensi)
              </p>
            </div>
          </div>
          <p className="text-sm text-slate-600 max-w-2xl">
            Setiap kali Anda menekan <span className="font-semibold text-slate-800">Kosongkan Semua Data</span>, salinan nilai dan absensi otomatis disimpan di sini agar tidak hilang dan bisa dipulihkan kapan saja.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onSaveManual}
            disabled={!hasActiveData}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Data Aktif ke Riwayat
          </button>

          {historyList.length > 0 && !confirmClearAll && (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus All
            </button>
          )}

          {historyList.length > 0 && confirmClearAll && (
            <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5">
              <span className="text-xs font-medium text-rose-800">
                Hapus permanen semua ({historyList.length}) riwayat?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearAllHistory();
                  setConfirmClearAll(false);
                }}
                className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 rounded hover:bg-rose-700 transition-colors"
              >
                Ya, Hapus All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors"
              >
                Batal
              </button>
            </div>
          )}
        </div>
      </div>

      {/* History List */}
      {historyList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <Archive className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-sm font-semibold text-slate-900">
              Belum Ada Riwayat Penyimpanan
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Riwayat akan otomatis tercatat saat Anda mengosongkan data, memulihkan data lain, atau saat Anda menekan tombol <span className="font-medium text-slate-700">Simpan Data Aktif ke Riwayat</span>.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {historyList.map((item) => {
            const reasonMeta = REASON_LABELS[item.reason];
            const isRestoring = restoringId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {item.label}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded ${reasonMeta.className}`}
                    >
                      {reasonMeta.text}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium border border-slate-200 bg-slate-50 text-slate-700 rounded">
                      {item.gradingVersion === 'raw'
                        ? 'Versi 2: Nilai Asli Upload'
                        : item.gradingVersion === 'attendance_rank'
                        ? 'Versi 3: Otomatis Kehadiran (100% Tertinggi)'
                        : item.gradingVersion === 'raw_weighted'
                        ? 'Versi 4: Asli × Bobot Kehadiran'
                        : item.gradingVersion === 'tp80_absen20'
                        ? 'Versi 5: TP 80% + Absen 20%'
                        : item.gradingVersion === 'v6_tp50_sas30_absen20'
                        ? 'Versi 6: TP 50% + SAS 30% + Hadir 20%'
                        : 'Versi 1: Pembobotan Kehadiran'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {formatDateTime(item.savedAt)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono-num">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {item.studentCount} siswa · {item.attendanceCount} absensi
                    </span>
                    <span>
                      Kelas: <span className="font-medium text-slate-800">{item.classesSummary}</span>
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 truncate">
                    {item.schoolMeta.namaSekolah} · {item.schoolMeta.mataPelajaran} · Semester {item.schoolMeta.semester} ({item.schoolMeta.tahunAjaran})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isRestoring}
                    onClick={() => onRestoreSnapshot(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {isRestoring ? 'Memulihkan...' : 'Pulihkan Data'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSnapshotJson(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                    title="Unduh salinan riwayat sebagai file JSON"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh (.json)
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 transition-colors"
                    title="Hapus satu riwayat ini"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
