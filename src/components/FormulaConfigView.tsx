import { useState } from 'react';
import { Check, RotateCcw, Save } from 'lucide-react';
import type { FormulaConfig } from '../types/grading';
import { computeStudentReport, DEFAULT_FORMULA_CONFIG } from '../utils/formulaEngine';

interface FormulaConfigViewProps {
  config: FormulaConfig;
  onSave: (nextConfig: FormulaConfig) => Promise<void>;
}

export function FormulaConfigView({ config, onSave }: FormulaConfigViewProps) {
  const [draft, setDraft] = useState<FormulaConfig>(config);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const totalWeight = draft.bobotTP + draft.bobotSAS;

  // Simulasi bukti keadilan konversi: tiga siswa dengan nilai akademik SAMA PERSIS (Praktek/Formatif/SAS sama)
  const sampleFull = computeStudentReport(
    {
      id: 'sim-1',
      nis: '001',
      nisn: '001',
      nama: 'Siswa Hadir Penuh (100% Hadir)',
      kelas: 'Simulasi',
      jenisKelamin: 'P',
      totalKehadiran: draft.hariEfektif,
      sakit: 0,
      izin: 0,
      alpa: 0,
      attendanceSource: 'Simulasi',
      lastAttendanceSync: '',
      tp1Praktek: 78,
      tp1Formatif: 76,
      tp2Praktek: 80,
      tp2Formatif: 78,
      tp3Praktek: 74,
      tp3Formatif: 76,
      tp4Praktek: 82,
      tp4Formatif: 80,
      nilaiSas: 78,
      uploadedAt: null,
    },
    draft,
    0
  );

  const sampleIzinSakit = computeStudentReport(
    {
      id: 'sim-2',
      nis: '002',
      nisn: '002',
      nama: 'Siswa Pernah Izin/Sakit (0 Alpa)',
      kelas: 'Simulasi',
      jenisKelamin: 'L',
      totalKehadiran: Math.max(0, draft.hariEfektif - 4),
      sakit: 2,
      izin: 2,
      alpa: 0,
      attendanceSource: 'Simulasi',
      lastAttendanceSync: '',
      tp1Praktek: 92,
      tp1Formatif: 90,
      tp2Praktek: 94,
      tp2Formatif: 92,
      tp3Praktek: 88,
      tp3Formatif: 90,
      tp4Praktek: 92,
      tp4Formatif: 90,
      nilaiSas: 90,
      uploadedAt: null,
    },
    draft,
    1
  );

  const sampleAlpa = computeStudentReport(
    {
      id: 'sim-3',
      nis: '003',
      nisn: '003',
      nama: 'Siswa Ada Alpa (6 Alpa)',
      kelas: 'Simulasi',
      jenisKelamin: 'L',
      totalKehadiran: Math.max(0, draft.hariEfektif - 14),
      sakit: 4,
      izin: 4,
      alpa: 6,
      attendanceSource: 'Simulasi',
      lastAttendanceSync: '',
      tp1Praktek: 92,
      tp1Formatif: 90,
      tp2Praktek: 94,
      tp2Formatif: 92,
      tp3Praktek: 88,
      tp3Formatif: 90,
      tp4Praktek: 92,
      tp4Formatif: 90,
      nilaiSas: 90,
      uploadedAt: null,
    },
    draft,
    2
  );

  async function handleSave() {
    setSaving(true);
    try {
      await onSave(draft);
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
            Formula Pembobotan Transparan
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Praktek &amp; Formatif dikalikan rasio kehadiran, nilai kosong/0 otomatis menjadi {draft.nilaiMinimalKosongNol}, hasil akhir selalu bilangan bulat.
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
        <div className="font-mono-num text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-md p-4 overflow-x-auto space-y-1.5">
          <p>
            1) Praktek &amp; Formatif Terkonversi = Nilai (kosong/0 = {draft.nilaiMinimalKosongNol}) × (Total Hadir ÷ {draft.hariEfektif} Hari Efektif)
          </p>
          <p>
            2) Nilai Gabungan = ({draft.bobotTP}% × Rata2 TP Terkonversi) + ({draft.bobotSAS}% × Nilai SAS) → Pembulatan Bulat
          </p>
          <p>
            3) Hierarki Kehadiran: Hadir Penuh 100% ({draft.minNilaiHadirPenuh}–100) &gt; Izin/Sakit ({draft.minNilaiIzinSakit}–{draft.maxNilaiIzinSakit}) &gt; Ada Alpa ({draft.nilaiMinimalKosongNol}–{draft.maxNilaiDenganAlpa})
          </p>
        </div>
        {totalWeight !== 100 && (
          <p className="text-xs text-amber-700 font-medium">
            Catatan: Total bobot TP + SAS saat ini adalah {totalWeight}%. Sistem menormalisasi proporsi bobot otomatis ke 100%.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Panel Parameter Bobot */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Komponen Bobot &amp; Jaminan Hierarki Kehadiran
            </h2>
            <span
              className={`text-xs font-mono-num font-semibold ${
                totalWeight === 100 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              Total Bobot: {totalWeight}%
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Bobot Rata-rata TP (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={draft.bobotTP}
                onChange={(e) => setDraft({ ...draft, bobotTP: Math.round(Number(e.target.value) || 0) })}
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
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Hari Efektif Semester
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={draft.hariEfektif}
                onChange={(e) =>
                  setDraft({ ...draft, hariEfektif: Math.max(1, Math.round(Number(e.target.value) || 1)) })
                }
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-3 border-t border-slate-200">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Nilai Pengganti Kosong / 0
              </label>
              <input
                type="number"
                min={1}
                max={75}
                value={draft.nilaiMinimalKosongNol}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    nilaiMinimalKosongNol: Math.min(75, Math.max(1, Math.round(Number(e.target.value) || 40))),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Semua nilai Praktek, Formatif, atau SAS yang kosong/0 otomatis diisi nilai ini.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Penalti Alpa per Hari (Poin)
              </label>
              <input
                type="number"
                min={0}
                max={10}
                value={draft.penaltiAlpaPerHari}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    penaltiAlpaPerHari: Math.max(0, Math.round(Number(e.target.value) || 0)),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Pengurangan tambahan per hari Alpa pada siswa di Tier Ada Alpa.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Rentang Nilai Tiap Tier Kehadiran (Bilangan Bulat)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Menjamin siswa hadir penuh tidak pernah lebih rendah dari yang pernah absen atau memiliki Alpa.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Min Hadir Penuh (100%)
                </label>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={draft.minNilaiHadirPenuh}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      minNilaiHadirPenuh: Math.min(100, Math.max(50, Math.round(Number(e.target.value) || 86))),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Min Izin/Sakit
                </label>
                <input
                  type="number"
                  min={40}
                  max={99}
                  value={draft.minNilaiIzinSakit}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      minNilaiIzinSakit: Math.min(99, Math.max(40, Math.round(Number(e.target.value) || 75))),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Maks Izin/Sakit
                </label>
                <input
                  type="number"
                  min={40}
                  max={99}
                  value={draft.maxNilaiIzinSakit}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      maxNilaiIzinSakit: Math.min(99, Math.max(40, Math.round(Number(e.target.value) || 85))),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Maks Ada Alpa
                </label>
                <input
                  type="number"
                  min={40}
                  max={95}
                  value={draft.maxNilaiDenganAlpa}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      maxNilaiDenganAlpa: Math.min(95, Math.max(40, Math.round(Number(e.target.value) || 74))),
                    })
                  }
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

        {/* Panel Bukti Simulasi Real-Time: Hierarki 3 Tier */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Simulasi Pembuktian Hierarki Kehadiran
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Meskipun siswa yang pernah absen memiliki nilai mentah lebih tinggi, siswa yang hadir penuh (100%) tetap memperoleh Nilai Rapot lebih tinggi.
            </p>
          </div>

          <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
            {[sampleFull, sampleIzinSakit, sampleAlpa].map((sim, idx) => (
              <div key={sim.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{sim.nama}</p>
                    <p className="text-xs font-mono-num text-slate-500">
                      Hadir {sim.totalKehadiran}/{draft.hariEfektif} ({sim.persentaseKehadiran}%) · S:{sim.sakit} I:{sim.izin} A:{sim.alpa}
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
                    <span className="block text-[11px] font-sans text-slate-500">Nilai Awal</span>
                    <span className="font-medium text-slate-800">{sim.nilaiAkademikMurni}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Rata2 TP×Hadir</span>
                    <span className="font-medium text-slate-800">{sim.rataRataTp}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Nilai SAS</span>
                    <span className="font-medium text-slate-800">{sim.nilaiSas}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-500">Tier</span>
                    <span className="font-sans font-semibold text-slate-700">
                      {idx === 0 ? 'Penuh' : idx === 1 ? 'Izin/Sakit' : 'Alpa'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-teal-50/70 border border-teal-200 rounded-lg p-4">
            <p className="text-xs font-medium text-teal-900 font-mono-num">
              Urutan Terjamin: Hadir Penuh ({sampleFull.nilaiRapot}) &gt; Izin/Sakit ({sampleIzinSakit.nilaiRapot}) &gt; Ada Alpa ({sampleAlpa.nilaiRapot})
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
