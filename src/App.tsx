import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Database,
  FileSpreadsheet,
  GitBranch,
  LayoutDashboard,
  Menu,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import type { AttendanceMasterRecord } from '../server/seedData';
import { AttendanceDbView } from './components/AttendanceDbView';
import { FormulaConfigView } from './components/FormulaConfigView';
import { GitHubIntegrationView } from './components/GitHubIntegrationView';
import { GradeUploadView } from './components/GradeUploadView';
import {
  LedgerDashboardView,
  type StudentGradePatch,
} from './components/LedgerDashboardView';
import { StudentSummaryDrawer } from './components/StudentSummaryDrawer';
import type {
  AttendanceDbStatus,
  ComputedStudentReport,
  FormulaConfig,
  GitHubUser,
  StudentRecord,
  UploadMatchDiagnostic,
} from './types/grading';
import type { ParsedGradeRow } from './utils/fileParsers';
import { computeStudentReport, DEFAULT_FORMULA_CONFIG } from './utils/formulaEngine';
import { exportToExcel } from './utils/reportExporters';

type WorkspaceTab = 'ledger' | 'upload' | 'formula' | 'attendance' | 'github';

interface ServerStatePayload {
  students: StudentRecord[];
  attendanceRecords: AttendanceMasterRecord[];
  formulaConfig: FormulaConfig;
  attendanceDbStatus: AttendanceDbStatus;
}

const TAB_LABELS: Record<WorkspaceTab, string> = {
  ledger: 'Dasbor Leger & Rapot',
  upload: 'Upload & Konversi Nilai',
  formula: 'Formula Pembobotan',
  attendance: 'Database Absensi',
  github: 'Integrasi GitHub',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('ledger');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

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
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [githubSessionToken, setGithubSessionToken] = useState<string | null>(null);
  const [githubUser, setGithubUser] = useState<GitHubUser | null>(null);

  const applyServerState = useCallback((data: ServerStatePayload) => {
    setStudents(data.students);
    setAttendanceRecords(data.attendanceRecords);
    setFormulaConfig(data.formulaConfig);
    setAttendanceStatus(data.attendanceDbStatus);
  }, []);

  const fetchState = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Gagal memuat data dari server.');
      const data = (await res.json()) as ServerStatePayload;
      applyServerState(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan koneksi.');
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

  async function handleSaveFormula(nextConfig: FormulaConfig) {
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
    const res = await fetch(`/api/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Gagal menghapus siswa.');
    const data = (await res.json()) as ServerStatePayload;
    applyServerState(data);
  }


  async function handleSyncInternal(): Promise<string> {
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
    const res = await fetch('/api/reset-demo', { method: 'POST' });
    if (res.ok) {
      const data = (await res.json()) as ServerStatePayload;
      applyServerState(data);
      setKelasFilter('ALL');
    }
  }

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'ledger', label: 'Dasbor Leger & Rapot', icon: LayoutDashboard },
    { id: 'upload', label: 'Upload & Konversi Nilai', icon: Upload },
    { id: 'formula', label: 'Formula Pembobotan', icon: SlidersHorizontal },
    { id: 'attendance', label: 'Database Absensi', icon: Database },
    { id: 'github', label: 'Integrasi GitHub', icon: GitBranch },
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
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Workspace Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            SiNilai Hadir
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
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
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs text-slate-500 space-y-1">
            <p className="font-medium text-slate-700 truncate">
              {formulaConfig.schoolMeta.namaSekolah}
            </p>
            <p className="font-mono-num">
              {students.length} siswa · {attendanceStatus.totalRecords} absensi
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Data Awal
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
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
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
                exportToExcel(filteredForExport, formulaConfig, kelasFilter)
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
              {activeTab === 'ledger' && (
                <LedgerDashboardView
                  reports={computedReports}
                  formulaConfig={formulaConfig}
                  attendanceStatus={attendanceStatus}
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
                  onSave={handleSaveFormula}
                />
              )}

              {activeTab === 'attendance' && (
                <AttendanceDbView
                  records={attendanceRecords}
                  status={attendanceStatus}
                  onSyncInternal={handleSyncInternal}
                  onSyncExternalUrl={handleSyncExternalUrl}
                  onImportAttendance={handleImportAttendance}
                  onUpdateAttendanceRow={handleUpdateAttendanceRow}
                />
              )}

              {activeTab === 'github' && (
                <GitHubIntegrationView
                  sessionToken={githubSessionToken}
                  user={githubUser}
                  onAuthSuccess={(token, user) => {
                    setGithubSessionToken(token);
                    setGithubUser(user);
                  }}
                  onDisconnected={() => {
                    setGithubSessionToken(null);
                    setGithubUser(null);
                  }}
                  onDatabaseRestored={fetchState}
                  studentCount={students.length}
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
        onClose={() => setSelectedStudentId(null)}
      />
    </div>
  );
}
