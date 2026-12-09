import { useState } from 'react';
import { Check, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import type {
  ClassAttendanceFormulaOverride,
  FormulaConfig,
  MaxRapotCapMode,
} from '../types/grading';
import {
  computeAllStudentReports,
  DEFAULT_FORMULA_CONFIG,
  normalizeFormulaConfig,
  resolveEffectiveFormulaForClass,
} from '../utils/formulaEngine';

interface FormulaConfigViewProps {
  config: FormulaConfig;
  availableClasses?: string[];
  onSave: (nextConfig: FormulaConfig) => Promise<void>;
}

export function FormulaConfigView({
  config,
  availableClasses = [],
  onSave,
}: FormulaConfigViewProps) {
  const [draft, setDraft] = useState<FormulaConfig>(config);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [simClass, setSimClass] = useState<string>('__GLOBAL__');

  const normalizedDraft = normalizeFormulaConfig(draft, config);
  const totalRapotWeight = normalizedDraft.bobotTP + normalizedDraft.bobotSAS;
  const totalCompWeight =
    normalizedDraft.bobotKehadiranKomponen + normalizedDraft.bobotNilaiAsliKomponen;

  const classOverrideKeys = Object.keys(normalizedDraft.classOverrides ?? {}).sort();
  const unconfiguredClasses = availableClasses.filter(
    (cls) => !classOverrideKeys.some((k) => k.toLowerCase() === cls.toLowerCase())
  );
  const { config: simConfig } =
    simClass === '__GLOBAL__'
      ? { config: normalizedDraft }
      : resolveEffectiveFormulaForClass(normalizedDraft, simClass);

  // Simulasi bukti dengan nilai akademik SAMA (85) tetapi kehadiran berbeda
  const [sampleFull, sampleIzinSakit, sampleAlpa] = computeAllStudentReports(
    [
      {
        id: 'sim-1',
        nis: '001',
        nisn: '001',
        nama: 'Siswa Hadir Penuh (100% Hadir)',
        kelas: simClass === '__GLOBAL__' ? 'Simulasi' : simClass,
        jenisKelamin: 'P',
        totalKehadiran: simConfig.hariEfektif,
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
      {
        id: 'sim-2',
        nis: '002',
        nisn: '002',
        nama: 'Siswa Sakit & Izin (0 Alpa)',
        kelas: simClass === '__GLOBAL__' ? 'Simulasi' : simClass,
        jenisKelamin: 'L',
        totalKehadiran: Math.max(0, simConfig.hariEfektif - 5),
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
      {
        id: 'sim-3',
        nis: '003',
        nisn: '003',
        nama: 'Siswa Ada Alpa (S:2 I:4 A:12)',
        kelas: simClass === '__GLOBAL__' ? 'Simulasi' : simClass,
        jenisKelamin: 'L',
        totalKehadiran: Math.max(0, simConfig.hariEfektif - 18),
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
    ],
    normalizedDraft
  );

  function syncBoundsOnBlur() {
    setDraft((prev) => normalizeFormulaConfig(prev, config));
  }

  function handleAddClassOverride(targetName?: string) {
    const cls = (targetName ?? newClassName).trim();
    if (!cls) return;
    setDraft((prev) => {
      const currentOverrides = prev.classOverrides ?? {};
      const existingKey = Object.keys(currentOverrides).find(
        (k) => k.toLowerCase() === cls.toLowerCase()
      );
      if (existingKey) return prev;
      return {
        ...prev,
        classOverrides: {
          ...currentOverrides,
          [cls]: {
            hariEfektif: prev.hariEfektif,
            maxNilaiKehadiran: prev.maxNilaiKehadiran,
            bobotKehadiranKomponen: prev.bobotKehadiranKomponen,
            bobotNilaiAsliKomponen: prev.bobotNilaiAsliKomponen,
            bobotHadir: prev.bobotHadir,
            bobotSakit: prev.bobotSakit,
            bobotIzin: prev.bobotIzin,
            bobotAlpa: prev.bobotAlpa,
          },
        },
      };
    });
    if (!targetName) {
      setNewClassName('');
    }
    setSimClass(cls);
  }

  function handleUpdateClassOverride(
    clsKey: string,
    patch: Partial<ClassAttendanceFormulaOverride>
  ) {
    setDraft((prev) => {
      const currentOverrides = prev.classOverrides ?? {};
      return {
        ...prev,
        classOverrides: {
          ...currentOverrides,
          [clsKey]: {
            ...(currentOverrides[clsKey] ?? {}),
            ...patch,
          },
        },
      };
    });
  }

  function handleRemoveClassOverride(clsKey: string) {
    setDraft((prev) => {
      const nextOverrides = { ...(prev.classOverrides ?? {}) };
      delete nextOverrides[clsKey];
      return {
        ...prev,
        classOverrides: nextOverrides,
      };
    });
    if (simClass === clsKey) {
      setSimClass('__GLOBAL__');
    }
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
    setSimClass('__GLOBAL__');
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
            2) Penyesuaian Praktek &amp; Formatif: 0/Kosong → {normalizedDraft.nilaiMinimalKosongNol}–{normalizedDraft.nilaiMaksimalKosong} · &lt;{normalizedDraft.batasNilaiRendah} → naik {normalizedDraft.minNilaiNaikRendah}–{normalizedDraft.maxNilaiDiBawahBatas} · {normalizedDraft.batasNilaiRendah}–{normalizedDraft.batasNilaiBawah - 1} → maks {normalizedDraft.maxNilaiDiBawahBatas} · {normalizedDraft.batasNilaiBawah}–{normalizedDraft.maxNilaiPraktekFormatif - 1} → ({normalizedDraft.bobotKehadiranKomponen}% Hadir + {normalizedDraft.bobotNilaiAsliKomponen}% Asli) · ≥{normalizedDraft.maxNilaiPraktekFormatif} → maks {normalizedDraft.maxNilaiPraktekFormatif}
          </p>
          <p>
            3) Nilai Rapot = (Rata2 Keseluruhan TP × {normalizedDraft.bobotTP}%) + (Nilai SAS × {normalizedDraft.bobotSAS}%) → Dibatasi Min {normalizedDraft.minNilaiRapot} – Maks {normalizedDraft.maxNilaiRapot} (
            {normalizedDraft.modePembatasanRapotMaks === 'cap_rapot_only'
              ? `jika > ${normalizedDraft.maxNilaiRapot}, hanya siswa yang melebihi yang diturunkan Formatifnya agar rumus & nilai rapot tepat ${normalizedDraft.maxNilaiRapot} tanpa menurunkan siswa lain`
              : normalizedDraft.modePembatasanRapotMaks === 'even_all_tp'
              ? `jika > ${normalizedDraft.maxNilaiRapot}, semua TP (Praktek & Formatif) diturunkan merata untuk seluruh siswa 1 kelas agar adil (tanpa memotong ganda nilai yang sudah turun karena absensi)`
              : `jika > ${normalizedDraft.maxNilaiRapot}, Formatif diturunkan ${
                  normalizedDraft.modePembatasanRapotMaks === 'even_formatif'
                    ? 'merata di semua TP'
                    : 'dari nilai Formatif tertinggi'
                } untuk seluruh siswa 1 kelas agar adil`}
            )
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
                Nilai 0/kosong disesuaikan ke rentang {draft.nilaiMinimalKosongNol}–{draft.nilaiMaksimalKosong}, nilai di bawah {draft.batasNilaiRendah} dinaikkan menjadi {draft.minNilaiNaikRendah} ke atas sesuai kehadiran, dan nilai tinggi dibatasi maksimal sesuai kehadiran.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nilai 0 Min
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
                  Nilai 0 Maks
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
                  Batas Bawah (&lt;)
                </label>
                <input
                  type="number"
                  min={40}
                  max={78}
                  value={draft.batasNilaiRendah}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      batasNilaiRendah: Math.round(Number(e.target.value) || 0),
                    })
                  }
                  onBlur={syncBoundsOnBlur}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nilai &lt; {draft.batasNilaiRendah} → Min
                </label>
                <input
                  type="number"
                  min={40}
                  max={90}
                  value={draft.minNilaiNaikRendah}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      minNilaiNaikRendah: Math.round(Number(e.target.value) || 0),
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Jika Rapot &gt; Maksimal
                </label>
                <select
                  value={draft.modePembatasanRapotMaks ?? 'highest_formatif'}
                  onChange={(e) => {
                    const val = e.target.value;
                    const nextMode: MaxRapotCapMode =
                      val === 'even_formatif'
                        ? 'even_formatif'
                        : val === 'even_all_tp'
                        ? 'even_all_tp'
                        : val === 'cap_rapot_only'
                        ? 'cap_rapot_only'
                        : 'highest_formatif';
                    setDraft({
                      ...draft,
                      modePembatasanRapotMaks: nextMode,
                    });
                  }}
                  className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="highest_formatif">Kurangi Formatif Tertinggi</option>
                  <option value="even_formatif">Kurangi Formatif Merata Semua TP</option>
                  <option value="even_all_tp">Kurangi Semua TP (Praktek &amp; Formatif) Merata</option>
                  <option value="cap_rapot_only">Maksimalkan Nilai Rapot Tertinggi Saja</option>
                </select>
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
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Simulasi Perhitungan dengan Nilai Upload Sama (85)
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Menunjukkan bagaimana rumus kehadiran ({simConfig.bobotKehadiranKomponen}% Skor Kehadiran + {simConfig.bobotNilaiAsliKomponen}% Nilai Asli · {simConfig.hariEfektif} pertemuan) menjaga nilai tetap wajar.
              </p>
            </div>
            {classOverrideKeys.length > 0 && (
              <select
                value={simClass}
                onChange={(e) => setSimClass(e.target.value)}
                aria-label="Pilih Kelas Simulasi"
                className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
              >
                <option value="__GLOBAL__">Standar Global</option>
                {classOverrideKeys.map((clsKey) => (
                  <option key={clsKey} value={clsKey}>
                    Khusus Kelas {clsKey}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
            {[sampleFull, sampleIzinSakit, sampleAlpa].map((sim, idx) => (
              <div key={sim.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{sim.nama}</p>
                    <p className="text-xs font-mono-num text-slate-500">
                      H:{sim.totalKehadiran}/{sim.effectiveHariEfektif} · S:{sim.sakit} · I:{sim.izin} · A:{sim.alpa} (Skor Hadir: {sim.nilaiKehadiran}/{simConfig.maxNilaiKehadiran})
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
              Batas Rapot aktif: Min {simConfig.minNilaiRapot} – Maks {simConfig.maxNilaiRapot}
            </p>
          </div>
        </div>
      </div>

      {/* Pengaturan Khusus Per Kelas (Jika Setiap Kelas Beda Pertemuan / Pembobotan Absensi) */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Pengaturan Pembobotan &amp; Pertemuan Khusus Per Kelas
            </h2>
            <p className="text-xs text-slate-600 max-w-2xl">
              Secara default seluruh kelas mengikuti standar global di atas. Jika ada kelas dengan total pertemuan (hari efektif) atau persentase bobot kehadiran yang berbeda, tambahkan pengaturannya di sini lalu klik <span className="font-semibold text-slate-800">Simpan &amp; Terapkan Formula</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {unconfiguredClasses.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) handleAddClassOverride(e.target.value);
                }}
                aria-label="Pilih Kelas dari Data Siswa"
                className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
              >
                <option value="">+ Pilih dari Kelas Terdaftar...</option>
                {unconfiguredClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Kelas {cls}
                  </option>
                ))}
              </select>
            )}
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddClassOverride();
                  }
                }}
                placeholder="Nama kelas (mis. X-B)"
                className="w-40 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="button"
                onClick={() => handleAddClassOverride()}
                disabled={!newClassName.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Kelas
              </button>
            </div>
          </div>
        </div>

        {classOverrideKeys.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 text-xs text-slate-600">
            Belum ada pengaturan khusus per kelas. Semua kelas saat ini menggunakan Total Pertemuan <span className="font-mono-num font-semibold text-slate-900">{normalizedDraft.hariEfektif}</span> dan pembobotan <span className="font-mono-num font-semibold text-slate-900">{normalizedDraft.bobotKehadiranKomponen}% Hadir + {normalizedDraft.bobotNilaiAsliKomponen}% Asli</span>.
          </div>
        ) : (
          <div className="space-y-4">
            {classOverrideKeys.map((clsKey) => {
              const ov = draft.classOverrides?.[clsKey] ?? {};
              const effHadirComp =
                ov.bobotKehadiranKomponen ?? normalizedDraft.bobotKehadiranKomponen;
              const effAsliComp =
                ov.bobotNilaiAsliKomponen ?? normalizedDraft.bobotNilaiAsliKomponen;
              return (
                <div
                  key={clsKey}
                  className="border border-slate-200 rounded-lg p-4 space-y-4 bg-slate-50/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Kelas {clsKey}
                      </h3>
                      <p className="text-[11px] text-slate-500 font-mono-num">
                        Total Pertemuan: {ov.hariEfektif ?? normalizedDraft.hariEfektif} · Porsi: {effHadirComp}% Hadir + {effAsliComp}% Asli · Skor Maks: {ov.maxNilaiKehadiran ?? normalizedDraft.maxNilaiKehadiran}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveClassOverride(clsKey)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Gunakan Standar Global
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Pertemuan
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={ov.hariEfektif ?? normalizedDraft.hariEfektif}
                        onChange={(e) =>
                          handleUpdateClassOverride(clsKey, {
                            hariEfektif: Math.max(1, Math.round(Number(e.target.value) || 1)),
                          })
                        }
                        onBlur={syncBoundsOnBlur}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Maks Hadir
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={ov.maxNilaiKehadiran ?? normalizedDraft.maxNilaiKehadiran}
                        onChange={(e) =>
                          handleUpdateClassOverride(clsKey, {
                            maxNilaiKehadiran: Math.round(Number(e.target.value) || 0),
                          })
                        }
                        onBlur={syncBoundsOnBlur}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Porsi Hadir %
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={effHadirComp}
                        onChange={(e) =>
                          handleUpdateClassOverride(clsKey, {
                            bobotKehadiranKomponen: Math.round(Number(e.target.value) || 0),
                          })
                        }
                        onBlur={syncBoundsOnBlur}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Porsi Asli %
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={effAsliComp}
                        onChange={(e) =>
                          handleUpdateClassOverride(clsKey, {
                            bobotNilaiAsliKomponen: Math.round(Number(e.target.value) || 0),
                          })
                        }
                        onBlur={syncBoundsOnBlur}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Bobot H
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={2}
                        value={ov.bobotHadir ?? normalizedDraft.bobotHadir}
                        onChange={(e) =>
                          handleUpdateClassOverride(clsKey, {
                            bobotHadir: Number(e.target.value) || 0,
                          })
                        }
                        onBlur={syncBoundsOnBlur}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Bobot S
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={2}
                        value={ov.bobotSakit ?? normalizedDraft.bobotSakit}
                        onChange={(e) =>
                          handleUpdateClassOverride(clsKey, {
                            bobotSakit: Number(e.target.value) || 0,
                          })
                        }
                        onBlur={syncBoundsOnBlur}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Bobot I
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={2}
                        value={ov.bobotIzin ?? normalizedDraft.bobotIzin}
                        onChange={(e) =>
                          handleUpdateClassOverride(clsKey, {
                            bobotIzin: Number(e.target.value) || 0,
                          })
                        }
                        onBlur={syncBoundsOnBlur}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Bobot A
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={2}
                        value={ov.bobotAlpa ?? normalizedDraft.bobotAlpa}
                        onChange={(e) =>
                          handleUpdateClassOverride(clsKey, {
                            bobotAlpa: Number(e.target.value) || 0,
                          })
                        }
                        onBlur={syncBoundsOnBlur}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
