import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  AttendanceDbStatus,
  ComputedStudentReport,
  FormulaConfig,
} from '../types/grading';
import {
  calcAttendanceScoreRaw,
  calcTpAvgWithAttendance,
} from '../utils/formulaEngine';
import { exportToExcel, exportToPdf } from '../utils/reportExporters';

export interface StudentGradePatch {
  tp1Praktek: number;
  tp1Formatif: number;
  tp2Praktek: number;
  tp2Formatif: number;
  tp3Praktek: number;
  tp3Formatif: number;
  tp4Praktek: number;
  tp4Formatif: number;
  nilaiSas: number;
}

interface LedgerDashboardViewProps {
  reports: ComputedStudentReport[];
  formulaConfig: FormulaConfig;
  attendanceStatus: AttendanceDbStatus;
  kelasFilter: string;
  onChangeKelasFilter: (kelas: string) => void;
  onSelectStudent: (student: ComputedStudentReport) => void;
  onUpdateStudentGrades: (id: string, patch: StudentGradePatch) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onQuickSyncAttendance: () => Promise<void>;
  onNavigateTab: (tab: 'upload' | 'formula' | 'attendance') => void;
}

type SortKey = 'no' | 'rapot_desc' | 'hadir_desc' | 'selisih_desc';

export function LedgerDashboardView({
  reports,
  formulaConfig,
  attendanceStatus,
  kelasFilter,
  onChangeKelasFilter,
  onSelectStudent,
  onUpdateStudentGrades,
  onDeleteStudent,
  onQuickSyncAttendance,
  onNavigateTab,
}: LedgerDashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'L' | 'P'>('ALL');
  const [attendanceTier, setAttendanceTier] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('no');
  const [tpDisplayMode, setTpDisplayMode] = useState<'uploaded' | 'adjusted'>('adjusted');
  const [syncing, setSyncing] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editScores, setEditScores] = useState<StudentGradePatch>({
    tp1Praktek: 0,
    tp1Formatif: 0,
    tp2Praktek: 0,
    tp2Formatif: 0,
    tp3Praktek: 0,
    tp3Formatif: 0,
    tp4Praktek: 0,
    tp4Formatif: 0,
    nilaiSas: 0,
  });

  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const bottomScrollRef = useRef<HTMLDivElement | null>(null);
  const bottomSpacerRef = useRef<HTMLDivElement | null>(null);
  const syncingScrollRef = useRef<'table' | 'bottom' | null>(null);
  const touchStartRef = useRef<{ x: number; left: number } | null>(null);
  const [hasHorizontalOverflow, setHasHorizontalOverflow] = useState(false);

  const availableClasses = useMemo(() => {
    const set = new Set(reports.map((r) => r.kelas));
    return Array.from(set).sort();
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = reports.filter((r) => {
      if (kelasFilter !== 'ALL' && r.kelas !== kelasFilter) return false;
      if (genderFilter !== 'ALL' && r.jenisKelamin !== genderFilter) return false;
      if (attendanceTier !== 'ALL' && r.tierLabel !== attendanceTier) return false;
      if (q) {
        return (
          r.nama.toLowerCase().includes(q) ||
          r.nis.toLowerCase().includes(q) ||
          r.nisn.toLowerCase().includes(q) ||
          r.kelas.toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (sortKey === 'rapot_desc') {
      return [...list].sort((a, b) => b.nilaiRapot - a.nilaiRapot);
    }
    if (sortKey === 'hadir_desc') {
      return [...list].sort((a, b) => b.persentaseKehadiran - a.persentaseKehadiran);
    }
    if (sortKey === 'selisih_desc') {
      return [...list].sort((a, b) => b.selisihKonversi - a.selisihKonversi);
    }
    return list;
  }, [reports, kelasFilter, genderFilter, attendanceTier, searchQuery, sortKey]);

  const stats = useMemo(() => {
    if (filteredReports.length === 0) {
      return {
        avgRapot: 0,
        avgAkademik: 0,
        avgKehadiran: 0,
        fullCount: 0,
        izinSakitCount: 0,
        alpaCount: 0,
      };
    }
    const sumRapot = filteredReports.reduce((acc, r) => acc + r.nilaiRapot, 0);
    const sumAkademik = filteredReports.reduce((acc, r) => acc + r.nilaiAkademikMurni, 0);
    const sumHadir = filteredReports.reduce((acc, r) => acc + r.persentaseKehadiran, 0);
    const fullCount = filteredReports.filter(
      (r) => r.tierLabel === 'Hadir Penuh (100%)'
    ).length;
    const izinSakitCount = filteredReports.filter(
      (r) => r.tierLabel === 'Pernah Absen (Sakit/Izin)'
    ).length;
    const alpaCount = filteredReports.filter((r) => r.tierLabel === 'Ada Alpa').length;

    return {
      avgRapot: Math.round(sumRapot / filteredReports.length),
      avgAkademik: Math.round(sumAkademik / filteredReports.length),
      avgKehadiran: Math.round(sumHadir / filteredReports.length),
      fullCount,
      izinSakitCount,
      alpaCount,
    };
  }, [filteredReports]);

  const chartSamples = useMemo(() => {
    if (filteredReports.length <= 6) return filteredReports;
    const sortedByAtt = [...filteredReports].sort(
      (a, b) => b.nilaiRapot - a.nilaiRapot
    );
    return [...sortedByAtt.slice(0, 3), ...sortedByAtt.slice(-3)];
  }, [filteredReports]);

  async function handleSync() {
    setSyncing(true);
    try {
      await onQuickSyncAttendance();
    } finally {
      setSyncing(false);
    }
  }

  function startInlineEdit(r: ComputedStudentReport) {
    setEditingId(r.id);
    setEditScores({
      tp1Praktek: r.tp1Praktek,
      tp1Formatif: r.tp1Formatif,
      tp2Praktek: r.tp2Praktek,
      tp2Formatif: r.tp2Formatif,
      tp3Praktek: r.tp3Praktek,
      tp3Formatif: r.tp3Formatif,
      tp4Praktek: r.tp4Praktek,
      tp4Formatif: r.tp4Formatif,
      nilaiSas: r.nilaiSas,
    });
  }

  useEffect(() => {
    const tableEl = tableScrollRef.current;
    const spacerEl = bottomSpacerRef.current;
    if (!tableEl || !spacerEl) return;
    const syncWidth = () => {
      spacerEl.style.width = `${tableEl.scrollWidth}px`;
      setHasHorizontalOverflow(tableEl.scrollWidth > tableEl.clientWidth + 1);
    };
    syncWidth();
    const ro = new ResizeObserver(syncWidth);
    ro.observe(tableEl);
    window.addEventListener('resize', syncWidth);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncWidth);
    };
  }, [filteredReports.length, tpDisplayMode]);

  function handleTableScroll() {
    if (syncingScrollRef.current === 'bottom') return;
    syncingScrollRef.current = 'table';
    if (bottomScrollRef.current && tableScrollRef.current) {
      bottomScrollRef.current.scrollLeft = tableScrollRef.current.scrollLeft;
    }
    requestAnimationFrame(() => {
      syncingScrollRef.current = null;
    });
  }

  function handleBottomScroll() {
    if (syncingScrollRef.current === 'table') return;
    syncingScrollRef.current = 'bottom';
    if (tableScrollRef.current && bottomScrollRef.current) {
      tableScrollRef.current.scrollLeft = bottomScrollRef.current.scrollLeft;
    }
    requestAnimationFrame(() => {
      syncingScrollRef.current = null;
    });
  }

  function handleTableWheel(e: React.WheelEvent<HTMLDivElement>) {
    const tableEl = tableScrollRef.current;
    const bottomEl = bottomScrollRef.current;
    if (!tableEl || !bottomEl) return;
    const horizontalDelta =
      Math.abs(e.deltaX) > 0 ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (horizontalDelta !== 0) {
      const nextLeft = Math.max(
        0,
        Math.min(
          tableEl.scrollWidth - tableEl.clientWidth,
          tableEl.scrollLeft + horizontalDelta
        )
      );
      if (nextLeft !== tableEl.scrollLeft) {
        tableEl.scrollLeft = nextLeft;
        bottomEl.scrollLeft = nextLeft;
      }
    }
  }

  function handleTableTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    const tableEl = tableScrollRef.current;
    if (!tableEl || e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      left: tableEl.scrollLeft,
    };
  }

  function handleTableTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    const tableEl = tableScrollRef.current;
    const bottomEl = bottomScrollRef.current;
    const start = touchStartRef.current;
    if (!tableEl || !bottomEl || !start || e.touches.length !== 1) return;
    const dx = start.x - e.touches[0].clientX;
    const nextLeft = Math.max(
      0,
      Math.min(tableEl.scrollWidth - tableEl.clientWidth, start.left + dx)
    );
    tableEl.scrollLeft = nextLeft;
    bottomEl.scrollLeft = nextLeft;
  }

  async function saveInlineEdit(id: string) {
    const clean = (v: number) => (!Number.isFinite(v) || v <= 0 ? 0 : Math.min(100, Math.round(v)));
    await onUpdateStudentGrades(id, {
      tp1Praktek: clean(editScores.tp1Praktek),
      tp1Formatif: clean(editScores.tp1Formatif),
      tp2Praktek: clean(editScores.tp2Praktek),
      tp2Formatif: clean(editScores.tp2Formatif),
      tp3Praktek: clean(editScores.tp3Praktek),
      tp3Formatif: clean(editScores.tp3Formatif),
      tp4Praktek: clean(editScores.tp4Praktek),
      tp4Formatif: clean(editScores.tp4Formatif),
      nilaiSas: clean(editScores.nilaiSas),
    });
    setEditingId(null);
  }

  return (
    <div className="space-y-8">
      {/* Header & Aksi Utama */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {formulaConfig.schoolMeta.namaSekolah} · {formulaConfig.schoolMeta.mataPelajaran} · Semester {formulaConfig.schoolMeta.semester} {formulaConfig.schoolMeta.tahunAjaran}
          </p>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Dasbor Leger Nilai &amp; Penyesuaian Kehadiran
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Menyinkronkan...' : 'Sinkron Absensi'}
          </button>
          <button
            type="button"
            onClick={() => exportToExcel(filteredReports, formulaConfig, kelasFilter)}
            disabled={filteredReports.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ekspor Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => exportToPdf(filteredReports, formulaConfig, kelasFilter)}
            disabled={filteredReports.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Ekspor PDF (.pdf)
          </button>
        </div>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Populasi &amp; Rata Kehadiran</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-bold font-mono-num text-slate-900">
              {stats.avgKehadiran}%
            </span>
            <span className="text-xs font-mono-num text-slate-500">
              · {filteredReports.length} siswa
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            Basis {formulaConfig.hariEfektif} hari efektif ·{' '}
            <button
              type="button"
              onClick={() => onNavigateTab('attendance')}
              className="text-teal-700 hover:underline font-medium"
            >
              {attendanceStatus.totalRecords} di DB Absensi
            </button>
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Rata-rata Nilai Rapot</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-bold font-mono-num text-slate-900">
              {stats.avgRapot}
            </span>
            <span className="text-xs font-mono-num text-slate-500">
              vs {stats.avgAkademik} awal
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5 font-mono-num">
            Selisih rata-rata:{' '}
            <span
              className={
                stats.avgRapot - stats.avgAkademik >= 0
                  ? 'text-emerald-700 font-semibold'
                  : 'text-rose-700 font-semibold'
              }
            >
              {stats.avgRapot - stats.avgAkademik >= 0 ? '+' : ''}
              {stats.avgRapot - stats.avgAkademik} poin
            </span>
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Hierarki Kedisiplinan</p>
          <div className="mt-2 flex items-baseline gap-2.5 flex-wrap">
            <span className="text-xl font-bold font-mono-num text-emerald-700">
              {stats.fullCount}
            </span>
            <span className="text-xs text-slate-600">Penuh</span>
            <span className="text-slate-300">·</span>
            <span className="text-lg font-semibold font-mono-num text-amber-700">
              {stats.izinSakitCount}
            </span>
            <span className="text-xs text-slate-600">Izin/Sakit</span>
            <span className="text-slate-300">·</span>
            <span className="text-lg font-semibold font-mono-num text-rose-700">
              {stats.alpaCount}
            </span>
            <span className="text-xs text-slate-600">Alpa</span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5 font-mono-num">
            Skor Hadir Maks {formulaConfig.maxNilaiKehadiran} · Porsi {formulaConfig.bobotKehadiranKomponen}% Hadir + {formulaConfig.bobotNilaiAsliKomponen}% Asli
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Formula Pembobotan Aktif</p>
          <p className="mt-2 text-sm font-semibold font-mono-num text-slate-900">
            {formulaConfig.bobotTP}% Rata2 TP · {formulaConfig.bobotSAS}% SAS
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono-num">
            Rapot {formulaConfig.minNilaiRapot}–{formulaConfig.maxNilaiRapot} · Kosong {formulaConfig.nilaiMinimalKosongNol}–{formulaConfig.nilaiMaksimalKosong} · &lt;{formulaConfig.batasNilaiBawah}→{formulaConfig.maxNilaiDiBawahBatas} · ≥{formulaConfig.maxNilaiPraktekFormatif}→{formulaConfig.maxNilaiPraktekFormatif}{' '}
            <button
              type="button"
              onClick={() => onNavigateTab('formula')}
              className="font-sans text-teal-700 hover:underline font-medium"
            >
              Ubah
            </button>
          </p>
        </div>
      </div>

      {/* Visual Perbandingan Dampak Konversi */}
      {chartSamples.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Visualisasi Transparansi Konversi: Nilai Awal vs Nilai Rapot
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Menunjukkan bagaimana Praktek &amp; Formatif dikalikan kehadiran serta jaminan nilai penuh bagi siswa tanpa absen.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-slate-300 inline-block rounded-xs" />
                Nilai Akademik Awal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-teal-700 inline-block rounded-xs" />
                Nilai Rapot (Setelah Kehadiran)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3 pt-1">
            {chartSamples.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectStudent(s)}
                className="text-left group py-1.5 border-b border-slate-100 hover:bg-slate-50/70 rounded px-1.5 -mx-1.5 transition-colors"
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-800 truncate max-w-[165px] group-hover:text-teal-800">
                    {s.nama}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-500 shrink-0">
                    Hadir {s.persentaseKehadiran}% · A:{s.alpa} ·{' '}
                    <span
                      className={
                        s.selisihKonversi >= 0
                          ? 'text-emerald-700 font-semibold'
                          : 'text-rose-700 font-semibold'
                      }
                    >
                      {s.selisihKonversi >= 0 ? `+${s.selisihKonversi}` : s.selisihKonversi}
                    </span>
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-slate-300"
                        style={{ width: `${Math.min(100, s.nilaiAkademikMurni)}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-[11px] font-mono-num text-slate-500">
                      {s.nilaiAkademikMurni}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className={`h-full ${
                          s.selisihKonversi >= 0 ? 'bg-teal-700' : 'bg-rose-600'
                        }`}
                        style={{ width: `${Math.min(100, s.nilaiRapot)}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-[11px] font-mono-num font-bold text-slate-900">
                      {s.nilaiRapot}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filter Toolbar & Tabel Leger Nilai */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 rounded-t-lg">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari Nama, NIS, NISN..."
                className="pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-56 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <select
              value={kelasFilter}
              onChange={(e) => onChangeKelasFilter(e.target.value)}
              aria-label="Filter Kelas"
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
            >
              <option value="ALL">Semua Kelas</option>
              {availableClasses.map((k) => (
                <option key={k} value={k}>
                  Kelas {k}
                </option>
              ))}
            </select>

            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value as 'ALL' | 'L' | 'P')}
              aria-label="Filter Jenis Kelamin"
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
            >
              <option value="ALL">L &amp; P</option>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>

            <select
              value={attendanceTier}
              onChange={(e) => setAttendanceTier(e.target.value)}
              aria-label="Filter Tier Kehadiran"
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
            >
              <option value="ALL">Semua Tier Kehadiran</option>
              <option value="Hadir Penuh (100%)">Hadir Penuh (100%)</option>
              <option value="Pernah Absen (Sakit/Izin)">Pernah Absen (Sakit/Izin)</option>
              <option value="Ada Alpa">Ada Alpa</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="Urutkan Tabel"
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
            >
              <option value="no">Urutan Default</option>
              <option value="rapot_desc">Nilai Rapot Tertinggi</option>
              <option value="hadir_desc">Kehadiran Tertinggi</option>
              <option value="selisih_desc">Kenaikan Poin Tertinggi</option>
            </select>
          </div>
        </div>

        {/* Informasi Aturan Perhitungan Otomatis & Mode Tampilan TP */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span>
            {tpDisplayMode === 'uploaded' ? (
              <>
                Kolom TP menampilkan <span className="font-semibold text-slate-800">nilai upload asli</span> tanpa diubah. Kosong ({formulaConfig.nilaiMinimalKosongNol}–{formulaConfig.nilaiMaksimalKosong}), &lt;{formulaConfig.batasNilaiBawah} naik maks {formulaConfig.maxNilaiDiBawahBatas}, ≥{formulaConfig.maxNilaiPraktekFormatif} maks {formulaConfig.maxNilaiPraktekFormatif} sesuai hadir.
              </>
            ) : (
              <>
                Kolom TP menampilkan hasil penyesuaian kehadiran (<span className="font-semibold text-slate-800">Kosong {formulaConfig.nilaiMinimalKosongNol}–{formulaConfig.nilaiMaksimalKosong} · &lt;{formulaConfig.batasNilaiBawah} maks {formulaConfig.maxNilaiDiBawahBatas} · 79–91: {formulaConfig.bobotKehadiranKomponen}%+{formulaConfig.bobotNilaiAsliKomponen}% · ≥{formulaConfig.maxNilaiPraktekFormatif} maks {formulaConfig.maxNilaiPraktekFormatif}</span>).
              </>
            )}
          </span>
          <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setTpDisplayMode('uploaded')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                tpDisplayMode === 'uploaded'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nilai Upload Asli
            </button>
            <button
              type="button"
              onClick={() => setTpDisplayMode('adjusted')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                tpDisplayMode === 'adjusted'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hasil Penyesuaian
            </button>
          </div>
        </div>

        {filteredReports.length === 0 ? (
          <div className="p-12 text-center space-y-3 rounded-b-lg">
            <p className="text-sm font-medium text-slate-800">
              {reports.length === 0
                ? 'Belum ada data nilai siswa.'
                : 'Tidak ada data siswa yang cocok dengan filter saat ini.'}
            </p>
            <p className="text-xs text-slate-500">
              {reports.length === 0
                ? 'Silakan unggah file nilai Excel/CSV atau input siswa secara manual untuk memulai.'
                : 'Coba ubah filter pencarian atau unggah file nilai siswa baru.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('upload')}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
            >
              Upload Nilai Siswa
            </button>
          </div>
        ) : (
          <>
            <div
              ref={tableScrollRef}
              onScroll={handleTableScroll}
              onWheel={handleTableWheel}
              onTouchStart={handleTableTouchStart}
              onTouchMove={handleTableTouchMove}
              className="overflow-y-auto overflow-x-hidden max-h-[68vh] relative"
            >
              <table className="w-full text-[11px] border-separate border-spacing-0">
              <thead className="sticky top-0 z-20 bg-slate-50 text-slate-700 [&_th]:border-b [&_th]:border-slate-200">
                <tr className="bg-slate-50">
                  <th
                    rowSpan={3}
                    className="sticky left-0 z-30 bg-slate-50 px-2 py-2 text-center font-semibold border-r border-slate-200 w-[44px] min-w-[44px] max-w-[44px]"
                  >
                    No
                  </th>
                  <th
                    rowSpan={3}
                    className="sticky left-[44px] z-30 bg-slate-50 px-3 py-2 text-left font-semibold border-r border-slate-300 min-w-[185px] shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]"
                  >
                    NAMA
                  </th>
                  <th
                    rowSpan={3}
                    className="bg-slate-50 px-2.5 py-2 text-left font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    NIS
                  </th>
                  <th
                    rowSpan={3}
                    className="bg-slate-50 px-2.5 py-2 text-left font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    NISN
                  </th>
                  <th
                    rowSpan={3}
                    className="bg-slate-50 px-2 py-2 text-center font-semibold border-r border-slate-200"
                  >
                    KELAS
                  </th>
                  <th
                    rowSpan={3}
                    className="bg-slate-50 px-2 py-2 text-center font-semibold border-r border-slate-200"
                  >
                    JK
                  </th>
                  <th
                    rowSpan={3}
                    className="bg-slate-50 px-2.5 py-2 text-right font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    TOTAL KEHADIRAN
                  </th>
                  <th
                    colSpan={12}
                    className="px-2 py-1.5 text-center font-semibold border-r border-slate-200 bg-slate-100"
                  >
                    {tpDisplayMode === 'uploaded'
                      ? 'NILAI PER TP 1-4 (NILAI UPLOAD ASLI, RATA2 BULAT)'
                      : `NILAI PER TP 1-4 (${formulaConfig.bobotKehadiranKomponen}% KEHADIRAN + ${formulaConfig.bobotNilaiAsliKomponen}% ASLI, RATA2 BULAT)`}
                  </th>
                  <th
                    rowSpan={3}
                    className="bg-slate-50 px-2.5 py-2 text-right font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    RATA2 TP
                  </th>
                  <th
                    rowSpan={3}
                    className="px-2.5 py-2 text-right font-semibold border-r border-slate-200 whitespace-nowrap bg-slate-100"
                    title={`Rata-rata TP hasil ${formulaConfig.bobotKehadiranKomponen}% Skor Kehadiran + ${formulaConfig.bobotNilaiAsliKomponen}% Nilai Asli`}
                  >
                    TP × HADIR
                  </th>
                  <th
                    rowSpan={3}
                    className="bg-slate-50 px-2.5 py-2 text-right font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    NILAI SAS
                  </th>
                  <th
                    rowSpan={3}
                    className="px-2.5 py-2 text-right font-semibold border-r border-slate-200 bg-teal-50 text-teal-900 whitespace-nowrap"
                  >
                    NILAI RAPOT
                  </th>
                  <th
                    colSpan={4}
                    className="px-2 py-1.5 text-center font-semibold border-r border-slate-200 bg-slate-100 whitespace-nowrap"
                    title="Dihitung dari (Rata2 TP + Nilai SAS) / 2"
                  >
                    KETERCAPAIAN TP ((TP+SAS)/2)
                  </th>
                  <th
                    rowSpan={3}
                    className="bg-slate-50 px-2.5 py-2 text-right font-semibold whitespace-nowrap"
                  >
                    AKSI
                  </th>
                </tr>
                <tr className="bg-slate-100">
                  <th
                    colSpan={3}
                    className="px-2 py-1 text-center font-semibold border-b border-r border-slate-200"
                  >
                    TP 1
                  </th>
                  <th
                    colSpan={3}
                    className="px-2 py-1 text-center font-semibold border-b border-r border-slate-200 bg-slate-200/40"
                  >
                    TP 2
                  </th>
                  <th
                    colSpan={3}
                    className="px-2 py-1 text-center font-semibold border-b border-r border-slate-200"
                  >
                    TP 3
                  </th>
                  <th
                    colSpan={3}
                    className="px-2 py-1 text-center font-semibold border-b border-r border-slate-200 bg-slate-200/40"
                  >
                    TP 4
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-1.5 text-center font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    TP 1
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-1.5 text-center font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    TP 2
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-1.5 text-center font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    TP 3
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-1.5 text-center font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    TP 4
                  </th>
                </tr>
                <tr className="bg-slate-50 text-[10px] text-slate-600">
                  {([1, 2, 3, 4] as const).map((tpNum) => {
                    const altBg = tpNum === 2 || tpNum === 4 ? 'bg-slate-100/70' : '';
                    return (
                      <Fragment key={`hdr-${tpNum}`}>
                        <th
                          className={`px-2 py-1 text-right font-medium border-r border-slate-200 ${altBg}`}
                        >
                          Praktek
                        </th>
                        <th
                          className={`px-2 py-1 text-right font-medium border-r border-slate-200 ${altBg}`}
                        >
                          Formatif
                        </th>
                        <th
                          className={`px-2 py-1 text-right font-semibold text-slate-800 border-r border-slate-200 ${altBg}`}
                        >
                          Rata2
                        </th>
                      </Fragment>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="[&_td]:border-b [&_td]:border-slate-200">
                {filteredReports.map((r, idx) => {
                  const isEditing = editingId === r.id;

                  const tpPairs = [
                    {
                      num: 1,
                      pKey: 'tp1Praktek' as const,
                      fKey: 'tp1Formatif' as const,
                      pRaw: r.tp1Praktek,
                      fRaw: r.tp1Formatif,
                      pHadir: r.tp1PraktekHadir,
                      fHadir: r.tp1FormatifHadir,
                      rawAvg: r.tp1Raw,
                      adjAvg: r.tp1,
                      altBg: '',
                    },
                    {
                      num: 2,
                      pKey: 'tp2Praktek' as const,
                      fKey: 'tp2Formatif' as const,
                      pRaw: r.tp2Praktek,
                      fRaw: r.tp2Formatif,
                      pHadir: r.tp2PraktekHadir,
                      fHadir: r.tp2FormatifHadir,
                      rawAvg: r.tp2Raw,
                      adjAvg: r.tp2,
                      altBg: 'bg-slate-50/60',
                    },
                    {
                      num: 3,
                      pKey: 'tp3Praktek' as const,
                      fKey: 'tp3Formatif' as const,
                      pRaw: r.tp3Praktek,
                      fRaw: r.tp3Formatif,
                      pHadir: r.tp3PraktekHadir,
                      fHadir: r.tp3FormatifHadir,
                      rawAvg: r.tp3Raw,
                      adjAvg: r.tp3,
                      altBg: '',
                    },
                    {
                      num: 4,
                      pKey: 'tp4Praktek' as const,
                      fKey: 'tp4Formatif' as const,
                      pRaw: r.tp4Praktek,
                      fRaw: r.tp4Formatif,
                      pHadir: r.tp4PraktekHadir,
                      fHadir: r.tp4FormatifHadir,
                      rawAvg: r.tp4Raw,
                      adjAvg: r.tp4,
                      altBg: 'bg-slate-50/60',
                    },
                  ];

                  return (
                    <tr
                      key={r.id}
                      className="group hover:bg-slate-50 transition-colors"
                    >
                      <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 px-2 py-2 text-center font-mono-num text-slate-500 border-r border-slate-200 w-[44px] min-w-[44px] max-w-[44px]">
                        {idx + 1}
                      </td>
                      <td className="sticky left-[44px] z-10 bg-white group-hover:bg-slate-50 px-3 py-2 font-medium text-slate-900 border-r border-slate-300 min-w-[185px] whitespace-nowrap shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(r)}
                          className="text-left hover:text-teal-700 hover:underline font-medium"
                        >
                          {r.nama}
                        </button>
                      </td>
                      <td className="px-2.5 py-2 font-mono-num text-slate-700 border-r border-slate-100 whitespace-nowrap">
                        {r.nis}
                      </td>
                      <td className="px-2.5 py-2 font-mono-num text-slate-500 border-r border-slate-100 whitespace-nowrap">
                        {r.nisn}
                      </td>
                      <td className="px-2 py-2 text-center text-slate-700 border-r border-slate-100 whitespace-nowrap">
                        {r.kelas}
                      </td>
                      <td className="px-2 py-2 text-center font-mono-num text-slate-700 border-r border-slate-100">
                        {r.jenisKelamin}
                      </td>
                      <td
                        className="px-2.5 py-2 text-right font-mono-num border-r border-slate-100 whitespace-nowrap"
                        title={`H:${r.totalKehadiran} S:${r.sakit} I:${r.izin} A:${r.alpa} -> Skor Kehadiran: ${r.nilaiKehadiran}/${formulaConfig.maxNilaiKehadiran}`}
                      >
                        <span className="font-semibold text-slate-900">
                          {r.totalKehadiran}/{formulaConfig.hariEfektif}
                        </span>{' '}
                        <span
                          className={`text-[10px] ${
                            r.tierLabel === 'Hadir Penuh (100%)'
                              ? 'text-emerald-700 font-medium'
                              : r.tierLabel === 'Ada Alpa'
                              ? 'text-rose-700 font-medium'
                              : 'text-amber-700 font-medium'
                          }`}
                        >
                          (Skor {r.nilaiKehadiran})
                        </span>
                      </td>

                      {/* TP 1..4 */}
                      {tpPairs.map((tp) => {
                        const nilaiKehadiranRaw = calcAttendanceScoreRaw(
                          Math.min(formulaConfig.hariEfektif, Math.max(0, r.totalKehadiran)),
                          r.sakit,
                          r.izin,
                          r.alpa,
                          formulaConfig
                        );
                        const liveAvg = isEditing
                          ? tpDisplayMode === 'adjusted'
                            ? calcTpAvgWithAttendance(
                                editScores[tp.pKey],
                                editScores[tp.fKey],
                                nilaiKehadiranRaw,
                                formulaConfig
                              ).rataTp
                            : Math.round(
                                ((editScores[tp.pKey] <= 0
                                  ? formulaConfig.nilaiMinimalKosongNol ?? 40
                                  : editScores[tp.pKey]) +
                                  (editScores[tp.fKey] <= 0
                                    ? formulaConfig.nilaiMinimalKosongNol ?? 40
                                    : editScores[tp.fKey])) /
                                  2
                              )
                          : tpDisplayMode === 'uploaded'
                          ? tp.rawAvg
                          : tp.adjAvg;

                        return (
                          <Fragment key={`${r.id}-tp-${tp.num}`}>
                            <td
                              className={`px-2 py-2 text-right font-mono-num text-slate-700 border-r border-slate-100 ${tp.altBg}`}
                              title={`Upload asli: ${tp.pRaw <= 0 ? 'Kosong (0)' : tp.pRaw} · Hasil penyesuaian kehadiran: ${tp.pHadir}`}
                            >
                              {isEditing ? (
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={editScores[tp.pKey]}
                                  onChange={(e) =>
                                    setEditScores({
                                      ...editScores,
                                      [tp.pKey]: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-11 px-1 py-0.5 text-right border border-teal-600 rounded"
                                />
                              ) : tpDisplayMode === 'uploaded' ? (
                                tp.pRaw <= 0 ? (
                                  <span className="text-slate-400">0</span>
                                ) : (
                                  tp.pRaw
                                )
                              ) : (
                                <span
                                  className={
                                    tp.pRaw <= 0 ? 'text-teal-800 font-medium' : undefined
                                  }
                                >
                                  {tp.pHadir}
                                </span>
                              )}
                            </td>
                            <td
                              className={`px-2 py-2 text-right font-mono-num text-slate-700 border-r border-slate-100 ${tp.altBg}`}
                              title={`Upload asli: ${tp.fRaw <= 0 ? 'Kosong (0)' : tp.fRaw} · Hasil penyesuaian kehadiran: ${tp.fHadir}`}
                            >
                              {isEditing ? (
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={editScores[tp.fKey]}
                                  onChange={(e) =>
                                    setEditScores({
                                      ...editScores,
                                      [tp.fKey]: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-11 px-1 py-0.5 text-right border border-teal-600 rounded"
                                />
                              ) : tpDisplayMode === 'uploaded' ? (
                                tp.fRaw <= 0 ? (
                                  <span className="text-slate-400">0</span>
                                ) : (
                                  tp.fRaw
                                )
                              ) : (
                                <span
                                  className={
                                    tp.fRaw <= 0 ? 'text-teal-800 font-medium' : undefined
                                  }
                                >
                                  {tp.fHadir}
                                </span>
                              )}
                            </td>
                            <td
                              className={`px-2 py-2 text-right font-mono-num font-semibold text-slate-900 border-r border-slate-200 ${tp.altBg}`}
                            >
                              {liveAvg}
                            </td>
                          </Fragment>
                        );
                      })}

                      {/* RATA2 TP (Asli Upload) */}
                      <td className="px-2.5 py-2 text-right font-mono-num font-semibold text-slate-800 border-r border-slate-100">
                        {r.rataRataTpRaw}
                      </td>

                      {/* TP × HADIR */}
                      <td
                        className="px-2.5 py-2 text-right font-mono-num font-medium text-slate-700 bg-slate-50/70 border-r border-slate-100"
                        title={`Rata-rata TP setelah ${formulaConfig.bobotKehadiranKomponen}% Skor Kehadiran (${r.nilaiKehadiran}) + ${formulaConfig.bobotNilaiAsliKomponen}% Nilai Asli`}
                      >
                        {r.rataRataTp}
                      </td>

                      {/* NILAI SAS */}
                      <td className="px-2.5 py-2 text-right font-mono-num border-r border-slate-100">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={editScores.nilaiSas}
                            onChange={(e) =>
                              setEditScores({
                                ...editScores,
                                nilaiSas: Number(e.target.value) || 0,
                              })
                            }
                            className="w-12 px-1 py-0.5 text-right border border-teal-600 rounded"
                          />
                        ) : (
                          <span className="text-slate-800">{r.nilaiSas}</span>
                        )}
                      </td>

                      {/* NILAI RAPOT */}
                      <td className="px-2.5 py-2 text-right font-mono-num bg-teal-50/40 border-r border-slate-200 whitespace-nowrap">
                        <span className="text-xs font-bold text-slate-900">
                          {r.nilaiRapot}
                        </span>{' '}
                        <span
                          className={`text-[10px] font-medium ${
                            r.selisihKonversi >= 0
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                          }`}
                          title={`Dibanding nilai akademik awal (${r.nilaiAkademikMurni})`}
                        >
                          ({r.selisihKonversi >= 0 ? `+${r.selisihKonversi}` : r.selisihKonversi})
                        </span>
                      </td>

                      {/* TINGKAT KETERCAPAIAN TP (TP 1, TP 2, TP 3, TP 4 -> 1 R & 1 T saja) */}
                      {r.ketercapaianTp.statuses.map((st, tpIdx) => (
                        <td
                          key={`ket-${tpIdx}`}
                          className={`px-2 py-2 text-center font-mono-num font-bold border-r border-slate-100 ${
                            st === 'T'
                              ? 'bg-emerald-50/70 text-emerald-700'
                              : st === 'R'
                              ? 'bg-rose-50/70 text-rose-700'
                              : 'text-slate-300 font-normal'
                          }`}
                          title={`TP ${tpIdx + 1}: (Rata2 TP + SAS) / 2 = ${r.ketercapaianTp.scores[tpIdx]}${
                            st === 'T' ? ' · Tertinggi (T)' : st === 'R' ? ' · Terendah (R)' : ''
                          }`}
                        >
                          {st}
                        </td>
                      ))}

                      {/* AKSI */}
                      <td className="px-2.5 py-2 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => saveInlineEdit(r.id)}
                              className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="text-xs text-slate-500 hover:text-slate-800"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onSelectStudent(r)}
                              className="p-1 text-slate-600 hover:text-teal-700 hover:bg-slate-100 rounded transition-colors"
                              title="Lihat Laporan Ringkasan Siswa"
                              aria-label={`Lihat ringkasan ${r.nama}`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => startInlineEdit(r)}
                              className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
                              title="Edit Nilai Praktek, Formatif & SAS"
                              aria-label={`Edit nilai ${r.nama}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteStudent(r.id)}
                              className="p-1 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded transition-colors"
                              title="Hapus dari daftar"
                              aria-label={`Hapus ${r.nama}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
            {/* Satu-satunya penggulir horizontal beku di bawah agar tidak tenggelam saat scroll */}
            <div
              ref={bottomScrollRef}
              onScroll={handleBottomScroll}
              className={`sticky bottom-0 z-30 overflow-x-auto overflow-y-hidden sticky-x-bar bg-slate-50 border-t border-slate-200 rounded-b-lg ${
                hasHorizontalOverflow ? 'block' : 'hidden'
              }`}
              aria-label="Penggulir horizontal tabel nilai"
            >
              <div ref={bottomSpacerRef} className="h-px" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
