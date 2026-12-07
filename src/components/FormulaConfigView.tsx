import { useState } from 'react';
import { Check, RotateCcw, Save } from 'lucide-react';
import type { FormulaConfig } from '../types/grading';
import {
  computeStudentReport,
  DEFAULT_FORMULA_CONFIG,
  normalizeFormulaConfig,
} from '../utils/formulaEngine';

interface FormulaConfigViewProps {
  config: FormulaConfig;
  onSave: (nextConfig: FormulaConfig) => Promise<void>;
}

export function FormulaConfigView({ config, onSave }: FormulaConfigViewProps) {
  const [draft, setDraft] = useState<FormulaConfig>(config);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const normalizedDraft = normalizeFormulaConfig(draft, config);
  const totalRapotWeight = normalizedDraft.bobotTP + normalizedDraft.bobotSAS;
  const totalCompWeight =
    normalizedDraft.bobotKehadiranKomponen + normalizedDraft.bobotNilaiAsliKomponen;

  // Simulasi bukti dengan nilai akademik SAMA (85) tetapi kehadiran berbeda
  const sampleFull = computeStudentReport(
    {
      id: 'sim-1',
      nis: '001',
      nisn: '001',
      nama: 'Siswa Hadir Penuh (100% Hadir)',
      kelas: 'Simulasi',
      jenisKelamin: 'P',
      totalKehadiran: normalizedDraft.hariEfektif,
      sakit: 0,
      izin: 0,
      alpa: 0,
      attendanceSource: 'Simulasi',
      lastAttendanceSync: '',
      tp1Praktek: 85,
      tp1Formatif: 85,
      tp2Praktek: 85,
      tp2Formatif: 85,
      tp3Praktek: 85,
      tp3Formatif: 85,
      tp4Praktek: 85,
      tp4Formatif: 85,
      nilaiSas: 85,
      uploadedAt: null,
    },
    normalizedDraft,
    0
  );

  const sampleIzinSakit = computeStudentReport(
    {
      id: 'sim-2',
      nis: '002',
      nisn: '002',
      nama: 'Siswa Sakit & Izin (0 Alpa)',
      kelas: 'Simulasi',
      jenisKelamin: 'L',
      totalKehadiran: Math.max(0, normalizedDraft.hariEfektif - 5),
      sakit: 3,
      izin: 2,
      alpa: 0,
      attendanceSource: 'Simulasi',
      lastAttendanceSync: '',
      tp1Praktek: 85,
      tp1Formatif: 85,
      tp2Praktek: 85,
      tp2Formatif: 85,
      tp3Praktek: 85,
      tp3Formatif: 85,
      tp4Praktek: 85,
      tp4Formatif: 85,
      nilaiSas: 85,
      uploadedAt: null,
    },
    normalizedDraft,
    1
  );

  const sampleAlpa = computeStudentReport(
    {
      id: 'sim-3',
      nis: '003',
      nisn: '003',
      nama: 'Siswa Ada Alpa (S:2 I:4 A:12)',
      kelas: 'Simulasi',
      jenisKelamin: 'L',
      totalKehadiran: Math.max(0, normalizedDraft.hariEfektif - 18),
      sakit: 2,
      izin: 4,
      alpa: 12,
      attendanceSource: 'Simulasi',
      lastAttendanceSync: '',
      tp1Praktek: 85,
      tp1Formatif: 85,
      tp2Praktek: 85,
      tp2Formatif: 85,
      tp3Praktek: 85,
      tp3Formatif: 85,
      tp4Praktek: 85,
      tp4Formatif: 85,
      nilaiSas: 85,
      uploadedAt: null,
    },
    normalizedDraft,
    2
  );

  function syncBoundsOnBlur() {
    setDraft((prev) => normalizeFormulaConfig(prev, config));
  }

  async function handleSave() {
    const cleanConfig = normalizeFormulaConfig(draft, config);
    setDraft(cleanConfig);
    setSaving(true);
    try {
      await onSave(cleanConfig);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  function handleResetDefault() {
    setDraft(DEFAULT_FORMULA_CONFIG);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Formula Pembobotan Kehadiran &amp; Nilai Rapot
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Nilai Praktek &amp; Formatif memadukan skor kehadiran ({normalizedDraft.bobotKehadiranKomponen}%) dan nilai upload asli ({normalizedDraft.bobotNilaiAsliKomponen}%), nilai kosong/0 otomatis {normalizedDraft.nilaiMinimalKosongNol}, hasil dibulatkan bulat.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Standar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {savedNotice ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            {saving ? 'Menyimpan...' : savedNotice ? 'Formula Tersimpan' : 'Simpan & Terapkan Formula'}
          </button>
        </div>
      </div>

      {/* Rumus Matematis Eksplisit */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
        <p className="text-xs font-medium text-slate-500">
          Persamaan Konversi Nilai Rapot Aktif
        </p>
        <div className="font-mono-num text-xs sm:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-md p-4 overflow-x-auto space-y-1.5">
          <p>
            1) Nilai Kehadiran = (((H × {normalizedDraft.bobotHadir}) + (S × {normalizedDraft.bobotSakit}) + (I × {normalizedDraft.bobotIzin}) + (A × {normalizedDraft.bobotAlpa})) ÷ {normalizedDraft.hariEfektif} Pertemuan) × {normalizedDraft.maxNilaiKehadiran}
          </p>
          <p>
            2) Penyesuaian Praktek &amp; Formatif: Kosong → {normalizedDraft.nilaiMinimalKosongNol}–{normalizedDraft.nilaiMaksimalKosong} · &lt;{normalizedDraft.batasNilaiBawah} → dinaikkan maks {normalizedDraft.maxNilaiDiBawahBatas} · 79–91 → ({normalizedDraft.bobotKehadiranKomponen}% Hadir + {normalizedDraft.bobotNilaiAsliKomponen}% Asli) · ≥{normalizedDraft.maxNilaiPraktekFormatif} → maks {normalizedDraft.maxNilaiPraktekFormatif}
          </p>
          <p>
            3) Nilai Rapot = (Rata2 Keseluruhan TP × {normalizedDraft.bobotTP}%) + (Nilai SAS × {normalizedDraft.bobotSAS}%) → Dibatasi Min {normalizedDraft.minNilaiRapot} – Maks {normalizedDraft.maxNilaiRapot} (Bulat)
          </p>
          <p>
            4) Ketercapaian TP (R / T) = (Rata2 TP_i + Nilai SAS) ÷ 2
          </p>
        </div>
        {(totalRapotWeight !== 100 || totalCompWeight !== 100) && (
          <p className="text-xs text-amber-700 font-medium">
            Catatan: Total proporsi bobot otomatis dinormalisasi ke 100% jika tidak berjumlah tepat 100%.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Panel Parameter Bobot */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Parameter Formula Kehadiran &amp; Pembobotan
            </h2>
            <span
              className={`text-xs font-mono-num font-semibold ${
                totalRapotWeight === 100 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              Bobot Rapot: {totalRapotWeight}%
            </span>
          </div>

          {/* Baris 1: Bobot TP, SAS, Total Pertemuan */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Bobot Rata2 Keseluruhan TP (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={draft.bobotTP}
                onChange={(e) => setDraft({ ...draft, bobotTP: Math.round(Number(e.target.value) || 0) })}
                onBlur={syncBoundsOnBlur}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Bobot Nilai SAS (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={draft.bobotSAS}
                onChange={(e) => setDraft({ ...draft, bobotSAS: Math.round(Number(e.target.value) || 0) })}
                onBlur={syncBoundsOnBlur}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Total Pertemuan (Hari Efektif)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={draft.hariEfektif}
                onChange={(e) =>
                  setDraft({ ...draft, hariEfektif: Math.max(1, Math.round(Number(e.target.value) || 1)) })
                }
                onBlur={syncBoundsOnBlur}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Baris 2: Komponen Praktek & Formatif (Max Kehadiran 90, 30% Hadir + 70% Asli) */}
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Komponen Nilai Praktek &amp; Formatif
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Mengatur nilai maksimal kehadiran serta porsi penggabungan nilai kehadiran dengan nilai upload asli.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nilai Maksimal Kehadiran
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={draft.maxNilaiKehadiran}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      maxNilaiKehadiran: Math.round(Number(e.target.value) || 0),
                    })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Porsi Nilai Kehadiran (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={draft.bobotKehadiranKomponen}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      bobotKehadiranKomponen: Math.round(Number(e.target.value) || 0),
                    })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Porsi Nilai Asli (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={draft.bobotNilaiAsliKomponen}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      bobotNilaiAsliKomponen: Math.round(Number(e.target.value) || 0),
                    })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>

          {/* Baris 3: Bobot H, S, I, A */}
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Pengali Status Kehadiran (H, S, I, A)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Menentukan bobot setiap status kehadiran dalam perhitungan skor kehadiran siswa.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Hadir (H)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={2}
                  value={draft.bobotHadir}
                  onChange={(e) =>
                    setDraft({ ...draft, bobotHadir: Number(e.target.value) || 0 })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Sakit (S)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={2}
                  value={draft.bobotSakit}
                  onChange={(e) =>
                    setDraft({ ...draft, bobotSakit: Number(e.target.value) || 0 })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Izin (I)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={2}
                  value={draft.bobotIzin}
                  onChange={(e) =>
                    setDraft({ ...draft, bobotIzin: Number(e.target.value) || 0 })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Alpa (A)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={2}
                  value={draft.bobotAlpa}
                  onChange={(e) =>
                    setDraft({ ...draft, bobotAlpa: Number(e.target.value) || 0 })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>

          {/* Baris 4: Rentang Penyesuaian Praktek & Formatif + Batas Minimal & Maksimal Rapot */}
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Penyesuaian Rentang Praktek &amp; Formatif + Batas Rapot
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Nilai kosong disesuaikan ke rentang min–maks sesuai kehadiran, nilai terisi di bawah batas dinaikkan, dan nilai tinggi diturunkan ke batas maksimal sesuai kehadiran.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Kosong Min
                </label>
                <input
                  type="number"
                  min={1}
                  max={75}
                  value={draft.nilaiMinimalKosongNol}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      nilaiMinimalKosongNol: Math.round(Number(e.target.value) || 0),
                    })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Kosong Maks
                </label>
                <input
                  type="number"
                  min={40}
                  max={90}
                  value={draft.nilaiMaksimalKosong}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      nilaiMaksimalKosong: Math.round(Number(e.target.value) || 0),
                    })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nilai &lt; {draft.batasNilaiBawah} → Maks
                </label>
                <input
                  type="number"
                  min={40}
                  max={95}
                  value={draft.maxNilaiDiBawahBatas}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      maxNilaiDiBawahBatas: Math.round(Number(e.target.value) || 0),
                    })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Batas Maks ≥ {draft.maxNilaiPraktekFormatif}
                </label>
                <input
                  type="number"
                  min={79}
                  max={100}
                  value={draft.maxNilaiPraktekFormatif}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      maxNilaiPraktekFormatif: Math.round(Number(e.target.value) || 0),
                    })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nilai Rapot Minimal
                </label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={draft.minNilaiRapot}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      minNilaiRapot: Math.max(0, Math.round(Number(e.target.value) || 0)),
                    })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nilai Rapot Maksimal
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={draft.maxNilaiRapot}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      maxNilaiRapot: Math.max(1, Math.round(Number(e.target.value) || 1)),
                    })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>

          {/* Identitas Sekolah & Laporan */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Identitas Kop Laporan Excel &amp; PDF
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Sekolah
                </label>
                <input
                  type="text"
                  value={draft.schoolMeta.namaSekolah}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      schoolMeta: { ...draft.schoolMeta, namaSekolah: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mata Pelajaran
                </label>
                <input
                  type="text"
                  value={draft.schoolMeta.mataPelajaran}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      schoolMeta: { ...draft.schoolMeta, mataPelajaran: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Semester
                </label>
                <select
                  value={draft.schoolMeta.semester}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      schoolMeta: { ...draft.schoolMeta, semester: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tahun Ajaran
                </label>
                <input
                  type="text"
                  value={draft.schoolMeta.tahunAjaran}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      schoolMeta: { ...draft.schoolMeta, tahunAjaran: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Guru Pengampu
                </label>
                <input
                  type="text"
                  value={draft.schoolMeta.guruPengampu}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      schoolMeta: { ...draft.schoolMeta, guruPengampu: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={draft.schoolMeta.kepalaSekolah}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      schoolMeta: { ...draft.schoolMeta, kepalaSekolah: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Panel Simulasi Real-Time */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Simulasi Perhitungan dengan Nilai Upload Sama (85)
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Menunjukkan bagaimana rumus kehadiran ({normalizedDraft.bobotKehadiranKomponen}% Skor Kehadiran + {normalizedDraft.bobotNilaiAsliKomponen}% Nilai Asli) menjaga nilai tetap wajar dan proporsional.
            </p>
          </div>

          <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
            {[sampleFull, sampleIzinSakit, sampleAlpa].map((sim, idx) => (
              <div key={sim.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{sim.nama}</p>
                    <p className="text-xs font-mono-num text-slate-500">
                      H:{sim.totalKehadiran} · S:{sim.sakit} · I:{sim.izin} · A:{sim.alpa} (Skor Hadir: {sim.nilaiKehadiran}/{normalizedDraft.maxNilaiKehadiran})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Nilai Rapot</p>
                    <p
                      className={`text-xl font-bold font-mono-num ${
                        idx === 0
                          ? 'text-emerald-700'
                          : idx === 1
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {sim.nilaiRapot}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2 text-xs font-mono-num bg-slate-50 p-2.5 rounded border border-slate-200">
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Nilai Upload</span>
                    <span className="font-medium text-slate-800">{sim.nilaiAkademikMurni}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Skor Hadir</span>
                    <span className="font-medium text-slate-800">{sim.nilaiKehadiran}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Rata2 TP</span>
                    <span className="font-medium text-slate-800">{sim.rataRataTp}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Nilai SAS</span>
                    <span className="font-medium text-slate-800">{sim.nilaiSas}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-teal-50/70 border border-teal-200 rounded-lg p-4 space-y-1">
            <p className="text-xs font-medium text-teal-900 font-mono-num">
              Hasil Simulasi: Hadir Penuh ({sampleFull.nilaiRapot}) ≥ Izin/Sakit ({sampleIzinSakit.nilaiRapot}) ≥ Ada Alpa ({sampleAlpa.nilaiRapot})
            </p>
            <p className="text-[11px] text-teal-800">
              Batas Rapot aktif: Min {normalizedDraft.minNilaiRapot} – Maks {normalizedDraft.maxNilaiRapot}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
