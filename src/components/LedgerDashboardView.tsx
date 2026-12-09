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
  ComputedStudentReport,
  FormulaConfig,
  GradingVersion,
} from '../types/grading';
import {
  calcAttendanceScoreRaw,
  calcTpAvgWithAttendance,
  calcTpComponentV5,
  resolveEffectiveFormulaForClass,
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
  gradingVersion: GradingVersion;
  onChangeGradingVersion: (version: GradingVersion) => void;
  kelasFilter: string;
  onChangeKelasFilter: (kelas: string) => void;
  onSelectStudent: (student: ComputedStudentReport) => void;
  onUpdateStudentGrades: (id: string, patch: StudentGradePatch) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onQuickSyncAttendance: () => Promise<void>;
  onNavigateTab: (tab: 'dashboard' | 'upload' | 'formula' | 'attendance') => void;
}

type SortKey = 'no' | 'rapot_desc' | 'hadir_desc' | 'selisih_desc';

export function LedgerDashboardView({
  reports,
  formulaConfig,
  gradingVersion,
  onChangeGradingVersion,
  kelasFilter,
  onChangeKelasFilter,
  onSelectStudent,
  onUpdateStudentGrades,
  onDeleteStudent,
  onQuickSyncAttendance,
  onNavigateTab,
}: LedgerDashboardViewProps) {
  const isWeighted = gradingVersion === 'weighted';
  const isRaw = gradingVersion === 'raw';
  const isAutoRank = gradingVersion === 'attendance_rank';
  const isRawWeighted = gradingVersion === 'raw_weighted';
  const isTp80Absen20 = gradingVersion === 'tp80_absen20';
  const isV6 = gradingVersion === 'v6_tp50_sas30_absen20';
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'L' | 'P'>('ALL');
  const [attendanceTier, setAttendanceTier] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('no');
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
      return [...list].sort((a, b) =>
        isWeighted
          ? b.nilaiRapot - a.nilaiRapot
          : isAutoRank
          ? b.nilaiRapotAuto - a.nilaiRapotAuto
          : isRawWeighted
          ? b.nilaiRapotRawWeighted - a.nilaiRapotRawWeighted
          : isTp80Absen20
          ? b.nilaiRapotV5 - a.nilaiRapotV5
          : isV6
          ? b.nilaiRapotV6 - a.nilaiRapotV6
          : b.nilaiRapotAsli - a.nilaiRapotAsli
      );
    }
    if (sortKey === 'hadir_desc') {
      return [...list].sort((a, b) => b.persentaseKehadiran - a.persentaseKehadiran);
    }
    if (sortKey === 'selisih_desc') {
      return [...list].sort((a, b) =>
        isAutoRank
          ? b.selisihAuto - a.selisihAuto
          : isRawWeighted
          ? b.selisihRawWeighted - a.selisihRawWeighted
          : isTp80Absen20
          ? b.selisihV5 - a.selisihV5
          : isV6
          ? b.selisihV6 - a.selisihV6
          : b.selisihKonversi - a.selisihKonversi
      );
    }
    return list;
  }, [reports, kelasFilter, genderFilter, attendanceTier, searchQuery, sortKey, isWeighted, isAutoRank, isRawWeighted, isTp80Absen20, isV6]);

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
  }, [filteredReports.length, gradingVersion]);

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
            {isWeighted
              ? 'Leger & Rapot — Versi 1 (Pembobotan Kehadiran)'
              : isAutoRank
              ? 'Leger & Rapot — Versi 3 (Otomatis Kehadiran 100% Tertinggi)'
              : isRawWeighted
              ? 'Leger & Rapot — Versi 4 (Nilai Asli × Bobot Kehadiran)'
              : isTp80Absen20
              ? 'Leger & Rapot — Versi 5 (80% Asli TP + 20% Absen)'
              : isV6
              ? 'Leger & Rapot — Versi 6 (TP 50% + SAS 30% + Hadir 20%)'
              : 'Leger & Rapot — Versi 2 (Nilai Asli Upload)'}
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
            onClick={() =>
              exportToExcel(filteredReports, formulaConfig, kelasFilter, gradingVersion)
            }
            disabled={filteredReports.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ekspor Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() =>
              exportToPdf(filteredReports, formulaConfig, kelasFilter, gradingVersion)
            }
            disabled={filteredReports.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Ekspor PDF (.pdf)
          </button>
        </div>
      </div>

      {/* Pemilih 4 Versi Utama */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[240px] flex-1">
          <p className="text-xs font-semibold text-slate-900">
            Pilih Versi Perhitungan Nilai
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {isWeighted &&
              'Versi 1 aktif: Praktek & Formatif disesuaikan dengan skor kehadiran sebelum digabungkan ke Nilai Rapot.'}
            {isRaw &&
              'Versi 2 aktif: Menggunakan nilai asli hasil upload apa adanya tanpa ada pembobotan kehadiran.'}
            {isAutoRank &&
              'Versi 3 aktif: Nilai TP otomatis menyesuaikan kehadiran — siswa 100% selalu tertinggi di atas ≤99%, tanpa mengubah nilai asli SAS.'}
            {isRawWeighted &&
              'Versi 4 aktif: Nilai semuanya asli, setiap TP (Praktek & Formatif) dikalikan bobot kehadirannya, nilai SAS & rumus rapot tetap sama.'}
            {isTp80Absen20 &&
              'Versi 5 aktif: Nilai asli TP (Praktek & Formatif) × 80% + Nilai Absen × 20%; Nilai Rapot = Rata2 TP keseluruhan × 60% + Nilai SAS × 40%.'}
            {isV6 &&
              'Versi 6 aktif: Semua nilai asli + nilai kehadiran; Nilai Rapot = (Rata2 TP × 50%) + (Nilai SAS × 30%) + (Nilai Kehadiran × 20%). Jika melebihi batas maksimal, komponen tertinggi diturunkan.'}
          </p>
        </div>
        <div className="inline-flex flex-wrap items-center rounded-lg border border-slate-300 bg-slate-100 p-1 gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onChangeGradingVersion('weighted')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              isWeighted
                ? 'bg-teal-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            Versi 1: Pembobotan Kehadiran
          </button>
          <button
            type="button"
            onClick={() => onChangeGradingVersion('raw')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              isRaw
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            Versi 2: Nilai Asli Upload (Tanpa Kehadiran)
          </button>
          <button
            type="button"
            onClick={() => onChangeGradingVersion('attendance_rank')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              isAutoRank
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            Versi 3: Otomatis Kehadiran (100% Tertinggi)
          </button>
          <button
            type="button"
            onClick={() => onChangeGradingVersion('raw_weighted')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              isRawWeighted
                ? 'bg-amber-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            Versi 4: Asli × Bobot Kehadiran
          </button>
          <button
            type="button"
            onClick={() => onChangeGradingVersion('tp80_absen20')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              isTp80Absen20
                ? 'bg-sky-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            Versi 5: TP 80% + Absen 20%
          </button>
          <button
            type="button"
            onClick={() => onChangeGradingVersion('v6_tp50_sas30_absen20')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              isV6
                ? 'bg-violet-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            Versi 6: TP 50% + SAS 30% + Hadir 20%
          </button>
        </div>
      </div>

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

        {/* Informasi Aturan Perhitungan */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span>
            {isWeighted ? (
              <>
                <span className="font-semibold text-teal-800">Versi 1 (Pembobotan Kehadiran):</span>{' '}
                0/Kosong {formulaConfig.nilaiMinimalKosongNol}–{formulaConfig.nilaiMaksimalKosong} · &lt;{formulaConfig.batasNilaiRendah} naik {formulaConfig.minNilaiNaikRendah}–{formulaConfig.maxNilaiDiBawahBatas} · {formulaConfig.batasNilaiRendah}–{formulaConfig.batasNilaiBawah - 1} maks {formulaConfig.maxNilaiDiBawahBatas} · {formulaConfig.batasNilaiBawah}–{formulaConfig.maxNilaiPraktekFormatif - 1} ({formulaConfig.bobotKehadiranKomponen}% Hadir + {formulaConfig.bobotNilaiAsliKomponen}% Asli) · ≥{formulaConfig.maxNilaiPraktekFormatif} maks {formulaConfig.maxNilaiPraktekFormatif}.
              </>
            ) : isAutoRank ? (
              <>
                <span className="font-semibold text-indigo-800">Versi 3 (Otomatis Kehadiran · 100% Tertinggi):</span>{' '}
                Nilai TP disesuaikan agar siswa kehadiran 100% selalu berada di atas siswa kehadiran ≤99% berbasis nilai upload, sedangkan <span className="font-semibold text-slate-800">nilai SAS tetap asli</span>.
              </>
            ) : isRawWeighted ? (
              <>
                <span className="font-semibold text-amber-800">Versi 4 (Nilai Asli × Bobot Kehadiran):</span>{' '}
                Nilai semuanya asli (kosong/0 tetap 0), setiap TP (Praktek &amp; Formatif) dikalikan bobot kehadirannya (H×{formulaConfig.bobotHadir}+S×{formulaConfig.bobotSakit}+I×{formulaConfig.bobotIzin}+A×{formulaConfig.bobotAlpa})/{formulaConfig.hariEfektif}, nilai SAS &amp; rumus rapot tetap sama.
              </>
            ) : isTp80Absen20 ? (
              <>
                <span className="font-semibold text-sky-800">Versi 5 (80% Asli TP + 20% Nilai Absen):</span>{' '}
                0/Kosong → {formulaConfig.nilaiMinimalKosongNol}–{formulaConfig.nilaiMaksimalKosong} · &lt;{formulaConfig.batasNilaiBawah} → {formulaConfig.minNilaiNaikRendah}–{formulaConfig.maxNilaiDiBawahBatas} · ≥{formulaConfig.batasNilaiBawah} = Asli × 80% + Absen × 20%, lalu Rapot = 60% TP + 40% SAS asli, Batas Rapot {formulaConfig.minNilaiRapot}–{formulaConfig.maxNilaiRapot}{' '}
                {formulaConfig.modePembatasanRapotMaks === 'cap_rapot_only'
                  ? '(hanya Formatif siswa melebihi batas yang diturunkan agar proses & hasil cocok).'
                  : formulaConfig.modePembatasanRapotMaks === 'even_all_tp'
                  ? '(jika ada siswa melebihi, semua TP Praktek & Formatif 1 kelas diturunkan merata tanpa memotong ganda absensi).'
                  : '(jika ada siswa melebihi, Formatif 1 kelas diturunkan adil).'}
              </>
            ) : isV6 ? (
              <>
                <span className="font-semibold text-violet-800">Versi 6 (TP 50% + SAS 30% + Hadir 20%):</span>{' '}
                Semua nilai TP &amp; SAS asli + Nilai Kehadiran (maks {formulaConfig.maxNilaiKehadiran}), Rapot = (Rata2 TP × 50%) + (SAS × 30%) + (Kehadiran × 20%), Batas Rapot {formulaConfig.minNilaiRapot}–{formulaConfig.maxNilaiRapot} (jika melebihi batas maks, nilai tertinggi dari 3 penilaian tersebut dikurangi).
              </>
            ) : (
              <>
                <span className="font-semibold text-slate-900">Versi 2 (Nilai Asli Upload):</span>{' '}
                Seluruh nilai Praktek, Formatif, Rata2 TP, SAS, Rapot, dan Ketercapaian dihitung murni dari nilai upload tanpa pembobotan kehadiran.
              </>
            )}
            {(() => {
              if (isRaw) return null;
              const adjustedClasses = Array.from(
                new Set(
                  filteredReports
                    .filter((item) => {
                      const d = isWeighted
                        ? item.formatifCapDropV1
                        : isAutoRank
                        ? item.formatifCapDropV3
                        : isRawWeighted
                        ? item.formatifCapDropV4
                        : isV6
                        ? item.capDropV6
                        : item.formatifCapDropV5;
                      return d > 0;
                    })
                    .map((item) => item.kelas)
                )
              ).sort();
              if (adjustedClasses.length === 0) return null;
              return (
                <span className="ml-2 font-medium text-amber-800">
                  {formulaConfig.modePembatasanRapotMaks === 'cap_rapot_only'
                    ? `· Penyesuaian batas maks ${formulaConfig.maxNilaiRapot} aktif pada siswa tertinggi di kelas: ${adjustedClasses.join(', ')}.`
                    : `· Penyesuaian batas maks ${formulaConfig.maxNilaiRapot} aktif serentak di kelas: ${adjustedClasses.join(', ')}.`}
                </span>
              );
            })()}
          </span>
          <span className="text-[11px] font-mono-num text-slate-500">
            Menampilkan {filteredReports.length} siswa
          </span>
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
                    {isWeighted
                      ? 'NILAI PER TP 1-4 (PEMBOBOTAN KEHADIRAN, RATA2 BULAT)'
                      : isAutoRank
                      ? 'NILAI PER TP 1-4 (OTOMATIS KEHADIRAN 100% TERTINGGI)'
                      : isRawWeighted
                      ? 'NILAI PER TP 1-4 (NILAI ASLI × BOBOT KEHADIRAN)'
                      : isTp80Absen20
                      ? 'NILAI PER TP 1-4 (80% ASLI TP + 20% ABSEN)'
                      : isV6
                      ? 'NILAI PER TP 1-4 (NILAI ASLI + PENYESUAIAN BATAS MAKS)'
                      : 'NILAI PER TP 1-4 (NILAI ASLI UPLOAD, TANPA KEHADIRAN)'}
                  </th>
                  <th
                    rowSpan={3}
                    className="bg-slate-50 px-2.5 py-2 text-right font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    RATA2 TP
                  </th>
                  {isWeighted && (
                    <th
                      rowSpan={3}
                      className="px-2.5 py-2 text-right font-semibold border-r border-slate-200 whitespace-nowrap bg-slate-100"
                      title={`Rata-rata TP hasil ${formulaConfig.bobotKehadiranKomponen}% Skor Kehadiran + ${formulaConfig.bobotNilaiAsliKomponen}% Nilai Asli`}
                    >
                      TP × HADIR
                    </th>
                  )}
                  <th
                    rowSpan={3}
                    className="bg-slate-50 px-2.5 py-2 text-right font-semibold border-r border-slate-200 whitespace-nowrap"
                  >
                    NILAI SAS
                  </th>
                  {isV6 && (
                    <th
                      rowSpan={3}
                      className="px-2.5 py-2 text-right font-semibold border-r border-slate-200 whitespace-nowrap bg-violet-50 text-violet-900"
                      title="Nilai Kehadiran (bobot 20% pada Versi 6)"
                    >
                      NILAI HADIR
                    </th>
                  )}
                  <th
                    rowSpan={3}
                    className="px-2.5 py-2 text-right font-semibold border-r border-slate-200 bg-teal-50 text-teal-900 whitespace-nowrap"
                  >
                    {isWeighted
                      ? 'NILAI RAPOT'
                      : isAutoRank
                      ? 'NILAI RAPOT (OTOMATIS)'
                      : isRawWeighted
                      ? 'NILAI RAPOT (V4)'
                      : isTp80Absen20
                      ? 'NILAI RAPOT (V5)'
                      : isV6
                      ? 'NILAI RAPOT (V6)'
                      : 'NILAI RAPOT (ASLI)'}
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
                      pAuto: r.tp1PraktekAuto,
                      fAuto: r.tp1FormatifAuto,
                      pRawW: r.tp1PraktekRawWeighted,
                      fRawW: r.tp1FormatifRawWeighted,
                      pV5: r.tp1PraktekV5,
                      fV5: r.tp1FormatifV5,
                      pV6: r.tp1PraktekV6,
                      fV6: r.tp1FormatifV6,
                      pureAvg: r.tp1Pure,
                      adjAvg: r.tp1,
                      autoAvg: r.tp1Auto,
                      rawWAvg: r.tp1RawWeighted,
                      v5Avg: r.tp1V5,
                      v6Avg: r.tp1V6,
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
                      pAuto: r.tp2PraktekAuto,
                      fAuto: r.tp2FormatifAuto,
                      pRawW: r.tp2PraktekRawWeighted,
                      fRawW: r.tp2FormatifRawWeighted,
                      pV5: r.tp2PraktekV5,
                      fV5: r.tp2FormatifV5,
                      pV6: r.tp2PraktekV6,
                      fV6: r.tp2FormatifV6,
                      pureAvg: r.tp2Pure,
                      adjAvg: r.tp2,
                      autoAvg: r.tp2Auto,
                      rawWAvg: r.tp2RawWeighted,
                      v5Avg: r.tp2V5,
                      v6Avg: r.tp2V6,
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
                      pAuto: r.tp3PraktekAuto,
                      fAuto: r.tp3FormatifAuto,
                      pRawW: r.tp3PraktekRawWeighted,
                      fRawW: r.tp3FormatifRawWeighted,
                      pV5: r.tp3PraktekV5,
                      fV5: r.tp3FormatifV5,
                      pV6: r.tp3PraktekV6,
                      fV6: r.tp3FormatifV6,
                      pureAvg: r.tp3Pure,
                      adjAvg: r.tp3,
                      autoAvg: r.tp3Auto,
                      rawWAvg: r.tp3RawWeighted,
                      v5Avg: r.tp3V5,
                      v6Avg: r.tp3V6,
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
                      pAuto: r.tp4PraktekAuto,
                      fAuto: r.tp4FormatifAuto,
                      pRawW: r.tp4PraktekRawWeighted,
                      fRawW: r.tp4FormatifRawWeighted,
                      pV5: r.tp4PraktekV5,
                      fV5: r.tp4FormatifV5,
                      pV6: r.tp4PraktekV6,
                      fV6: r.tp4FormatifV6,
                      pureAvg: r.tp4Pure,
                      adjAvg: r.tp4,
                      autoAvg: r.tp4Auto,
                      rawWAvg: r.tp4RawWeighted,
                      v5Avg: r.tp4V5,
                      v6Avg: r.tp4V6,
                      altBg: 'bg-slate-50/60',
                    },
                  ];

                  const activeKet = isWeighted
                    ? r.ketercapaianTp
                    : isAutoRank
                    ? r.ketercapaianTpAuto
                    : isRawWeighted
                    ? r.ketercapaianTpRawWeighted
                    : isTp80Absen20
                    ? r.ketercapaianTpV5
                    : isV6
                    ? r.ketercapaianTpV6
                    : r.ketercapaianTpAsli;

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
                        title={`H:${r.totalKehadiran}/${r.effectiveHariEfektif} S:${r.sakit} I:${r.izin} A:${r.alpa} · Bobot Hadir: ${r.persentaseBobotKehadiran}% · Skor Hadir: ${r.nilaiKehadiran}${r.hasClassOverride ? ` (Khusus ${r.kelas})` : ''}`}
                      >
                        <span className="font-semibold text-slate-900">
                          {r.totalKehadiran}/{r.effectiveHariEfektif}
                        </span>{' '}
                        <span
                          className={`text-[10px] ${
                            isRaw
                              ? 'text-slate-400'
                              : isRawWeighted
                              ? 'text-amber-700 font-semibold'
                              : isTp80Absen20
                              ? 'text-sky-700 font-semibold'
                              : isV6
                              ? 'text-violet-700 font-semibold'
                              : r.persentaseKehadiran >= 100
                              ? 'text-emerald-700 font-semibold'
                              : r.tierLabel === 'Ada Alpa'
                              ? 'text-rose-700 font-medium'
                              : 'text-amber-700 font-medium'
                          }`}
                        >
                          {isWeighted || isTp80Absen20 || isV6
                            ? `(Skor ${isV6 ? r.nilaiKehadiranV6 : r.nilaiKehadiran})`
                            : isRawWeighted
                            ? `(Bobot ${r.persentaseBobotKehadiran}%)`
                            : `(${r.persentaseKehadiran}%)`}
                        </span>
                      </td>

                      {/* TP 1..4 */}
                      {tpPairs.map((tp) => {
                        const classFormula = resolveEffectiveFormulaForClass(
                          formulaConfig,
                          r.kelas
                        ).config;
                        const nilaiKehadiranRaw = calcAttendanceScoreRaw(
                          Math.min(classFormula.hariEfektif, Math.max(0, r.totalKehadiran)),
                          r.sakit,
                          r.izin,
                          r.alpa,
                          classFormula
                        );
                        const liveAvg = isEditing
                          ? isWeighted
                            ? calcTpAvgWithAttendance(
                                editScores[tp.pKey],
                                editScores[tp.fKey],
                                nilaiKehadiranRaw,
                                classFormula
                              ).rataTp
                            : isRawWeighted
                            ? Math.round(
                                (Math.round(editScores[tp.pKey] * r.bobotKehadiranRasio) +
                                  Math.round(editScores[tp.fKey] * r.bobotKehadiranRasio)) /
                                  2
                              )
                            : isTp80Absen20
                            ? Math.round(
                                (calcTpComponentV5(
                                  editScores[tp.pKey],
                                  nilaiKehadiranRaw,
                                  classFormula
                                ) +
                                  calcTpComponentV5(
                                    editScores[tp.fKey],
                                    nilaiKehadiranRaw,
                                    classFormula
                                  )) /
                                  2
                              )
                            : Math.round((editScores[tp.pKey] + editScores[tp.fKey]) / 2)
                          : isWeighted
                          ? tp.adjAvg
                          : isAutoRank
                          ? tp.autoAvg
                          : isRawWeighted
                          ? tp.rawWAvg
                          : isTp80Absen20
                          ? tp.v5Avg
                          : isV6
                          ? tp.v6Avg
                          : tp.pureAvg;

                        const displayP = isRaw
                          ? tp.pRaw
                          : isAutoRank
                          ? tp.pAuto
                          : isRawWeighted
                          ? tp.pRawW
                          : isTp80Absen20
                          ? tp.pV5
                          : isV6
                          ? tp.pV6
                          : tp.pHadir;
                        const displayF = isRaw
                          ? tp.fRaw
                          : isAutoRank
                          ? tp.fAuto
                          : isRawWeighted
                          ? tp.fRawW
                          : isTp80Absen20
                          ? tp.fV5
                          : isV6
                          ? tp.fV6
                          : tp.fHadir;

                        return (
                          <Fragment key={`${r.id}-tp-${tp.num}`}>
                            <td
                              className={`px-2 py-2 text-right font-mono-num text-slate-700 border-r border-slate-100 ${tp.altBg}`}
                              title={`Upload asli: ${tp.pRaw} · V1: ${tp.pHadir} · V3: ${tp.pAuto} · V4 (${r.persentaseBobotKehadiran}%): ${tp.pRawW} · V5 (80/20): ${tp.pV5} · V6: ${tp.pV6}${
                                (() => {
                                  if (isV6) {
                                    return r.capDropV6 > 0
                                      ? ` · Penyesuaian batas maks V6: -${r.capDropV6} poin komponen tertinggi`
                                      : '';
                                  }
                                  if (formulaConfig.modePembatasanRapotMaks !== 'even_all_tp') return '';
                                  const activeDrop = isWeighted
                                    ? r.formatifCapDropV1
                                    : isAutoRank
                                    ? r.formatifCapDropV3
                                    : isRawWeighted
                                    ? r.formatifCapDropV4
                                    : isTp80Absen20
                                    ? r.formatifCapDropV5
                                    : 0;
                                  return activeDrop > 0
                                    ? ` · Penyesuaian batas maks 1 kelas: -${activeDrop} total poin Praktek & Formatif`
                                    : '';
                                })()
                              }`}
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
                              ) : isRaw || isRawWeighted || isV6 ? (
                                displayP <= 0 ? (
                                  <span className="text-slate-400">0</span>
                                ) : (
                                  displayP
                                )
                              ) : (
                                <span
                                  className={
                                    tp.pRaw <= 0
                                      ? isAutoRank
                                        ? 'text-indigo-700 font-medium'
                                        : isTp80Absen20
                                        ? 'text-sky-700 font-medium'
                                        : 'text-teal-800 font-medium'
                                      : undefined
                                  }
                                >
                                  {displayP}
                                </span>
                              )}
                            </td>
                            <td
                              className={`px-2 py-2 text-right font-mono-num text-slate-700 border-r border-slate-100 ${tp.altBg}`}
                              title={`Upload asli: ${tp.fRaw} · V1: ${tp.fHadir} · V3: ${tp.fAuto} · V4 (${r.persentaseBobotKehadiran}%): ${tp.fRawW} · V5 (80/20): ${tp.fV5} · V6: ${tp.fV6}${
                                (() => {
                                  const activeDrop = isWeighted
                                    ? r.formatifCapDropV1
                                    : isAutoRank
                                    ? r.formatifCapDropV3
                                    : isRawWeighted
                                    ? r.formatifCapDropV4
                                    : isTp80Absen20
                                    ? r.formatifCapDropV5
                                    : isV6
                                    ? r.capDropV6
                                    : 0;
                                  if (activeDrop <= 0) return '';
                                  if (isV6) {
                                    return ` · Penyesuaian batas maks V6: -${activeDrop} poin komponen tertinggi`;
                                  }
                                  return formulaConfig.modePembatasanRapotMaks === 'cap_rapot_only'
                                    ? ` · Penyesuaian batas maks: -${activeDrop} total poin Formatif`
                                    : formulaConfig.modePembatasanRapotMaks === 'even_all_tp'
                                    ? ` · Penyesuaian batas maks 1 kelas: -${activeDrop} total poin Praktek & Formatif`
                                    : ` · Penyesuaian batas maks 1 kelas: -${activeDrop} total poin Formatif`;
                                })()
                              }`}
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
                              ) : isRaw || isRawWeighted || isV6 ? (
                                displayF <= 0 ? (
                                  <span className="text-slate-400">0</span>
                                ) : (
                                  displayF
                                )
                              ) : (
                                <span
                                  className={
                                    tp.fRaw <= 0
                                      ? isAutoRank
                                        ? 'text-indigo-700 font-medium'
                                        : isTp80Absen20
                                        ? 'text-sky-700 font-medium'
                                        : 'text-teal-800 font-medium'
                                      : undefined
                                  }
                                >
                                  {displayF}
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

                      {/* RATA2 TP */}
                      <td className="px-2.5 py-2 text-right font-mono-num font-semibold text-slate-800 border-r border-slate-100">
                        {isWeighted
                          ? r.rataRataTpRaw
                          : isAutoRank
                          ? r.rataRataTpAuto
                          : isRawWeighted
                          ? r.rataRataTpRawWeighted
                          : isTp80Absen20
                          ? r.rataRataTpV5
                          : isV6
                          ? r.rataRataTpV6
                          : r.rataRataTpPure}
                      </td>

                      {/* TP × HADIR (Hanya pada Versi 1 Pembobotan Kehadiran) */}
                      {isWeighted && (
                        <td
                          className="px-2.5 py-2 text-right font-mono-num font-medium text-slate-700 bg-slate-50/70 border-r border-slate-100"
                          title={`Rata-rata TP setelah ${formulaConfig.bobotKehadiranKomponen}% Skor Kehadiran (${r.nilaiKehadiran}) + ${formulaConfig.bobotNilaiAsliKomponen}% Nilai Asli`}
                        >
                          {r.rataRataTp}
                        </td>
                      )}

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
                          <span className="text-slate-800">
                            {isWeighted
                              ? r.nilaiSas
                              : isAutoRank
                              ? r.nilaiSasAuto
                              : isRawWeighted
                              ? r.nilaiSasRawWeighted
                              : isTp80Absen20
                              ? r.nilaiSasV5
                              : isV6
                              ? r.nilaiSasV6
                              : r.nilaiSasAsli}
                          </span>
                        )}
                      </td>

                      {/* NILAI HADIR (Hanya pada Versi 6) */}
                      {isV6 && (
                        <td
                          className="px-2.5 py-2 text-right font-mono-num font-medium text-violet-900 bg-violet-50/40 border-r border-slate-100"
                          title={
                            r.capDropV6 > 0 && r.nilaiKehadiranV6 < r.kehadiranPreCapV6
                              ? `Skor awal: ${r.kehadiranPreCapV6} · Disesuaikan batas maks menjadi ${r.nilaiKehadiranV6}`
                              : `Nilai Kehadiran: ${r.nilaiKehadiranV6} (kontribusi 20% = ${r.kontribusiKehadiranV6})`
                          }
                        >
                          {r.nilaiKehadiranV6}
                        </td>
                      )}

                      {/* NILAI RAPOT */}
                      <td className="px-2.5 py-2 text-right font-mono-num bg-teal-50/40 border-r border-slate-200 whitespace-nowrap">
                        <span className="text-xs font-bold text-slate-900">
                          {isWeighted
                            ? r.nilaiRapot
                            : isAutoRank
                            ? r.nilaiRapotAuto
                            : isRawWeighted
                            ? r.nilaiRapotRawWeighted
                            : isTp80Absen20
                            ? r.nilaiRapotV5
                            : isV6
                            ? r.nilaiRapotV6
                            : r.nilaiRapotAsli}
                        </span>
                        {!isRaw && (
                          <>
                            {' '}
                            <span
                              className={`text-[10px] font-medium ${
                                (isAutoRank
                                  ? r.selisihAuto
                                  : isRawWeighted
                                  ? r.selisihRawWeighted
                                  : isTp80Absen20
                                  ? r.selisihV5
                                  : isV6
                                  ? r.selisihV6
                                  : r.selisihKonversi) >= 0
                                  ? 'text-emerald-700'
                                  : 'text-rose-700'
                              }`}
                              title={`Dibanding nilai rapot asli (${r.nilaiRapotAsli})`}
                            >
                              (
                              {(isAutoRank
                                ? r.selisihAuto
                                : isRawWeighted
                                ? r.selisihRawWeighted
                                : isTp80Absen20
                                ? r.selisihV5
                                : isV6
                                ? r.selisihV6
                                : r.selisihKonversi) >= 0
                                ? `+${
                                    isAutoRank
                                      ? r.selisihAuto
                                      : isRawWeighted
                                      ? r.selisihRawWeighted
                                      : isTp80Absen20
                                      ? r.selisihV5
                                      : isV6
                                      ? r.selisihV6
                                      : r.selisihKonversi
                                  }`
                                : isAutoRank
                                ? r.selisihAuto
                                : isRawWeighted
                                ? r.selisihRawWeighted
                                : isTp80Absen20
                                ? r.selisihV5
                                : isV6
                                ? r.selisihV6
                                : r.selisihKonversi}
                              )
                            </span>
                          </>
                        )}
                      </td>

                      {/* TINGKAT KETERCAPAIAN TP (TP 1, TP 2, TP 3, TP 4 -> 1 R & 1 T saja) */}
                      {activeKet.statuses.map((st, tpIdx) => (
                        <td
                          key={`ket-${tpIdx}`}
                          className={`px-2 py-2 text-center font-mono-num font-bold border-r border-slate-100 ${
                            st === 'T'
                              ? 'bg-emerald-50/70 text-emerald-700'
                              : st === 'R'
                              ? 'bg-rose-50/70 text-rose-700'
                              : 'text-slate-300 font-normal'
                          }`}
                          title={`TP ${tpIdx + 1}: (Rata2 TP + SAS) / 2 = ${activeKet.scores[tpIdx]}${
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
