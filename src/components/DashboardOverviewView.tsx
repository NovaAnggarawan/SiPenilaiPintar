import { useMemo, useState } from 'react';
import {
  ArrowRight,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Table2,
  Upload,
} from 'lucide-react';
import type {
  AttendanceDbStatus,
  ComputedStudentReport,
  FormulaConfig,
  GradingVersion,
} from '../types/grading';
import { exportToExcel, exportToPdf } from '../utils/reportExporters';

interface DashboardOverviewViewProps {
  reports: ComputedStudentReport[];
  formulaConfig: FormulaConfig;
  attendanceStatus: AttendanceDbStatus;
  gradingVersion: GradingVersion;
  onChangeGradingVersion: (version: GradingVersion) => void;
  kelasFilter: string;
  onChangeKelasFilter: (kelas: string) => void;
  onSelectStudent: (student: ComputedStudentReport) => void;
  onQuickSyncAttendance: () => Promise<void>;
  onNavigateTab: (tab: 'ledger' | 'upload' | 'formula' | 'attendance') => void;
}

export function DashboardOverviewView({
  reports,
  formulaConfig,
  attendanceStatus,
  gradingVersion,
  onChangeGradingVersion,
  kelasFilter,
  onChangeKelasFilter,
  onSelectStudent,
  onQuickSyncAttendance,
  onNavigateTab,
}: DashboardOverviewViewProps) {
  const isWeighted = gradingVersion === 'weighted';
  const isRaw = gradingVersion === 'raw';
  const isAutoRank = gradingVersion === 'attendance_rank';
  const isRawWeighted = gradingVersion === 'raw_weighted';
  const isTp80Absen20 = gradingVersion === 'tp80_absen20';
  const isV6 = gradingVersion === 'v6_tp50_sas30_absen20';
  const [syncing, setSyncing] = useState(false);

  const getActiveRapot = (r: ComputedStudentReport) =>
    isWeighted
      ? r.nilaiRapot
      : isAutoRank
      ? r.nilaiRapotAuto
      : isRawWeighted
      ? r.nilaiRapotRawWeighted
      : isTp80Absen20
      ? r.nilaiRapotV5
      : isV6
      ? r.nilaiRapotV6
      : r.nilaiRapotAsli;

  const getActiveDiff = (r: ComputedStudentReport) =>
    isWeighted
      ? r.selisihKonversi
      : isAutoRank
      ? r.selisihAuto
      : isRawWeighted
      ? r.selisihRawWeighted
      : isTp80Absen20
      ? r.selisihV5
      : isV6
      ? r.selisihV6
      : 0;

  const availableClasses = useMemo(() => {
    const set = new Set(reports.map((r) => r.kelas));
    return Array.from(set).sort();
  }, [reports]);

  const filteredReports = useMemo(() => {
    if (kelasFilter === 'ALL') return reports;
    return reports.filter((r) => r.kelas === kelasFilter);
  }, [reports, kelasFilter]);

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
    const sumRapot = filteredReports.reduce(
      (acc, r) =>
        acc +
        (isWeighted
          ? r.nilaiRapot
          : isAutoRank
          ? r.nilaiRapotAuto
          : isRawWeighted
          ? r.nilaiRapotRawWeighted
          : isTp80Absen20
          ? r.nilaiRapotV5
          : isV6
          ? r.nilaiRapotV6
          : r.nilaiRapotAsli),
      0
    );
    const sumAkademik = filteredReports.reduce((acc, r) => acc + r.nilaiRapotAsli, 0);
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
  }, [filteredReports, isWeighted, isAutoRank, isRawWeighted, isTp80Absen20, isV6]);

  const classBreakdown = useMemo(() => {
    const map = new Map<string, ComputedStudentReport[]>();
    for (const r of reports) {
      const list = map.get(r.kelas) ?? [];
      list.push(r);
      map.set(r.kelas, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([kelas, list]) => {
        const count = list.length;
        const avgHadir = Math.round(
          list.reduce((sum, item) => sum + item.persentaseKehadiran, 0) / count
        );
        const avgAsli = Math.round(
          list.reduce((sum, item) => sum + item.nilaiRapotAsli, 0) / count
        );
        const avgWeighted = Math.round(
          list.reduce((sum, item) => sum + item.nilaiRapot, 0) / count
        );
        const avgAuto = Math.round(
          list.reduce((sum, item) => sum + item.nilaiRapotAuto, 0) / count
        );
        const avgRawWeighted = Math.round(
          list.reduce((sum, item) => sum + item.nilaiRapotRawWeighted, 0) / count
        );
        const avgV5 = Math.round(
          list.reduce((sum, item) => sum + item.nilaiRapotV5, 0) / count
        );
        const avgV6 = Math.round(
          list.reduce((sum, item) => sum + item.nilaiRapotV6, 0) / count
        );
        const alpaStudents = list.filter((item) => item.alpa > 0).length;
        return {
          kelas,
          count,
          avgHadir,
          avgAsli,
          avgWeighted,
          avgAuto,
          avgRawWeighted,
          avgV5,
          avgV6,
          alpaStudents,
        };
      });
  }, [reports]);

  const chartSamples = useMemo(() => {
    if (filteredReports.length <= 9) return filteredReports;
    const sortedByRapot = [...filteredReports].sort((a, b) =>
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
    return [...sortedByRapot.slice(0, 6), ...sortedByRapot.slice(-3)];
  }, [filteredReports, isWeighted, isAutoRank, isRawWeighted, isTp80Absen20, isV6]);

  async function handleSync() {
    setSyncing(true);
    try {
      await onQuickSyncAttendance();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Header Dashboard */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {formulaConfig.schoolMeta.namaSekolah} · {formulaConfig.schoolMeta.mataPelajaran} · Semester {formulaConfig.schoolMeta.semester} {formulaConfig.schoolMeta.tahunAjaran}
          </p>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Dashboard Ringkasan Nilai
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
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Ekspor PDF (.pdf)
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('ledger')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Table2 className="w-3.5 h-3.5" />
            Buka Leger &amp; Rapot
          </button>
        </div>
      </div>

      {/* Pemilih 4 Versi & Filter Kelas */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[240px] flex-1">
          <p className="text-xs font-semibold text-slate-900">
            Versi Perhitungan Aktif
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {isWeighted &&
              'Versi 1 aktif: Praktek & Formatif disesuaikan dengan skor kehadiran sebelum digabungkan ke Nilai Rapot.'}
            {isRaw &&
              'Versi 2 aktif: Menggunakan nilai asli hasil upload apa adanya tanpa pembobotan kehadiran.'}
            {isAutoRank &&
              'Versi 3 aktif: Nilai TP otomatis disesuaikan dengan kehadiran (100% selalu tertinggi di atas ≤99%) tanpa mengubah nilai SAS asli.'}
            {isRawWeighted &&
              'Versi 4 aktif: Nilai semuanya asli (tanpa isi otomatis kosong/0), setiap TP (Praktek & Formatif) dikalikan bobot kehadirannya, nilai SAS & rumus rapot tetap sama.'}
            {isTp80Absen20 &&
              'Versi 5 aktif: Nilai asli TP (Praktek & Formatif) × 80% + Nilai Absen × 20%; Nilai Rapot = Rata2 TP keseluruhan × 60% + Nilai SAS × 40%.'}
            {isV6 &&
              'Versi 6 aktif: Semua nilai asli + Nilai Kehadiran; Nilai Rapot = (Rata2 TP × 50%) + (Nilai SAS × 30%) + (Nilai Kehadiran × 20%).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            value={kelasFilter}
            onChange={(e) => onChangeKelasFilter(e.target.value)}
            aria-label="Filter Kelas Dashboard"
            className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Semua Kelas</option>
            {availableClasses.map((k) => (
              <option key={k} value={k}>
                Kelas {k}
              </option>
            ))}
          </select>

          <div className="inline-flex flex-wrap items-center rounded-lg border border-slate-300 bg-slate-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => onChangeGradingVersion('weighted')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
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
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                isRaw
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white hover:text-slate-900'
              }`}
            >
              Versi 2: Nilai Asli Upload
            </button>
            <button
              type="button"
              onClick={() => onChangeGradingVersion('attendance_rank')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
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
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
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
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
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
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                isV6
                  ? 'bg-violet-700 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white hover:text-slate-900'
              }`}
            >
              Versi 6: TP 50% + SAS 30% + Hadir 20%
            </button>
          </div>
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
          <p className="text-xs font-medium text-slate-500">
            {isWeighted
              ? 'Rata-rata Nilai Rapot (Pembobotan)'
              : isAutoRank
              ? 'Rata-rata Nilai Rapot (Otomatis Kehadiran)'
              : isRawWeighted
              ? 'Rata-rata Nilai Rapot (Asli × Bobot Hadir)'
              : isTp80Absen20
              ? 'Rata-rata Nilai Rapot (80% TP + 20% Absen)'
              : isV6
              ? 'Rata-rata Nilai Rapot (50% TP + 30% SAS + 20% Hadir)'
              : 'Rata-rata Nilai Rapot (Asli Upload)'}
          </p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-bold font-mono-num text-slate-900">
              {stats.avgRapot}
            </span>
            {!isRaw && (
              <span className="text-xs font-mono-num text-slate-500">
                vs {stats.avgAkademik} asli
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1.5 font-mono-num">
            {!isRaw ? (
              <>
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
              </>
            ) : (
              'Murni dari file upload (tanpa bobot kehadiran)'
            )}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Hierarki Kedisiplinan</p>
          <div className="mt-2 flex items-baseline gap-2.5 flex-wrap">
            <span className="text-xl font-bold font-mono-num text-emerald-700">
              {stats.fullCount}
            </span>
            <span className="text-xs text-slate-600">Penuh (100%)</span>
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
            {isWeighted &&
              `Skor Hadir Maks ${formulaConfig.maxNilaiKehadiran} · Porsi ${formulaConfig.bobotKehadiranKomponen}% Hadir + ${formulaConfig.bobotNilaiAsliKomponen}% Asli`}
            {isRaw && 'Kehadiran tidak memengaruhi nilai pada Versi 2'}
            {isAutoRank &&
              'Siswa 100% dijamin lebih tinggi dari seluruh siswa ≤99%'}
            {isRawWeighted &&
              'Setiap Praktek & Formatif asli dikalikan bobot kehadiran (H/S/I/A)'}
            {isTp80Absen20 &&
              `Prk/Frm = (Asli × 80%) + (Nilai Absen Maks ${formulaConfig.maxNilaiKehadiran} × 20%)`}
            {isV6 &&
              `Nilai TP & SAS asli + Nilai Kehadiran (Maks ${formulaConfig.maxNilaiKehadiran}); jika > Maks Rapot, komponen tertinggi dikurangi`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Formula Aktif</p>
          <p className="mt-2 text-sm font-semibold font-mono-num text-slate-900">
            {isTp80Absen20
              ? '60% Rata2 TP · 40% SAS'
              : isV6
              ? '50% TP · 30% SAS · 20% Hadir'
              : `${formulaConfig.bobotTP}% Rata2 TP · ${formulaConfig.bobotSAS}% SAS`}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono-num">
            {isWeighted ? (
              <>
                Rapot {formulaConfig.minNilaiRapot}–{formulaConfig.maxNilaiRapot} · 0→{formulaConfig.nilaiMinimalKosongNol}–{formulaConfig.nilaiMaksimalKosong} · &lt;{formulaConfig.batasNilaiRendah}→{formulaConfig.minNilaiNaikRendah}–{formulaConfig.maxNilaiDiBawahBatas} · ≥{formulaConfig.maxNilaiPraktekFormatif}→{formulaConfig.maxNilaiPraktekFormatif}{' '}
              </>
            ) : isAutoRank ? (
              <>
                Rapot {formulaConfig.minNilaiRapot}–{formulaConfig.maxNilaiRapot} · Prioritas 100% &gt; ≤99% (SAS asli tetap){' '}
              </>
            ) : isRawWeighted ? (
              <>
                Rapot {formulaConfig.minNilaiRapot}–{formulaConfig.maxNilaiRapot} · Prk &amp; Frm Asli × Bobot Hadir · SAS asli tetap{' '}
              </>
            ) : isTp80Absen20 ? (
              <>
                Rapot {formulaConfig.minNilaiRapot}–{formulaConfig.maxNilaiRapot} · 0→{formulaConfig.nilaiMinimalKosongNol}–{formulaConfig.nilaiMaksimalKosong} · &lt;{formulaConfig.batasNilaiBawah}→{formulaConfig.minNilaiNaikRendah}–{formulaConfig.maxNilaiDiBawahBatas} · 80% Asli + 20% Absen · 60% TP + 40% SAS{' '}
              </>
            ) : isV6 ? (
              <>
                Rapot {formulaConfig.minNilaiRapot}–{formulaConfig.maxNilaiRapot} · 50% Rata2 TP Asli + 30% SAS Asli + 20% Kehadiran · Batas maks kurangi komponen tertinggi{' '}
              </>
            ) : (
              <>
                Rapot {formulaConfig.minNilaiRapot}–{formulaConfig.maxNilaiRapot} · Nilai TP &amp; SAS murni sesuai upload{' '}
              </>
            )}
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

      {reports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">
            Belum ada data nilai siswa di ruang kerja saat ini.
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Unggah file nilai Excel/CSV atau masukkan nilai siswa secara manual agar ringkasan dashboard dan leger rapot otomatis terbentuk.
          </p>
          <div className="pt-1 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('upload')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Nilai Siswa
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Ringkasan Per Kelas */}
          {classBreakdown.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Rekapitulasi Per Kelas
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih kelas untuk langsung melihat rincian tabel Leger &amp; Rapot.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onChangeKelasFilter('ALL');
                    onNavigateTab('ledger');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
                >
                  Lihat Semua di Leger
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-5 py-2.5 text-left font-semibold">Kelas</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Jumlah Siswa</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Rata Kehadiran</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Siswa Ada Alpa</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Rata Rapot Asli (V2)</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Rata Pembobotan (V1)</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Rata Otomatis 100% (V3)</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Rata Asli × Hadir (V4)</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Rata 80/20 (V5)</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Rata 50/30/20 (V6)</th>
                      <th className="px-5 py-2.5 text-right font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {classBreakdown.map((cls) => {
                      const diffV1 = cls.avgWeighted - cls.avgAsli;
                      const diffV3 = cls.avgAuto - cls.avgAsli;
                      const diffV4 = cls.avgRawWeighted - cls.avgAsli;
                      const diffV5 = cls.avgV5 - cls.avgAsli;
                      const diffV6 = cls.avgV6 - cls.avgAsli;
                      return (
                        <tr key={cls.kelas} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3 font-semibold text-slate-900">
                            Kelas {cls.kelas}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-slate-700">
                            {cls.count} siswa
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-slate-700">
                            {cls.avgHadir}%
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-slate-700">
                            {cls.alpaStudents}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num font-semibold text-slate-800">
                            {cls.avgAsli}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num font-bold text-slate-900">
                            {cls.avgWeighted}{' '}
                            <span
                              className={`text-[11px] font-medium ${
                                diffV1 >= 0 ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              ({diffV1 >= 0 ? `+${diffV1}` : diffV1})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num font-bold text-indigo-900">
                            {cls.avgAuto}{' '}
                            <span
                              className={`text-[11px] font-medium ${
                                diffV3 >= 0 ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              ({diffV3 >= 0 ? `+${diffV3}` : diffV3})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num font-bold text-amber-900">
                            {cls.avgRawWeighted}{' '}
                            <span
                              className={`text-[11px] font-medium ${
                                diffV4 >= 0 ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              ({diffV4 >= 0 ? `+${diffV4}` : diffV4})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num font-bold text-sky-900">
                            {cls.avgV5}{' '}
                            <span
                              className={`text-[11px] font-medium ${
                                diffV5 >= 0 ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              ({diffV5 >= 0 ? `+${diffV5}` : diffV5})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num font-bold text-violet-900">
                            {cls.avgV6}{' '}
                            <span
                              className={`text-[11px] font-medium ${
                                diffV6 >= 0 ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              ({diffV6 >= 0 ? `+${diffV6}` : diffV6})
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                onChangeKelasFilter(cls.kelas);
                                onNavigateTab('ledger');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded hover:bg-teal-100 transition-colors whitespace-nowrap"
                            >
                              Buka Leger
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Visual Perbandingan Dampak Konversi */}
          {chartSamples.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {isWeighted
                      ? 'Visualisasi Transparansi Konversi: Nilai Asli vs Nilai Rapot (Versi 1 Pembobotan)'
                      : isAutoRank
                      ? 'Visualisasi Nilai Otomatis Kehadiran: Nilai Asli vs Versi 3 (100% Tertinggi)'
                      : isRawWeighted
                      ? 'Visualisasi Nilai Asli × Bobot Kehadiran: Nilai Asli vs Versi 4'
                      : isTp80Absen20
                      ? 'Visualisasi Nilai Versi 5: (80% Asli TP + 20% Absen) & Rapot (60% TP + 40% SAS)'
                      : isV6
                      ? 'Visualisasi Nilai Versi 6: (50% Rata2 TP + 30% SAS + 20% Nilai Kehadiran)'
                      : 'Ringkasan Nilai Rapot Versi 2 Asli Upload (Tanpa Pembobotan Kehadiran)'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isWeighted
                      ? 'Klik nama siswa untuk melihat rincian perhitungannya.'
                      : isAutoRank
                      ? 'Siswa kehadiran 100% dipastikan lebih tinggi daripada siswa kehadiran ≤99% (nilai SAS asli tidak diubah).'
                      : isRawWeighted
                      ? 'Setiap TP (Praktek & Formatif) asli dikalikan bobot kehadirannya; nilai SAS & rumus rapot tetap sama.'
                      : isTp80Absen20
                      ? 'Nilai TP = (Nilai Asli × 80%) + (Nilai Absen × 20%), lalu Nilai Rapot = (Rata2 TP × 60%) + (SAS × 40%).'
                      : isV6
                      ? 'Nilai Rapot = (Rata2 TP Asli × 50%) + (SAS Asli × 30%) + (Nilai Kehadiran × 20%); jika melebihi batas maksimal, komponen tertinggi dikurangi.'
                      : 'Menampilkan nilai rapot murni dari Praktek, Formatif, dan SAS yang diupload.'}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-slate-300 inline-block rounded-xs" />
                    Nilai Rapot Asli
                  </span>
                  {!isRaw && (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`w-2.5 h-2.5 inline-block rounded-xs ${
                          isAutoRank
                            ? 'bg-indigo-700'
                            : isRawWeighted
                            ? 'bg-amber-600'
                            : isTp80Absen20
                            ? 'bg-sky-700'
                            : isV6
                            ? 'bg-violet-700'
                            : 'bg-teal-700'
                        }`}
                      />
                      {isAutoRank
                        ? 'Nilai Rapot Versi 3 (Otomatis 100%)'
                        : isRawWeighted
                        ? 'Nilai Rapot Versi 4 (Asli × Bobot Hadir)'
                        : isTp80Absen20
                        ? 'Nilai Rapot Versi 5 (80% TP + 20% Absen)'
                        : isV6
                        ? 'Nilai Rapot Versi 6 (50% TP + 30% SAS + 20% Hadir)'
                        : 'Nilai Rapot (Pembobotan Hadir)'}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3 pt-1">
                {chartSamples.map((s) => {
                  const activeScore = getActiveRapot(s);
                  const activeDiff = getActiveDiff(s);
                  return (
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
                          Hadir {s.persentaseKehadiran}% · A:{s.alpa}
                          {!isRaw && (
                            <>
                              {' · '}
                              <span
                                className={
                                  activeDiff >= 0
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-rose-700 font-semibold'
                                }
                              >
                                {activeDiff >= 0 ? `+${activeDiff}` : activeDiff}
                              </span>
                            </>
                          )}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-xs overflow-hidden">
                            <div
                              className={`h-full ${!isRaw ? 'bg-slate-300' : 'bg-slate-800'}`}
                              style={{ width: `${Math.min(100, s.nilaiRapotAsli)}%` }}
                            />
                          </div>
                          <span className="w-8 text-right text-[11px] font-mono-num text-slate-600 font-semibold">
                            {s.nilaiRapotAsli}
                          </span>
                        </div>
                        {!isRaw && (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 rounded-xs overflow-hidden">
                              <div
                                className={`h-full ${
                                  isAutoRank
                                    ? s.persentaseKehadiran >= 100
                                      ? 'bg-indigo-700'
                                      : 'bg-amber-600'
                                    : isRawWeighted
                                    ? 'bg-amber-600'
                                    : isTp80Absen20
                                    ? 'bg-sky-700'
                                    : isV6
                                    ? 'bg-violet-700'
                                    : activeDiff >= 0
                                    ? 'bg-teal-700'
                                    : 'bg-rose-600'
                                }`}
                                style={{ width: `${Math.min(100, activeScore)}%` }}
                              />
                            </div>
                            <span className="w-8 text-right text-[11px] font-mono-num font-bold text-slate-900">
                              {activeScore}
                            </span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
