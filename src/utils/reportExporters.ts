import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  ComputedStudentReport,
  FormulaConfig,
  GradingVersion,
} from '../types/grading';
import { resolveEffectiveFormulaForClass } from './formulaEngine';

function formatDateId(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function fmtInt(val: number | null | undefined): number {
  if (val === null || val === undefined || !Number.isFinite(val)) return 0;
  return Math.round(val);
}

export function exportToExcel(
  reports: ComputedStudentReport[],
  config: FormulaConfig,
  kelasFilter: string,
  version: GradingVersion = 'weighted'
) {
  const isWeighted = version === 'weighted';
  const isAutoRank = version === 'attendance_rank';
  const isRawWeighted = version === 'raw_weighted';
  const isTp80Absen20 = version === 'tp80_absen20';
  const isV6 = version === 'v6_tp50_sas30_absen20';
  const { schoolMeta } = config;
  const kelasLabel = kelasFilter === 'ALL' ? 'Semua Kelas' : kelasFilter;

  const headerRows: Array<Array<string | number>> = [
    [
      isWeighted
        ? 'LAPORAN PENYESUAIAN NILAI RAPOT SISWA BERBASIS KEHADIRAN (VERSI 1)'
        : isAutoRank
        ? 'LAPORAN NILAI RAPOT OTOMATIS BERBASIS KEHADIRAN — 100% TERTINGGI (VERSI 3)'
        : isRawWeighted
        ? 'LAPORAN NILAI RAPOT SISWA — NILAI ASLI TP DIKALIKAN BOBOT KEHADIRAN (VERSI 4)'
        : isTp80Absen20
        ? 'LAPORAN NILAI RAPOT SISWA — 80% ASLI TP + 20% NILAI ABSEN (VERSI 5)'
        : isV6
        ? 'LAPORAN NILAI RAPOT SISWA — TP 50% + SAS 30% + KEHADIRAN 20% (VERSI 6)'
        : 'LAPORAN NILAI RAPOT SISWA — NILAI ASLI UPLOAD TANPA PEMBOBOTAN KEHADIRAN (VERSI 2)',
    ],
    [
      `${schoolMeta.namaSekolah} | Mata Pelajaran: ${schoolMeta.mataPelajaran} | Kelas: ${kelasLabel} | Semester: ${schoolMeta.semester} (${schoolMeta.tahunAjaran})`,
    ],
    [
      isWeighted
        ? `Formula: Kehadiran = (((H*${config.bobotHadir})+(S*${config.bobotSakit})+(I*${config.bobotIzin})+(A*${config.bobotAlpa}))/${config.hariEfektif}*${config.maxNilaiKehadiran}) | Prk/Frm = ${config.bobotKehadiranKomponen}% Hadir + ${config.bobotNilaiAsliKomponen}% Asli | Rapot = ${config.bobotTP}% TP + ${config.bobotSAS}% SAS (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}) | Ketercapaian = (Rata2 TP+SAS)/2`
        : isAutoRank
        ? `Mode Otomatis Kehadiran (Versi 3): Siswa kehadiran 100% lebih tinggi dari siswa <=99%, nilai SAS tetap asli (${config.bobotTP}% TP + ${config.bobotSAS}% SAS, Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot})`
        : isRawWeighted
        ? `Mode Asli x Bobot Kehadiran (Versi 4): Semua nilai tetap asli (tanpa auto-isi 0), Prk & Frm tiap TP x Bobot Kehadiran ((H*${config.bobotHadir}+S*${config.bobotSakit}+I*${config.bobotIzin}+A*${config.bobotAlpa})/${config.hariEfektif}), SAS asli, Rapot = ${config.bobotTP}% TP + ${config.bobotSAS}% SAS (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot})`
        : isTp80Absen20
        ? `Mode Versi 5 (TP 80% + Absen 20%): 0/Kosong = ${config.nilaiMinimalKosongNol}-${config.nilaiMaksimalKosong} | Prk & Frm TP = (Nilai Asli x 80%) + (Nilai Absen x 20%) | Rapot = (Rata2 TP keseluruhan x 60%) + (Nilai SAS asli x 40%) (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}) | Ketercapaian = (Rata2 TP+SAS)/2`
        : isV6
        ? `Mode Versi 6 (TP 50% + SAS 30% + Hadir 20%): Semua nilai asli + Skor Kehadiran | Rapot = (Rata2 TP x 50%) + (SAS x 30%) + (Kehadiran x 20%) (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}) | Melebihi maks: kurangi komponen tertinggi`
        : `Mode Nilai Asli Upload (Tanpa Pembobotan Kehadiran): Rapot = ${config.bobotTP}% Rata2 TP Asli + ${config.bobotSAS}% SAS Asli (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}) | Ketercapaian = (Rata2 TP+SAS)/2`,
    ],
    [],
    [
      'No',
      'NIS',
      'NISN',
      'NAMA',
      'KELAS',
      'JENIS KELAMIN',
      'TOTAL KEHADIRAN',
      'TP 1',
      '',
      '',
      'TP 2',
      '',
      '',
      'TP 3',
      '',
      '',
      'TP 4',
      '',
      '',
      'RATA2 TP',
      isWeighted
        ? 'TP x HADIR'
        : isAutoRank
        ? 'RATA2 TP (AUTO)'
        : isRawWeighted
        ? 'TP ASLI x HADIR'
        : isTp80Absen20
        ? 'TP 80% + ABSEN 20%'
        : isV6
        ? 'NILAI KEHADIRAN (V6)'
        : 'RATA2 TP (ASLI)',
      'NILAI SAS',
      isWeighted
        ? 'NILAI RAPOT'
        : isAutoRank
        ? 'NILAI RAPOT (AUTO)'
        : isRawWeighted
        ? 'NILAI RAPOT (V4)'
        : isTp80Absen20
        ? 'NILAI RAPOT (V5)'
        : isV6
        ? 'NILAI RAPOT (V6)'
        : 'NILAI RAPOT (ASLI)',
      'TINGKAT KETERCAPAIAN TP (R & T)',
      '',
      '',
      '',
      'NILAI RAPOT ASLI',
      'SELISIH KONVERSI',
    ],
    [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      'Praktek',
      'Formatif',
      'Rata2',
      'Praktek',
      'Formatif',
      'Rata2',
      'Praktek',
      'Formatif',
      'Rata2',
      'Praktek',
      'Formatif',
      'Rata2',
      '',
      '',
      '',
      '',
      'TP 1',
      'TP 2',
      'TP 3',
      'TP 4',
      '',
      '',
    ],
  ];

  const dataRows = reports.map((r, idx) => {
    const ket = isWeighted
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
    const diff = isWeighted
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
    return [
      idx + 1,
      r.nis,
      r.nisn,
      r.nama,
      r.kelas,
      r.jenisKelamin,
      `${r.totalKehadiran}/${r.effectiveHariEfektif} (${r.persentaseKehadiran}%)`,
      fmtInt(
        isWeighted
          ? r.tp1PraktekHadir
          : isAutoRank
          ? r.tp1PraktekAuto
          : isRawWeighted
          ? r.tp1PraktekRawWeighted
          : isTp80Absen20
          ? r.tp1PraktekV5
          : isV6
          ? r.tp1PraktekV6
          : r.tp1Praktek
      ),
      fmtInt(
        isWeighted
          ? r.tp1FormatifHadir
          : isAutoRank
          ? r.tp1FormatifAuto
          : isRawWeighted
          ? r.tp1FormatifRawWeighted
          : isTp80Absen20
          ? r.tp1FormatifV5
          : isV6
          ? r.tp1FormatifV6
          : r.tp1Formatif
      ),
      fmtInt(
        isWeighted
          ? r.tp1
          : isAutoRank
          ? r.tp1Auto
          : isRawWeighted
          ? r.tp1RawWeighted
          : isTp80Absen20
          ? r.tp1V5
          : isV6
          ? r.tp1V6
          : r.tp1Pure
      ),
      fmtInt(
        isWeighted
          ? r.tp2PraktekHadir
          : isAutoRank
          ? r.tp2PraktekAuto
          : isRawWeighted
          ? r.tp2PraktekRawWeighted
          : isTp80Absen20
          ? r.tp2PraktekV5
          : isV6
          ? r.tp2PraktekV6
          : r.tp2Praktek
      ),
      fmtInt(
        isWeighted
          ? r.tp2FormatifHadir
          : isAutoRank
          ? r.tp2FormatifAuto
          : isRawWeighted
          ? r.tp2FormatifRawWeighted
          : isTp80Absen20
          ? r.tp2FormatifV5
          : isV6
          ? r.tp2FormatifV6
          : r.tp2Formatif
      ),
      fmtInt(
        isWeighted
          ? r.tp2
          : isAutoRank
          ? r.tp2Auto
          : isRawWeighted
          ? r.tp2RawWeighted
          : isTp80Absen20
          ? r.tp2V5
          : isV6
          ? r.tp2V6
          : r.tp2Pure
      ),
      fmtInt(
        isWeighted
          ? r.tp3PraktekHadir
          : isAutoRank
          ? r.tp3PraktekAuto
          : isRawWeighted
          ? r.tp3PraktekRawWeighted
          : isTp80Absen20
          ? r.tp3PraktekV5
          : isV6
          ? r.tp3PraktekV6
          : r.tp3Praktek
      ),
      fmtInt(
        isWeighted
          ? r.tp3FormatifHadir
          : isAutoRank
          ? r.tp3FormatifAuto
          : isRawWeighted
          ? r.tp3FormatifRawWeighted
          : isTp80Absen20
          ? r.tp3FormatifV5
          : isV6
          ? r.tp3FormatifV6
          : r.tp3Formatif
      ),
      fmtInt(
        isWeighted
          ? r.tp3
          : isAutoRank
          ? r.tp3Auto
          : isRawWeighted
          ? r.tp3RawWeighted
          : isTp80Absen20
          ? r.tp3V5
          : isV6
          ? r.tp3V6
          : r.tp3Pure
      ),
      fmtInt(
        isWeighted
          ? r.tp4PraktekHadir
          : isAutoRank
          ? r.tp4PraktekAuto
          : isRawWeighted
          ? r.tp4PraktekRawWeighted
          : isTp80Absen20
          ? r.tp4PraktekV5
          : isV6
          ? r.tp4PraktekV6
          : r.tp4Praktek
      ),
      fmtInt(
        isWeighted
          ? r.tp4FormatifHadir
          : isAutoRank
          ? r.tp4FormatifAuto
          : isRawWeighted
          ? r.tp4FormatifRawWeighted
          : isTp80Absen20
          ? r.tp4FormatifV5
          : isV6
          ? r.tp4FormatifV6
          : r.tp4Formatif
      ),
      fmtInt(
        isWeighted
          ? r.tp4
          : isAutoRank
          ? r.tp4Auto
          : isRawWeighted
          ? r.tp4RawWeighted
          : isTp80Absen20
          ? r.tp4V5
          : isV6
          ? r.tp4V6
          : r.tp4Pure
      ),
      fmtInt(
        isWeighted
          ? r.rataRataTpRaw
          : isAutoRank
          ? r.rataRataTpAuto
          : isV6
          ? r.rataRataTpV6
          : r.rataRataTpPure
      ),
      fmtInt(
        isWeighted
          ? r.rataRataTp
          : isAutoRank
          ? r.rataRataTpAuto
          : isRawWeighted
          ? r.rataRataTpRawWeighted
          : isTp80Absen20
          ? r.rataRataTpV5
          : isV6
          ? r.nilaiKehadiranV6
          : r.rataRataTpPure
      ),
      fmtInt(
        isWeighted
          ? r.nilaiSas
          : isAutoRank
          ? r.nilaiSasAuto
          : isRawWeighted
          ? r.nilaiSasRawWeighted
          : isTp80Absen20
          ? r.nilaiSasV5
          : isV6
          ? r.nilaiSasV6
          : r.nilaiSasAsli
      ),
      fmtInt(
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
          : r.nilaiRapotAsli
      ),
      ket.statuses[0],
      ket.statuses[1],
      ket.statuses[2],
      ket.statuses[3],
      fmtInt(r.nilaiRapotAsli),
      version === 'raw' ? 0 : diff > 0 ? `+${fmtInt(diff)}` : fmtInt(diff),
    ];
  });

  const wsMain = XLSX.utils.aoa_to_sheet([...headerRows, ...dataRows]);
  wsMain['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 28 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 28 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 28 } },
    { s: { r: 4, c: 0 }, e: { r: 5, c: 0 } },
    { s: { r: 4, c: 1 }, e: { r: 5, c: 1 } },
    { s: { r: 4, c: 2 }, e: { r: 5, c: 2 } },
    { s: { r: 4, c: 3 }, e: { r: 5, c: 3 } },
    { s: { r: 4, c: 4 }, e: { r: 5, c: 4 } },
    { s: { r: 4, c: 5 }, e: { r: 5, c: 5 } },
    { s: { r: 4, c: 6 }, e: { r: 5, c: 6 } },
    { s: { r: 4, c: 7 }, e: { r: 4, c: 9 } },
    { s: { r: 4, c: 10 }, e: { r: 4, c: 12 } },
    { s: { r: 4, c: 13 }, e: { r: 4, c: 15 } },
    { s: { r: 4, c: 16 }, e: { r: 4, c: 18 } },
    { s: { r: 4, c: 19 }, e: { r: 5, c: 19 } },
    { s: { r: 4, c: 20 }, e: { r: 5, c: 20 } },
    { s: { r: 4, c: 21 }, e: { r: 5, c: 21 } },
    { s: { r: 4, c: 22 }, e: { r: 5, c: 22 } },
    { s: { r: 4, c: 23 }, e: { r: 4, c: 26 } },
    { s: { r: 4, c: 27 }, e: { r: 5, c: 27 } },
    { s: { r: 4, c: 28 }, e: { r: 5, c: 28 } },
  ];
  wsMain['!cols'] = [
    { wch: 5 },
    { wch: 11 },
    { wch: 13 },
    { wch: 25 },
    { wch: 8 },
    { wch: 12 },
    { wch: 18 },
    { wch: 8 }, { wch: 8 }, { wch: 7 },
    { wch: 8 }, { wch: 8 }, { wch: 7 },
    { wch: 8 }, { wch: 8 }, { wch: 7 },
    { wch: 8 }, { wch: 8 }, { wch: 7 },
    { wch: 10 },
    { wch: 13 },
    { wch: 10 },
    { wch: 14 },
    { wch: 6 }, { wch: 6 }, { wch: 6 }, { wch: 6 },
    { wch: 18 },
    { wch: 16 },
  ];

  // Sheet 2: Transparansi Pembobotan & Skor Kehadiran
  const detailHeader = [
    'No',
    'NIS',
    'NAMA',
    'KELAS',
    'Hadir',
    'Sakit',
    'Izin',
    'Alpa',
    'Persentase Hadir',
    'Skor Kehadiran',
    'Rata2 TP Akhir',
    'Kontribusi TP',
    'Kontribusi SAS',
    ...(isV6 ? ['Kontribusi Hadir (20%)'] : []),
    'Nilai Upload Awal',
    'Nilai Rapot Akhir',
  ];
  const detailRows = reports.map((r, idx) => [
    idx + 1,
    r.nis,
    r.nama,
    r.kelas,
    r.totalKehadiran,
    r.sakit,
    r.izin,
    r.alpa,
    `${r.persentaseKehadiran}%`,
    fmtInt(isV6 ? r.nilaiKehadiranV6 : r.nilaiKehadiran),
    fmtInt(
      isAutoRank
        ? r.rataRataTpAuto
        : isWeighted
        ? r.rataRataTp
        : isRawWeighted
        ? r.rataRataTpRawWeighted
        : isTp80Absen20
        ? r.rataRataTpV5
        : isV6
        ? r.rataRataTpV6
        : r.rataRataTpPure
    ),
    fmtInt(
      isAutoRank
        ? r.kontribusiTpAuto
        : isWeighted
        ? r.kontribusiTP
        : isRawWeighted
        ? r.kontribusiTpRawWeighted
        : isTp80Absen20
        ? r.kontribusiTpV5
        : isV6
        ? r.kontribusiTpV6
        : r.kontribusiTpAsli
    ),
    fmtInt(
      isAutoRank
        ? r.kontribusiSasAuto
        : isWeighted
        ? r.kontribusiSAS
        : isRawWeighted
        ? r.kontribusiSasRawWeighted
        : isTp80Absen20
        ? r.kontribusiSasV5
        : isV6
        ? r.kontribusiSasV6
        : r.kontribusiSasAsli
    ),
    ...(isV6 ? [fmtInt(r.kontribusiKehadiranV6)] : []),
    fmtInt(r.nilaiRapotAsli),
    fmtInt(
      isAutoRank
        ? r.nilaiRapotAuto
        : isWeighted
        ? r.nilaiRapot
        : isRawWeighted
        ? r.nilaiRapotRawWeighted
        : isTp80Absen20
        ? r.nilaiRapotV5
        : isV6
        ? r.nilaiRapotV6
        : r.nilaiRapotAsli
    ),
  ]);

  const wsDetail = XLSX.utils.aoa_to_sheet([detailHeader, ...detailRows]);
  wsDetail['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 26 },
    { wch: 9 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 14 },
    { wch: 14 },
    ...(isV6 ? [{ wch: 18 }] : []),
    { wch: 16 },
    { wch: 16 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsMain, 'Laporan Nilai Rapot');
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Transparansi Pembobotan');

  const safeKelas = kelasLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  const suffix = isWeighted
    ? 'Pembobotan_Kehadiran'
    : isAutoRank
    ? 'Otomatis_Kehadiran_100'
    : isRawWeighted
    ? 'Asli_Bobot_Kehadiran'
    : isTp80Absen20
    ? 'TP80_Absen20'
    : isV6
    ? 'V6_TP50_SAS30_Hadir20'
    : 'Nilai_Asli_Upload';
  XLSX.writeFile(wb, `Laporan_Nilai_Rapot_${suffix}_${safeKelas}_${schoolMeta.semester}.xlsx`);
}

export function exportToPdf(
  reports: ComputedStudentReport[],
  config: FormulaConfig,
  kelasFilter: string,
  version: GradingVersion = 'weighted'
) {
  const isWeighted = version === 'weighted';
  const isAutoRank = version === 'attendance_rank';
  const isRawWeighted = version === 'raw_weighted';
  const isTp80Absen20 = version === 'tp80_absen20';
  const isV6 = version === 'v6_tp50_sas30_absen20';
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const { schoolMeta } = config;
  const kelasLabel = kelasFilter === 'ALL' ? 'Semua Kelas' : kelasFilter;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(
    isWeighted
      ? 'LAPORAN PENYESUAIAN NILAI RAPOT BERBASIS KEHADIRAN (VERSI 1)'
      : isAutoRank
      ? 'LAPORAN NILAI RAPOT OTOMATIS KEHADIRAN — 100% TERTINGGI (VERSI 3)'
      : isRawWeighted
      ? 'LAPORAN NILAI RAPOT — NILAI ASLI TP DIKALIKAN BOBOT KEHADIRAN (VERSI 4)'
      : isTp80Absen20
      ? 'LAPORAN NILAI RAPOT — 80% ASLI TP + 20% NILAI ABSEN (VERSI 5)'
      : isV6
      ? 'LAPORAN NILAI RAPOT — TP 50% + SAS 30% + KEHADIRAN 20% (VERSI 6)'
      : 'LAPORAN NILAI RAPOT SISWA — NILAI ASLI UPLOAD TANPA PEMBOBOTAN (VERSI 2)',
    10,
    12
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${schoolMeta.namaSekolah}  |  Mapel: ${schoolMeta.mataPelajaran}  |  Kelas: ${kelasLabel}  |  Semester ${schoolMeta.semester} TA ${schoolMeta.tahunAjaran}`,
    10,
    17.5
  );

  doc.setFontSize(7.1);
  doc.setTextColor(15, 118, 110);
  doc.text(
    isWeighted
      ? `Formula: Hadir = ((H*${config.bobotHadir}+S*${config.bobotSakit}+I*${config.bobotIzin}+A*${config.bobotAlpa})/${config.hariEfektif}*${config.maxNilaiKehadiran}) | Prk/Frm = ${config.bobotKehadiranKomponen}% Hadir+${config.bobotNilaiAsliKomponen}% Asli | Rapot = ${config.bobotTP}% TP+${config.bobotSAS}% SAS (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}) | Ket = (TP+SAS)/2`
      : isAutoRank
      ? `Mode Otomatis Kehadiran (Versi 3): Siswa kehadiran 100% lebih tinggi dari <=99%, nilai SAS tetap asli (${config.bobotTP}% TP+${config.bobotSAS}% SAS, Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot})`
      : isRawWeighted
      ? `Mode Asli x Bobot Kehadiran (Versi 4): Semua nilai asli, tiap Prk/Frm TP x Bobot Kehadiran ((H*${config.bobotHadir}+S*${config.bobotSakit}+I*${config.bobotIzin}+A*${config.bobotAlpa})/${config.hariEfektif}), SAS asli, Rapot = ${config.bobotTP}% TP+${config.bobotSAS}% SAS`
      : isTp80Absen20
      ? `Mode Versi 5: 0/Kosong=${config.nilaiMinimalKosongNol}-${config.nilaiMaksimalKosong} | Prk/Frm TP = (Asli x 80%)+(Absen x 20%) | Rapot = 60% TP + 40% SAS asli (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}) | Ket = (TP+SAS)/2`
      : isV6
      ? `Mode Versi 6: Semua nilai asli + Kehadiran | Rapot = (Rata2 TP x 50%) + (SAS x 30%) + (Hadir x 20%) (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}) | Melebihi maks: kurangi komponen tertinggi`
      : `Mode Nilai Asli Upload (Tanpa Pembobotan Kehadiran): Rapot = ${config.bobotTP}% Rata2 TP Asli + ${config.bobotSAS}% SAS Asli (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}) | Ket = (TP+SAS)/2`,
    10,
    22.5
  );

  autoTable(doc, {
    startY: 26,
    margin: { left: 10, right: 10 },
    theme: 'grid',
    styles: {
      fontSize: 6.3,
      cellPadding: 1.2,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.18,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 6.2,
    },
    head: [
      [
        { content: 'No', rowSpan: 3 },
        { content: 'NIS', rowSpan: 3 },
        { content: 'NISN', rowSpan: 3 },
        { content: 'NAMA', rowSpan: 3 },
        { content: 'KLS', rowSpan: 3 },
        { content: 'JK', rowSpan: 3 },
        { content: 'KEHADIRAN', rowSpan: 3 },
        {
          content: isWeighted
            ? 'NILAI PER TP 1-4 (PENYESUAIAN KEHADIRAN)'
            : isAutoRank
            ? 'NILAI PER TP 1-4 (OTOMATIS KEHADIRAN 100% TERTINGGI)'
            : isRawWeighted
            ? 'NILAI PER TP 1-4 (ASLI x BOBOT KEHADIRAN)'
            : isTp80Absen20
            ? 'NILAI PER TP 1-4 (80% ASLI TP + 20% ABSEN)'
            : isV6
            ? 'NILAI PER TP 1-4 (50% TP + 30% SAS + 20% HADIR)'
            : 'NILAI PER TP 1-4 (NILAI ASLI UPLOAD)',
          colSpan: 12,
        },
        { content: 'RATA2 TP', rowSpan: 3 },
        {
          content: isWeighted
            ? 'TPxHDR'
            : isAutoRank
            ? 'TP AUTO'
            : isRawWeighted
            ? 'TP V4'
            : isTp80Absen20
            ? 'TP V5'
            : isV6
            ? 'NILAI HDR'
            : 'TP ASLI',
          rowSpan: 3,
        },
        { content: 'SAS', rowSpan: 3 },
        { content: 'RAPOT', rowSpan: 3 },
        { content: 'TINGKAT KETERCAPAIAN TP', colSpan: 4 },
      ],
      [
        { content: 'TP 1', colSpan: 3 },
        { content: 'TP 2', colSpan: 3 },
        { content: 'TP 3', colSpan: 3 },
        { content: 'TP 4', colSpan: 3 },
        { content: 'TP 1', rowSpan: 2 },
        { content: 'TP 2', rowSpan: 2 },
        { content: 'TP 3', rowSpan: 2 },
        { content: 'TP 4', rowSpan: 2 },
      ],
      ['Prk', 'Frm', 'Rt2', 'Prk', 'Frm', 'Rt2', 'Prk', 'Frm', 'Rt2', 'Prk', 'Frm', 'Rt2'],
    ],
    body: reports.map((r, idx) => {
      const ket = isWeighted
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
      return [
        idx + 1,
        r.nis,
        r.nisn,
        r.nama,
        r.kelas,
        r.jenisKelamin,
        `${r.totalKehadiran}/${r.effectiveHariEfektif} (${r.persentaseKehadiran}%)`,
        fmtInt(
          isWeighted
            ? r.tp1PraktekHadir
            : isAutoRank
            ? r.tp1PraktekAuto
            : isRawWeighted
            ? r.tp1PraktekRawWeighted
            : isTp80Absen20
            ? r.tp1PraktekV5
            : isV6
            ? r.tp1PraktekV6
            : r.tp1Praktek
        ),
        fmtInt(
          isWeighted
            ? r.tp1FormatifHadir
            : isAutoRank
            ? r.tp1FormatifAuto
            : isRawWeighted
            ? r.tp1FormatifRawWeighted
            : isTp80Absen20
            ? r.tp1FormatifV5
            : isV6
            ? r.tp1FormatifV6
            : r.tp1Formatif
        ),
        fmtInt(
          isWeighted
            ? r.tp1
            : isAutoRank
            ? r.tp1Auto
            : isRawWeighted
            ? r.tp1RawWeighted
            : isTp80Absen20
            ? r.tp1V5
            : isV6
            ? r.tp1V6
            : r.tp1Pure
        ),
        fmtInt(
          isWeighted
            ? r.tp2PraktekHadir
            : isAutoRank
            ? r.tp2PraktekAuto
            : isRawWeighted
            ? r.tp2PraktekRawWeighted
            : isTp80Absen20
            ? r.tp2PraktekV5
            : isV6
            ? r.tp2PraktekV6
            : r.tp2Praktek
        ),
        fmtInt(
          isWeighted
            ? r.tp2FormatifHadir
            : isAutoRank
            ? r.tp2FormatifAuto
            : isRawWeighted
            ? r.tp2FormatifRawWeighted
            : isTp80Absen20
            ? r.tp2FormatifV5
            : isV6
            ? r.tp2FormatifV6
            : r.tp2Formatif
        ),
        fmtInt(
          isWeighted
            ? r.tp2
            : isAutoRank
            ? r.tp2Auto
            : isRawWeighted
            ? r.tp2RawWeighted
            : isTp80Absen20
            ? r.tp2V5
            : isV6
            ? r.tp2V6
            : r.tp2Pure
        ),
        fmtInt(
          isWeighted
            ? r.tp3PraktekHadir
            : isAutoRank
            ? r.tp3PraktekAuto
            : isRawWeighted
            ? r.tp3PraktekRawWeighted
            : isTp80Absen20
            ? r.tp3PraktekV5
            : isV6
            ? r.tp3PraktekV6
            : r.tp3Praktek
        ),
        fmtInt(
          isWeighted
            ? r.tp3FormatifHadir
            : isAutoRank
            ? r.tp3FormatifAuto
            : isRawWeighted
            ? r.tp3FormatifRawWeighted
            : isTp80Absen20
            ? r.tp3FormatifV5
            : isV6
            ? r.tp3FormatifV6
            : r.tp3Formatif
        ),
        fmtInt(
          isWeighted
            ? r.tp3
            : isAutoRank
            ? r.tp3Auto
            : isRawWeighted
            ? r.tp3RawWeighted
            : isTp80Absen20
            ? r.tp3V5
            : isV6
            ? r.tp3V6
            : r.tp3Pure
        ),
        fmtInt(
          isWeighted
            ? r.tp4PraktekHadir
            : isAutoRank
            ? r.tp4PraktekAuto
            : isRawWeighted
            ? r.tp4PraktekRawWeighted
            : isTp80Absen20
            ? r.tp4PraktekV5
            : isV6
            ? r.tp4PraktekV6
            : r.tp4Praktek
        ),
        fmtInt(
          isWeighted
            ? r.tp4FormatifHadir
            : isAutoRank
            ? r.tp4FormatifAuto
            : isRawWeighted
            ? r.tp4FormatifRawWeighted
            : isTp80Absen20
            ? r.tp4FormatifV5
            : isV6
            ? r.tp4FormatifV6
            : r.tp4Formatif
        ),
        fmtInt(
          isWeighted
            ? r.tp4
            : isAutoRank
            ? r.tp4Auto
            : isRawWeighted
            ? r.tp4RawWeighted
            : isTp80Absen20
            ? r.tp4V5
            : isV6
            ? r.tp4V6
            : r.tp4Pure
        ),
        fmtInt(
          isWeighted
            ? r.rataRataTpRaw
            : isAutoRank
            ? r.rataRataTpAuto
            : isV6
            ? r.rataRataTpV6
            : r.rataRataTpPure
        ),
        fmtInt(
          isWeighted
            ? r.rataRataTp
            : isAutoRank
            ? r.rataRataTpAuto
            : isRawWeighted
            ? r.rataRataTpRawWeighted
            : isTp80Absen20
            ? r.rataRataTpV5
            : isV6
            ? r.nilaiKehadiranV6
            : r.rataRataTpPure
        ),
        fmtInt(
          isWeighted
            ? r.nilaiSas
            : isAutoRank
            ? r.nilaiSasAuto
            : isRawWeighted
            ? r.nilaiSasRawWeighted
            : isTp80Absen20
            ? r.nilaiSasV5
            : isV6
            ? r.nilaiSasV6
            : r.nilaiSasAsli
        ),
        fmtInt(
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
            : r.nilaiRapotAsli
        ),
        ket.statuses[0],
        ket.statuses[1],
        ket.statuses[2],
        ket.statuses[3],
      ];
    }),
    columnStyles: {
      0: { halign: 'center', cellWidth: 6 },
      1: { halign: 'center', cellWidth: 14 },
      2: { halign: 'center', cellWidth: 17 },
      3: { halign: 'left', cellWidth: 29.5 },
      4: { halign: 'center', cellWidth: 9 },
      5: { halign: 'center', cellWidth: 6 },
      6: { halign: 'center', cellWidth: 19.5 },
      7: { halign: 'right', cellWidth: 7 },
      8: { halign: 'right', cellWidth: 7 },
      9: { halign: 'right', cellWidth: 8, fontStyle: 'bold' },
      10: { halign: 'right', cellWidth: 7 },
      11: { halign: 'right', cellWidth: 7 },
      12: { halign: 'right', cellWidth: 8, fontStyle: 'bold' },
      13: { halign: 'right', cellWidth: 7 },
      14: { halign: 'right', cellWidth: 7 },
      15: { halign: 'right', cellWidth: 8, fontStyle: 'bold' },
      16: { halign: 'right', cellWidth: 7 },
      17: { halign: 'right', cellWidth: 7 },
      18: { halign: 'right', cellWidth: 8, fontStyle: 'bold' },
      19: { halign: 'right', cellWidth: 10 },
      20: { halign: 'right', cellWidth: 10 },
      21: { halign: 'right', cellWidth: 9 },
      22: { halign: 'right', fontStyle: 'bold', fillColor: [240, 253, 250], cellWidth: 11 },
      23: { halign: 'center', cellWidth: 7.5 },
      24: { halign: 'center', cellWidth: 7.5 },
      25: { halign: 'center', cellWidth: 7.5 },
      26: { halign: 'center', cellWidth: 7.5 },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index >= 23 && data.column.index <= 26) {
        const text = String(data.cell.raw ?? '').trim();
        if (text === 'R') {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 242, 242];
          data.cell.styles.fontStyle = 'bold';
        } else if (text === 'T') {
          data.cell.styles.textColor = [4, 120, 87];
          data.cell.styles.fillColor = [236, 253, 245];
          data.cell.styles.fontStyle = 'bold';
        } else {
          data.cell.styles.textColor = [148, 163, 184];
        }
      }
    },
  });

  const finalY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
  const pageHeight = doc.internal.pageSize.getHeight();
  const signY = finalY + 26 > pageHeight - 10 ? 20 : finalY + 10;
  if (finalY + 26 > pageHeight - 10) {
    doc.addPage();
  }

  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Dicetak pada: ${formatDateId()}`, 10, signY);

  doc.text('Mengetahui,', 10, signY + 7);
  doc.text('Kepala Sekolah', 10, signY + 11.5);
  doc.setFont('helvetica', 'bold');
  doc.text(schoolMeta.kepalaSekolah, 10, signY + 25);

  doc.setFont('helvetica', 'normal');
  doc.text('Guru Mata Pelajaran,', 225, signY + 7);
  doc.setFont('helvetica', 'bold');
  doc.text(schoolMeta.guruPengampu, 225, signY + 25);

  const safeKelas = kelasLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  const suffix = isWeighted
    ? 'Pembobotan_Kehadiran'
    : isAutoRank
    ? 'Otomatis_Kehadiran_100'
    : isRawWeighted
    ? 'Asli_Bobot_Kehadiran'
    : isTp80Absen20
    ? 'TP80_Absen20'
    : isV6
    ? 'V6_TP50_SAS30_Hadir20'
    : 'Nilai_Asli_Upload';
  doc.save(`Laporan_Nilai_Rapot_${suffix}_${safeKelas}_${schoolMeta.semester}.pdf`);
}

export function exportSingleStudentPdf(
  report: ComputedStudentReport,
  config: FormulaConfig,
  version: GradingVersion = 'weighted'
) {
  const isWeighted = version === 'weighted';
  const isAutoRank = version === 'attendance_rank';
  const isRawWeighted = version === 'raw_weighted';
  const isTp80Absen20 = version === 'tp80_absen20';
  const isV6 = version === 'v6_tp50_sas30_absen20';
  const activeKet = isWeighted
    ? report.ketercapaianTp
    : isAutoRank
    ? report.ketercapaianTpAuto
    : isRawWeighted
    ? report.ketercapaianTpRawWeighted
    : isTp80Absen20
    ? report.ketercapaianTpV5
    : isV6
    ? report.ketercapaianTpV6
    : report.ketercapaianTpAsli;
  const { config: classConfig } = resolveEffectiveFormulaForClass(config, report.kelas);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { schoolMeta } = config;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(
    isWeighted
      ? 'LAPORAN RINGKASAN NILAI & KEHADIRAN SISWA (VERSI 1)'
      : isAutoRank
      ? 'LAPORAN RINGKASAN NILAI OTOMATIS KEHADIRAN — 100% TERTINGGI (VERSI 3)'
      : isRawWeighted
      ? 'LAPORAN RINGKASAN NILAI ASLI x BOBOT KEHADIRAN (VERSI 4)'
      : isTp80Absen20
      ? 'LAPORAN RINGKASAN NILAI 80% ASLI TP + 20% ABSEN (VERSI 5)'
      : isV6
      ? 'LAPORAN RINGKASAN NILAI 50% TP + 30% SAS + 20% HADIR (VERSI 6)'
      : 'LAPORAN RINGKASAN NILAI ASLI SISWA — TANPA PEMBOBOTAN (VERSI 2)',
    15,
    18
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${schoolMeta.namaSekolah} · ${schoolMeta.mataPelajaran} · Semester ${schoolMeta.semester} ${schoolMeta.tahunAjaran}`,
    15,
    24
  );

  doc.setDrawColor(226, 232, 240);
  doc.line(15, 28, 195, 28);

  autoTable(doc, {
    startY: 32,
    theme: 'plain',
    styles: { fontSize: 9.5, cellPadding: 1.8 },
    body: [
      ['Nama Lengkap', `: ${report.nama}`, 'Kelas', `: ${report.kelas}`],
      [
        'NIS / NISN',
        `: ${report.nis} / ${report.nisn}`,
        'Jenis Kelamin',
        `: ${report.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}`,
      ],
      [
        'Total Kehadiran',
        `: ${report.totalKehadiran} / ${classConfig.hariEfektif} hari (${report.persentaseKehadiran}%)`,
        'Rincian Absen',
        `: S: ${report.sakit} · I: ${report.izin} · A: ${report.alpa}`,
      ],
      ['Tier Kedisiplinan', `: ${report.tierLabel}`, 'Nilai Kosong/0', `: ${classConfig.nilaiMinimalKosongNol}-${classConfig.nilaiMaksimalKosong} (sesuai hadir)`],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 34 },
      1: { cellWidth: 68 },
      2: { fontStyle: 'bold', cellWidth: 30 },
      3: { cellWidth: 48 },
    },
  });

  const afterBioY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 65;

  const formatTpKet = (status: string) =>
    status === 'T'
      ? 'T (Tertinggi)'
      : status === 'R'
      ? 'R (Terendah)'
      : '';

  autoTable(doc, {
    startY: afterBioY + 6,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    head: [
      [
        'TP',
        'Praktek Awal',
        'Formatif Awal',
        isAutoRank
          ? 'Praktek Auto'
          : isRawWeighted
          ? `Prk x ${report.persentaseBobotKehadiran}%`
          : isTp80Absen20
          ? 'Prk 80%+Abs20%'
          : isV6
          ? 'Prk Akhir (V6)'
          : 'Praktek x Hadir',
        isAutoRank
          ? 'Formatif Auto'
          : isRawWeighted
          ? `Frm x ${report.persentaseBobotKehadiran}%`
          : isTp80Absen20
          ? 'Frm 80%+Abs20%'
          : isV6
          ? 'Frm Akhir (V6)'
          : 'Formatif x Hadir',
        'Rata2 TP',
        '(TP+SAS)/2',
        'Ketercapaian',
      ],
    ],
    body: [
      [
        'TP 1',
        fmtInt(report.tp1Praktek),
        fmtInt(report.tp1Formatif),
        fmtInt(
          isWeighted
            ? report.tp1PraktekHadir
            : isAutoRank
            ? report.tp1PraktekAuto
            : isRawWeighted
            ? report.tp1PraktekRawWeighted
            : isTp80Absen20
            ? report.tp1PraktekV5
            : isV6
            ? report.tp1PraktekV6
            : report.tp1Praktek
        ),
        fmtInt(
          isWeighted
            ? report.tp1FormatifHadir
            : isAutoRank
            ? report.tp1FormatifAuto
            : isRawWeighted
            ? report.tp1FormatifRawWeighted
            : isTp80Absen20
            ? report.tp1FormatifV5
            : isV6
            ? report.tp1FormatifV6
            : report.tp1Formatif
        ),
        fmtInt(
          isWeighted
            ? report.tp1
            : isAutoRank
            ? report.tp1Auto
            : isRawWeighted
            ? report.tp1RawWeighted
            : isTp80Absen20
            ? report.tp1V5
            : isV6
            ? report.tp1V6
            : report.tp1Pure
        ),
        fmtInt(activeKet.scores[0]),
        formatTpKet(activeKet.statuses[0]),
      ],
      [
        'TP 2',
        fmtInt(report.tp2Praktek),
        fmtInt(report.tp2Formatif),
        fmtInt(
          isWeighted
            ? report.tp2PraktekHadir
            : isAutoRank
            ? report.tp2PraktekAuto
            : isRawWeighted
            ? report.tp2PraktekRawWeighted
            : isTp80Absen20
            ? report.tp2PraktekV5
            : isV6
            ? report.tp2PraktekV6
            : report.tp2Praktek
        ),
        fmtInt(
          isWeighted
            ? report.tp2FormatifHadir
            : isAutoRank
            ? report.tp2FormatifAuto
            : isRawWeighted
            ? report.tp2FormatifRawWeighted
            : isTp80Absen20
            ? report.tp2FormatifV5
            : isV6
            ? report.tp2FormatifV6
            : report.tp2Formatif
        ),
        fmtInt(
          isWeighted
            ? report.tp2
            : isAutoRank
            ? report.tp2Auto
            : isRawWeighted
            ? report.tp2RawWeighted
            : isTp80Absen20
            ? report.tp2V5
            : isV6
            ? report.tp2V6
            : report.tp2Pure
        ),
        fmtInt(activeKet.scores[1]),
        formatTpKet(activeKet.statuses[1]),
      ],
      [
        'TP 3',
        fmtInt(report.tp3Praktek),
        fmtInt(report.tp3Formatif),
        fmtInt(
          isWeighted
            ? report.tp3PraktekHadir
            : isAutoRank
            ? report.tp3PraktekAuto
            : isRawWeighted
            ? report.tp3PraktekRawWeighted
            : isTp80Absen20
            ? report.tp3PraktekV5
            : isV6
            ? report.tp3PraktekV6
            : report.tp3Praktek
        ),
        fmtInt(
          isWeighted
            ? report.tp3FormatifHadir
            : isAutoRank
            ? report.tp3FormatifAuto
            : isRawWeighted
            ? report.tp3FormatifRawWeighted
            : isTp80Absen20
            ? report.tp3FormatifV5
            : isV6
            ? report.tp3FormatifV6
            : report.tp3Formatif
        ),
        fmtInt(
          isWeighted
            ? report.tp3
            : isAutoRank
            ? report.tp3Auto
            : isRawWeighted
            ? report.tp3RawWeighted
            : isTp80Absen20
            ? report.tp3V5
            : isV6
            ? report.tp3V6
            : report.tp3Pure
        ),
        fmtInt(activeKet.scores[2]),
        formatTpKet(activeKet.statuses[2]),
      ],
      [
        'TP 4',
        fmtInt(report.tp4Praktek),
        fmtInt(report.tp4Formatif),
        fmtInt(
          isWeighted
            ? report.tp4PraktekHadir
            : isAutoRank
            ? report.tp4PraktekAuto
            : isRawWeighted
            ? report.tp4PraktekRawWeighted
            : isTp80Absen20
            ? report.tp4PraktekV5
            : isV6
            ? report.tp4PraktekV6
            : report.tp4Praktek
        ),
        fmtInt(
          isWeighted
            ? report.tp4FormatifHadir
            : isAutoRank
            ? report.tp4FormatifAuto
            : isRawWeighted
            ? report.tp4FormatifRawWeighted
            : isTp80Absen20
            ? report.tp4FormatifV5
            : isV6
            ? report.tp4FormatifV6
            : report.tp4Formatif
        ),
        fmtInt(
          isWeighted
            ? report.tp4
            : isAutoRank
            ? report.tp4Auto
            : isRawWeighted
            ? report.tp4RawWeighted
            : isTp80Absen20
            ? report.tp4V5
            : isV6
            ? report.tp4V6
            : report.tp4Pure
        ),
        fmtInt(activeKet.scores[3]),
        formatTpKet(activeKet.statuses[3]),
      ],
      [
        'Rata-rata Keseluruhan TP',
        '-',
        '-',
        '-',
        '-',
        fmtInt(
          isWeighted
            ? report.rataRataTp
            : isAutoRank
            ? report.rataRataTpAuto
            : isRawWeighted
            ? report.rataRataTpRawWeighted
            : isTp80Absen20
            ? report.rataRataTpV5
            : isV6
            ? report.rataRataTpV6
            : report.rataRataTpPure
        ),
        '-',
        'Rata-rata TP 1-4',
      ],
      [
        'Nilai SAS',
        '-',
        '-',
        '-',
        '-',
        fmtInt(
          isWeighted
            ? report.nilaiSas
            : isAutoRank
            ? report.nilaiSasAuto
            : isRawWeighted
            ? report.nilaiSasRawWeighted
            : isTp80Absen20
            ? report.nilaiSasV5
            : isV6
            ? report.nilaiSasV6
            : report.nilaiSasAsli
        ),
        '-',
        'Sumatif Akhir Semester',
      ],
    ],
  });

  const afterTpY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;

  autoTable(doc, {
    startY: afterTpY + 8,
    theme: 'grid',
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2.8 },
    head: [['Komponen Formula Konversi Transparan', 'Perhitungan', 'Poin']],
    body: [
      ...(isWeighted || isTp80Absen20 || isV6
        ? [
            [
              isTp80Absen20
                ? 'Nilai Absen (20% per TP)'
                : isV6
                ? 'Nilai Kehadiran (20% Rapot)'
                : 'Skor Kehadiran',
              `((H*${classConfig.bobotHadir}+S*${classConfig.bobotSakit}+I*${classConfig.bobotIzin}+A*${classConfig.bobotAlpa})/${classConfig.hariEfektif})*${classConfig.maxNilaiKehadiran}`,
              String(fmtInt(isV6 ? report.nilaiKehadiranV6 : report.nilaiKehadiran)),
            ],
          ]
        : isAutoRank
        ? [
            [
              'Prioritas Kehadiran (Versi 3)',
              report.persentaseKehadiran >= 100
                ? 'Kehadiran 100%: peringkat tertinggi di atas siswa <=99%'
                : `Kehadiran ${report.persentaseKehadiran}%: disesuaikan di bawah siswa 100%`,
              `${report.persentaseKehadiran}%`,
            ],
          ]
        : isRawWeighted
        ? [
            [
              'Bobot Kehadiran TP (Versi 4)',
              `((H*${classConfig.bobotHadir}+S*${classConfig.bobotSakit}+I*${classConfig.bobotIzin}+A*${classConfig.bobotAlpa})/${classConfig.hariEfektif}) x Prk/Frm Asli`,
              `${report.persentaseBobotKehadiran}%`,
            ],
          ]
        : []),
      ...(isTp80Absen20
        ? [
            [
              'Pembobotan TP (Versi 5)',
              '(Nilai Asli TP x 80%) + (Nilai Absen x 20%)',
              String(fmtInt(report.rataRataTpV5)),
            ],
          ]
        : []),
      [
        'Kontribusi Rata-rata TP',
        `${isTp80Absen20 ? 60 : isV6 ? 50 : config.bobotTP}% x ${fmtInt(
          isWeighted
            ? report.rataRataTp
            : isAutoRank
            ? report.rataRataTpAuto
            : isRawWeighted
            ? report.rataRataTpRawWeighted
            : isTp80Absen20
            ? report.rataRataTpV5
            : isV6
            ? report.rataRataTpV6
            : report.rataRataTpPure
        )}`,
        String(
          fmtInt(
            isWeighted
              ? report.kontribusiTP
              : isAutoRank
              ? report.kontribusiTpAuto
              : isRawWeighted
              ? report.kontribusiTpRawWeighted
              : isTp80Absen20
              ? report.kontribusiTpV5
              : isV6
              ? report.kontribusiTpV6
              : report.kontribusiTpAsli
          )
        ),
      ],
      [
        'Kontribusi Nilai SAS',
        `${isTp80Absen20 ? 40 : isV6 ? 30 : config.bobotSAS}% x ${fmtInt(
          isWeighted
            ? report.nilaiSas
            : isAutoRank
            ? report.nilaiSasAuto
            : isRawWeighted
            ? report.nilaiSasRawWeighted
            : isTp80Absen20
            ? report.nilaiSasV5
            : isV6
            ? report.nilaiSasV6
            : report.nilaiSasAsli
        )}`,
        String(
          fmtInt(
            isWeighted
              ? report.kontribusiSAS
              : isAutoRank
              ? report.kontribusiSasAuto
              : isRawWeighted
              ? report.kontribusiSasRawWeighted
              : isTp80Absen20
              ? report.kontribusiSasV5
              : isV6
              ? report.kontribusiSasV6
              : report.kontribusiSasAsli
          )
        ),
      ],
      ...(isV6
        ? [
            [
              'Kontribusi Nilai Kehadiran',
              `20% x ${fmtInt(report.nilaiKehadiranV6)}`,
              String(fmtInt(report.kontribusiKehadiranV6)),
            ],
          ]
        : []),
      ...(isV6 && report.capDropV6 > 0
        ? [
            [
              `Penyesuaian Batas Maks V6 (Maks ${config.maxNilaiRapot})`,
              'Komponen tertinggi (Rata2 TP / SAS / Kehadiran) dikurangi',
              `-${report.capDropV6} poin`,
            ],
          ]
        : []),
      [
        'Nilai Rapot Sebelum Min-Maks',
        'Pembulatan bilangan bulat',
        String(
          fmtInt(
            isWeighted
              ? report.nilaiRapotSebelumClamp
              : isAutoRank
              ? report.nilaiRapotAutoSebelumClamp
              : isRawWeighted
              ? report.nilaiRapotRawWeightedSebelumClamp
              : isTp80Absen20
              ? report.nilaiRapotV5SebelumClamp
              : isV6
              ? report.nilaiRapotV6SebelumClamp
              : report.nilaiRapotAsliSebelumClamp
          )
        ),
      ],
      [
        'Nilai Rapot Asli (Tanpa Kehadiran)',
        'Murni nilai upload',
        String(fmtInt(report.nilaiRapotAsli)),
      ],
      [
        isWeighted
          ? 'NILAI RAPOT AKHIR (PEMBOBOTAN)'
          : isAutoRank
          ? 'NILAI RAPOT AKHIR (OTOMATIS KEHADIRAN 100%)'
          : isRawWeighted
          ? 'NILAI RAPOT AKHIR (ASLI x BOBOT KEHADIRAN)'
          : isTp80Absen20
          ? 'NILAI RAPOT AKHIR (80% TP + 20% ABSEN)'
          : isV6
          ? 'NILAI RAPOT AKHIR (50% TP + 30% SAS + 20% HADIR)'
          : 'NILAI RAPOT AKHIR (ASLI UPLOAD)',
        isTp80Absen20
          ? `Rata2 TP x 60% + SAS x 40% (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}, bulat)`
          : isV6
          ? `Rata2 TP x 50% + SAS x 30% + Hadir x 20% (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}, bulat)`
          : `Batas ${config.minNilaiRapot}-${config.maxNilaiRapot} (bulat tanpa desimal)`,
        String(
          fmtInt(
            isWeighted
              ? report.nilaiRapot
              : isAutoRank
              ? report.nilaiRapotAuto
              : isRawWeighted
              ? report.nilaiRapotRawWeighted
              : isTp80Absen20
              ? report.nilaiRapotV5
              : isV6
              ? report.nilaiRapotV6
              : report.nilaiRapotAsli
          )
        ),
      ],
    ],
  });

  const afterFormulaY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 215;
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`Tingkat Ketercapaian TP: ${activeKet.summaryText}`, 15, afterFormulaY + 10);
  doc.text(`Guru Pengampu: ${schoolMeta.guruPengampu}`, 15, afterFormulaY + 22);

  doc.save(`Ringkasan_Nilai_${report.nis}_${report.nama.replace(/\s+/g, '_')}.pdf`);
}
