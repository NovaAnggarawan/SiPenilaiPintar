import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Database,
  Download,
  FileSpreadsheet,
  FolderOpen,
  History,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  SlidersHorizontal,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import type { AttendanceMasterRecord } from '../server/seedData';
import { AttendanceDbView } from './components/AttendanceDbView';
import { DashboardOverviewView } from './components/DashboardOverviewView';
import { FormulaConfigView } from './components/FormulaConfigView';
import { GradeUploadView } from './components/GradeUploadView';
import {
  LedgerDashboardView,
  type StudentGradePatch,
} from './components/LedgerDashboardView';
import { LocalHistoryView } from './components/LocalHistoryView';
import { StudentSummaryDrawer } from './components/StudentSummaryDrawer';
import type {
  AttendanceDbStatus,
  ComputedStudentReport,
  FormulaConfig,
  GradingVersion,
  LocalHistorySnapshot,
  StudentRecord,
  UploadMatchDiagnostic,
} from './types/grading';
import { localFallbackApi } from './utils/clientFallbackDb';
import type { ParsedGradeRow } from './utils/fileParsers';
import { computeStudentReport, DEFAULT_FORMULA_CONFIG } from './utils/formulaEngine';
import { exportToExcel } from './utils/reportExporters';

type WorkspaceTab = 'dashboard' | 'ledger' | 'upload' | 'formula' | 'attendance' | 'history';

interface ServerStatePayload {
  students: StudentRecord[];
  attendanceRecords: AttendanceMasterRecord[];
  formulaConfig: FormulaConfig;
  attendanceDbStatus: AttendanceDbStatus;
}

const TAB_LABELS: Record<WorkspaceTab, string> = {
  dashboard: 'Dashboard',
  ledger: 'Leger & Rapot',
  upload: 'Upload & Konversi Nilai',
  formula: 'Formula Pembobotan',
  attendance: 'Database Absensi',
  history: 'Riwayat Penyimpanan',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const useLocalFallbackRef = useRef(false);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceMasterRecord[]>([]);
  const [formulaConfig, setFormulaConfig] = useState<FormulaConfig>(DEFAULT_FORMULA_CONFIG);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceDbStatus>({
    connected: true,
    databaseName: 'DB_ABSENSI_SIAKAD_SEKOLAH',
    endpointPath: '/api/attendance',
    totalRecords: 0,
    lastSyncedAt: new Date().toISOString(),
    hariEfektif: 120,
  });

  const [kelasFilter, setKelasFilter] = useState<string>('ALL');
  const [gradingVersion, setGradingVersion] = useState<GradingVersion>(() =>
    localFallbackApi.getSavedGradingVersion()
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string>('');
  const [historyList, setHistoryList] = useState<LocalHistorySnapshot[]>(() =>
    localFallbackApi.getHistoryList()
  );
  const [restoringHistoryId, setRestoringHistoryId] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const handleChangeGradingVersion = useCallback((next: GradingVersion) => {
    setGradingVersion(next);
    localFallbackApi.saveGradingVersion(next);
  }, []);

  const applyServerState = useCallback(
    (data: ServerStatePayload, options?: { skipLocalMirror?: boolean }) => {
      setStudents(data.students);
      setAttendanceRecords(data.attendanceRecords);
      setFormulaConfig(data.formulaConfig);
      setAttendanceStatus(data.attendanceDbStatus);
      if (!options?.skipLocalMirror) {
        localFallbackApi.syncFromServerState({
          students: data.students,
          attendanceRecords: data.attendanceRecords,
          formulaConfig: data.formulaConfig,
          lastSyncedAt: data.attendanceDbStatus?.lastSyncedAt,
        });
      }
    },
    []
  );

  const fetchState = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/state');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('BACKEND_UNAVAILABLE');
      }
      const data = (await res.json()) as ServerStatePayload;
      useLocalFallbackRef.current = false;

      // Jika server kosong (mis. setelah restart container) tetapi browser punya data lokal, pulihkan otomatis
      if (
        data.students.length === 0 &&
        data.attendanceRecords.length === 0 &&
        localFallbackApi.hasRestorableData()
      ) {
        const localSnapshot = localFallbackApi.getState();
        applyServerState(localSnapshot, { skipLocalMirror: true });
        try {
          const restoreRes = await fetch('/api/state/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(localFallbackApi.getRawRestorePayload()),
          });
          if (restoreRes.ok) {
            const restored = (await restoreRes.json()) as ServerStatePayload;
            applyServerState(restored);
          }
        } catch {
          // Tetap gunakan snapshot lokal
        }
      } else {
        applyServerState(data);
      }
    } catch {
      useLocalFallbackRef.current = true;
      applyServerState(localFallbackApi.getState(), { skipLocalMirror: true });
    } finally {
      setLoading(false);
    }
  }, [applyServerState]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const computedReports = useMemo<ComputedStudentReport[]>(() => {
    return students.map((s, idx) => computeStudentReport(s, formulaConfig, idx));
  }, [students, formulaConfig]);

  const selectedStudent = useMemo(
    () => computedReports.find((r) => r.id === selectedStudentId) ?? null,
    [computedReports, selectedStudentId]
  );

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      if (s.kelas?.trim()) set.add(s.kelas.trim());
    }
    for (const a of attendanceRecords) {
      if (a.kelas?.trim()) set.add(a.kelas.trim());
    }
    return Array.from(set).sort();
  }, [students, attendanceRecords]);

  async function handleSaveFormula(nextConfig: FormulaConfig) {
    if (useLocalFallbackRef.current) {
      applyServerState(localFallbackApi.saveFormula(nextConfig));
      return;
    }
    const res = await fetch('/api/formula', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextConfig),
    });
    if (!res.ok) throw new Error('Gagal menyimpan formula.');
    const data = (await res.json()) as ServerStatePayload;
    applyServerState(data);
  }

  async function handleUploadGrades(
    rows: ParsedGradeRow[],
    mode: 'merge' | 'replace'
  ): Promise<UploadMatchDiagnostic> {
    if (useLocalFallbackRef.current) {
      const result = localFallbackApi.uploadGrades(rows, mode);
      applyServerState(result.state);
      return result.diagnostic;
    }
    const res = await fetch('/api/grades/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows, mode }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengupload nilai.');
    applyServerState(data);
    return data.diagnostic as UploadMatchDiagnostic;
  }

  async function handleAddManualStudent(payload: Record<string, unknown>) {
    if (useLocalFallbackRef.current) {
      applyServerState(localFallbackApi.addManualStudent(payload));
      return;
    }
    const res = await fetch('/api/students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menambah siswa.');
    applyServerState(data);
  }

  async function handleUpdateStudentGrades(
    id: string,
    patch: StudentGradePatch
  ) {
    if (useLocalFallbackRef.current) {
      applyServerState(localFallbackApi.updateStudentGrades(id, patch));
      return;
    }
    const res = await fetch(`/api/students/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) throw new Error('Gagal memperbarui nilai.');
    const data = (await res.json()) as ServerStatePayload;
    applyServerState(data);
  }

  async function handleDeleteStudent(id: string) {
    if (useLocalFallbackRef.current) {
      applyServerState(localFallbackApi.deleteStudent(id));
      return;
    }
    const res = await fetch(`/api/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Gagal menghapus siswa.');
    const data = (await res.json()) as ServerStatePayload;
    applyServerState(data);
  }

  async function handleSyncInternal(): Promise<string> {
    if (useLocalFallbackRef.current) {
      const result = localFallbackApi.syncInternal();
      applyServerState(result.state);
      return result.message;
    }
    const res = await fetch('/api/attendance/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal sinkronisasi absensi.');
    applyServerState(data);
    return data.message as string;
  }

  async function handleSyncExternalUrl(
    externalUrl: string,
    sourceLabel: string
  ): Promise<string> {
    if (useLocalFallbackRef.current) {
      const response = await fetch(externalUrl);
      if (!response.ok) {
        throw new Error(`Gagal mengambil data dari endpoint absensi (HTTP ${response.status}).`);
      }
      const payload = await response.json();
      const list = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.records)
        ? payload.records
        : null;
      if (!list) {
        throw new Error('Format JSON endpoint harus berupa array atau { records: [...] }.');
      }
      const mapped = list.map((item: Record<string, unknown>) => ({
        nis: String(item.nis ?? item.NIS ?? '').trim(),
        nisn: String(item.nisn ?? item.NISN ?? '').trim(),
        nama: String(item.nama ?? item.NAMA ?? 'Siswa').trim(),
        kelas: String(item.kelas ?? item.KELAS ?? 'X-A').trim(),
        jenisKelamin: item.jenisKelamin ?? item.JENIS_KELAMIN ?? item.jk ?? 'L',
        totalKehadiran: item.totalKehadiran ?? item.TOTAL_KEHADIRAN ?? item.hadir ?? 0,
        sakit: item.sakit ?? item.S ?? 0,
        izin: item.izin ?? item.I ?? 0,
        alpa: item.alpa ?? item.A ?? 0,
      }));
      const imported = localFallbackApi.importAttendance(mapped, sourceLabel || 'API Eksternal');
      applyServerState(imported.state);
      return imported.message;
    }

    const res = await fetch('/api/attendance/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ externalUrl, sourceLabel }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menarik endpoint eksternal.');
    applyServerState(data);
    return data.message as string;
  }

  async function handleImportAttendance(
    rows: Array<Record<string, unknown>>,
    sourceName: string
  ): Promise<string> {
    if (useLocalFallbackRef.current) {
      const result = localFallbackApi.importAttendance(rows, sourceName);
      applyServerState(result.state);
      return result.message;
    }
    const res = await fetch('/api/attendance/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records: rows, sourceName }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengimpor absensi.');
    applyServerState(data);
    return data.message as string;
  }

  async function handleUpdateAttendanceRow(
    nis: string,
    patch: Partial<AttendanceMasterRecord>
  ) {
    if (useLocalFallbackRef.current) {
      applyServerState(localFallbackApi.updateAttendanceRow(nis, patch));
      return;
    }
    const res = await fetch(`/api/attendance/${encodeURIComponent(nis)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) throw new Error('Gagal memperbarui absensi.');
    const data = (await res.json()) as ServerStatePayload;
    applyServerState(data);
  }

  async function handleResetDemo() {
    const archived = localFallbackApi.saveToHistory({
      label: `Arsip Otomatis (${students.length} siswa)`,
      reason: 'clear',
      gradingVersion,
      students,
      attendanceRecords,
      formulaConfig,
    });
    if (archived) {
      setHistoryList(localFallbackApi.getHistoryList());
    }

    localFallbackApi.resetDemo();
    setSelectedStudentId(null);
    if (useLocalFallbackRef.current) {
      applyServerState(localFallbackApi.getState(), { skipLocalMirror: true });
      setKelasFilter('ALL');
    } else {
      const res = await fetch('/api/reset-demo', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as ServerStatePayload;
        applyServerState(data, { skipLocalMirror: true });
        setKelasFilter('ALL');
      }
    }

    if (archived) {
      setLocalNotice('Data aktif dikosongkan & salinan otomatis masuk ke Riwayat Penyimpanan.');
      window.setTimeout(() => setLocalNotice(''), 5000);
    }
  }

  function handleSaveManualHistory() {
    const saved = localFallbackApi.saveToHistory({
      label: `Simpan Manual (${students.length} siswa)`,
      reason: 'manual',
      gradingVersion,
      students,
      attendanceRecords,
      formulaConfig,
    });
    if (saved) {
      setHistoryList(localFallbackApi.getHistoryList());
      setLocalNotice('Data aktif berhasil ditambahkan ke Riwayat Penyimpanan.');
      window.setTimeout(() => setLocalNotice(''), 4000);
    }
  }

  async function handleRestoreHistory(snapshot: LocalHistorySnapshot) {
    setErrorMsg('');
    setRestoringHistoryId(snapshot.id);
    try {
      if (students.length > 0 || attendanceRecords.length > 0) {
        localFallbackApi.saveToHistory({
          label: `Cadangan Sebelum Pulihkan (${students.length} siswa)`,
          reason: 'before_restore',
          gradingVersion,
          students,
          attendanceRecords,
          formulaConfig,
        });
      }

      const restored = localFallbackApi.restoreHistorySnapshot(snapshot);
      setGradingVersion(restored.gradingVersion);

      if (useLocalFallbackRef.current) {
        applyServerState(restored.state, { skipLocalMirror: true });
      } else {
        const res = await fetch('/api/state/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(restored.restoreRequestBody),
        });
        if (res.ok) {
          const serverPayload = (await res.json()) as ServerStatePayload;
          applyServerState(serverPayload);
        } else {
          applyServerState(restored.state, { skipLocalMirror: true });
        }
      }

      setHistoryList(localFallbackApi.getHistoryList());
      setKelasFilter('ALL');
      setSelectedStudentId(null);
      setActiveTab('ledger');
      setLocalNotice(`Data dari riwayat "${snapshot.label}" berhasil dipulihkan.`);
      window.setTimeout(() => setLocalNotice(''), 4000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memulihkan data dari riwayat.'
      );
    } finally {
      setRestoringHistoryId(null);
    }
  }

  function handleDeleteHistoryItem(id: string) {
    setHistoryList(localFallbackApi.deleteHistoryItem(id));
  }

  function handleClearAllHistory() {
    setHistoryList(localFallbackApi.clearAllHistory());
    setLocalNotice('Semua riwayat penyimpanan telah dihapus permanen.');
    window.setTimeout(() => setLocalNotice(''), 4000);
  }

  function handleDownloadLocalBackup() {
    localFallbackApi.syncFromServerState({
      students,
      attendanceRecords,
      formulaConfig,
      lastSyncedAt: attendanceStatus.lastSyncedAt,
    });
    const payload = localFallbackApi.buildBackupPayload(gradingVersion);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `Backup_SiNilai_Hadir_${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setLocalNotice('Backup file (.json) berhasil disimpan ke perangkat.');
    window.setTimeout(() => setLocalNotice(''), 4000);
  }

  async function handleLoadLocalBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const restored = localFallbackApi.restoreFromBackupPayload(parsed);
      if (restored.gradingVersion) {
        setGradingVersion(restored.gradingVersion);
      }
      if (useLocalFallbackRef.current) {
        applyServerState(restored.state, { skipLocalMirror: true });
      } else {
        const res = await fetch('/api/state/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(restored.restoreRequestBody),
        });
        if (res.ok) {
          const serverPayload = (await res.json()) as ServerStatePayload;
          applyServerState(serverPayload);
        } else {
          applyServerState(restored.state, { skipLocalMirror: true });
        }
      }
      setKelasFilter('ALL');
      setLocalNotice('Data berhasil dimuat dari file backup lokal.');
      window.setTimeout(() => setLocalNotice(''), 4000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal membaca file backup JSON. Pastikan file berasal dari SiNilai Hadir.'
      );
    }
  }

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'ledger', label: 'Leger & Rapot', icon: Table2 },
    { id: 'upload', label: 'Upload & Konversi Nilai', icon: Upload },
    { id: 'formula', label: 'Formula Pembobotan', icon: SlidersHorizontal },
    { id: 'attendance', label: 'Database Absensi', icon: Database },
    {
      id: 'history',
      label: 'Riwayat Penyimpanan',
      icon: History,
      badge: historyList.length > 0 ? historyList.length : undefined,
    },
  ];

  const filteredForExport = useMemo(() => {
    if (kelasFilter === 'ALL') return computedReports;
    return computedReports.filter((r) => r.kelas === kelasFilter);
  }, [computedReports, kelasFilter]);

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 sm:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Workspace Sidebar (Always unhidden on sm+ when sidebarOpen is true) */}
      <aside
        className={`fixed sm:sticky top-0 left-0 z-50 h-screen bg-white border-r border-slate-200 flex flex-col transition-all duration-200 ${
          mobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full sm:translate-x-0'
        } ${
          sidebarOpen
            ? 'sm:w-56 md:w-64 shrink-0'
            : 'sm:w-0 sm:overflow-hidden sm:border-r-0 sm:pointer-events-none sm:opacity-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            SiNilai Hadir
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="sm:hidden p-1.5 text-slate-500 hover:text-slate-900"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-500'}`} />
                <span className="truncate flex-1 text-left">{item.label}</span>
                {item.badge !== undefined && (
                  <span className="ml-auto text-[11px] font-mono-num px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2.5">
          <div className="text-xs text-slate-500 space-y-1">
            <p className="font-medium text-slate-700 truncate">
              {formulaConfig.schoolMeta.namaSekolah}
            </p>
            <p className="font-mono-num">
              {students.length} siswa · {attendanceStatus.totalRecords} absensi
            </p>
            <p className="text-[11px] text-teal-700">
              Tersimpan otomatis di penyimpanan lokal browser
            </p>
          </div>

          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleLoadLocalBackup}
            className="hidden"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleDownloadLocalBackup}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors"
              title="Simpan cadangan semua data ke file komputer/HP (.json)"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Simpan Lokal</span>
            </button>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              title="Muat kembali data dari file backup lokal (.json)"
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Muat Backup</span>
            </button>
          </div>

          {localNotice && (
            <p className="text-[11px] text-emerald-700 font-medium leading-snug">
              {localNotice}
            </p>
          )}

          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Kosongkan Semua Data
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on Left + At most 1-2 Actions on Right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="sm:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="hidden sm:inline-flex p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              title={sidebarOpen ? 'Sembunyikan Sidebar' : 'Tampilkan Sidebar'}
              aria-label={sidebarOpen ? 'Sembunyikan Sidebar' : 'Tampilkan Sidebar'}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                SiNilai Hadir
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {TAB_LABELS[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Nilai
            </button>
            <button
              type="button"
              onClick={() =>
                exportToExcel(
                  filteredForExport,
                  formulaConfig,
                  kelasFilter,
                  gradingVersion
                )
              }
              disabled={filteredForExport.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Ekspor Laporan
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {errorMsg && (
            <div className="mb-6 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-lg px-4 py-3 flex items-center justify-between">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={fetchState}
                className="text-xs font-semibold underline"
              >
                Muat Ulang
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-6">
              <div className="h-24 bg-white border border-slate-200 rounded-lg animate-pulse" />
              <div className="h-96 bg-white border border-slate-200 rounded-lg animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardOverviewView
                  reports={computedReports}
                  formulaConfig={formulaConfig}
                  attendanceStatus={attendanceStatus}
                  gradingVersion={gradingVersion}
                  onChangeGradingVersion={handleChangeGradingVersion}
                  kelasFilter={kelasFilter}
                  onChangeKelasFilter={setKelasFilter}
                  onSelectStudent={(s) => setSelectedStudentId(s.id)}
                  onQuickSyncAttendance={async () => {
                    await handleSyncInternal();
                  }}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === 'ledger' && (
                <LedgerDashboardView
                  reports={computedReports}
                  formulaConfig={formulaConfig}
                  gradingVersion={gradingVersion}
                  onChangeGradingVersion={handleChangeGradingVersion}
                  kelasFilter={kelasFilter}
                  onChangeKelasFilter={setKelasFilter}
                  onSelectStudent={(s) => setSelectedStudentId(s.id)}
                  onUpdateStudentGrades={handleUpdateStudentGrades}
                  onDeleteStudent={handleDeleteStudent}
                  onQuickSyncAttendance={async () => {
                    await handleSyncInternal();
                  }}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === 'upload' && (
                <GradeUploadView
                  attendanceRecords={attendanceRecords}
                  attendanceStatus={attendanceStatus}
                  formulaConfig={formulaConfig}
                  onUploadGrades={handleUploadGrades}
                  onAddManualStudent={handleAddManualStudent}
                  onNavigateToLedger={() => setActiveTab('ledger')}
                />
              )}

              {activeTab === 'formula' && (
                <FormulaConfigView
                  config={formulaConfig}
                  availableClasses={availableClasses}
                  onSave={handleSaveFormula}
                />
              )}

              {activeTab === 'attendance' && (
                <AttendanceDbView
                  records={attendanceRecords}
                  status={attendanceStatus}
                  formulaConfig={formulaConfig}
                  onSyncInternal={handleSyncInternal}
                  onSyncExternalUrl={handleSyncExternalUrl}
                  onImportAttendance={handleImportAttendance}
                  onUpdateAttendanceRow={handleUpdateAttendanceRow}
                />
              )}

              {activeTab === 'history' && (
                <LocalHistoryView
                  historyList={historyList}
                  hasActiveData={students.length > 0 || attendanceRecords.length > 0}
                  activeStudentCount={students.length}
                  activeAttendanceCount={attendanceRecords.length}
                  restoringId={restoringHistoryId}
                  onSaveManual={handleSaveManualHistory}
                  onRestoreSnapshot={handleRestoreHistory}
                  onDeleteItem={handleDeleteHistoryItem}
                  onClearAllHistory={handleClearAllHistory}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Individual Student Summary Drawer */}
      <StudentSummaryDrawer
        student={selectedStudent}
        config={formulaConfig}
        gradingVersion={gradingVersion}
        onClose={() => setSelectedStudentId(null)}
      />
    </div>
  );
}
