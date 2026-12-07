import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { ComputedStudentReport, FormulaConfig } from '../types/grading';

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
  kelasFilter: string
) {
  const { schoolMeta } = config;
  const kelasLabel = kelasFilter === 'ALL' ? 'Semua Kelas' : kelasFilter;

  const headerRows: Array<Array<string | number>> = [
    ['LAPORAN PENYESUAIAN NILAI RAPOT SISWA BERBASIS KEHADIRAN'],
    [
      `${schoolMeta.namaSekolah} | Mata Pelajaran: ${schoolMeta.mataPelajaran} | Kelas: ${kelasLabel} | Semester: ${schoolMeta.semester} (${schoolMeta.tahunAjaran})`,
    ],
    [
      `Formula: Kehadiran = (((H*${config.bobotHadir})+(S*${config.bobotSakit})+(I*${config.bobotIzin})+(A*${config.bobotAlpa}))/${config.hariEfektif}*${config.maxNilaiKehadiran}) | Prk/Frm = ${config.bobotKehadiranKomponen}% Hadir + ${config.bobotNilaiAsliKomponen}% Asli | Rapot = ${config.bobotTP}% TP + ${config.bobotSAS}% SAS (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}) | Ketercapaian = (Rata2 TP+SAS)/2`,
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
      'TP x HADIR',
      'NILAI SAS',
      'NILAI RAPOT',
      'TINGKAT KETERCAPAIAN TP (R & T)',
      '',
      '',
      '',
      'NILAI AKADEMIK AWAL',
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

  const dataRows = reports.map((r, idx) => [
    idx + 1,
    r.nis,
    r.nisn,
    r.nama,
    r.kelas,
    r.jenisKelamin,
    `${r.totalKehadiran}/${config.hariEfektif} (${r.persentaseKehadiran}%)`,
    fmtInt(r.tp1PraktekHadir),
    fmtInt(r.tp1FormatifHadir),
    fmtInt(r.tp1),
    fmtInt(r.tp2PraktekHadir),
    fmtInt(r.tp2FormatifHadir),
    fmtInt(r.tp2),
    fmtInt(r.tp3PraktekHadir),
    fmtInt(r.tp3FormatifHadir),
    fmtInt(r.tp3),
    fmtInt(r.tp4PraktekHadir),
    fmtInt(r.tp4FormatifHadir),
    fmtInt(r.tp4),
    fmtInt(r.rataRataTpRaw),
    fmtInt(r.rataRataTp),
    fmtInt(r.nilaiSas),
    fmtInt(r.nilaiRapot),
    r.ketercapaianTp.statuses[0],
    r.ketercapaianTp.statuses[1],
    r.ketercapaianTp.statuses[2],
    r.ketercapaianTp.statuses[3],
    fmtInt(r.nilaiAkademikMurni),
    r.selisihKonversi > 0 ? `+${fmtInt(r.selisihKonversi)}` : fmtInt(r.selisihKonversi),
  ]);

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
    { wch: 11 },
    { wch: 10 },
    { wch: 12 },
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
    'Skor Kehadiran',
    'Rata2 TP Akhir',
    'Kontribusi TP',
    'Kontribusi SAS',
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
    fmtInt(r.nilaiKehadiran),
    fmtInt(r.rataRataTp),
    fmtInt(r.kontribusiTP),
    fmtInt(r.kontribusiSAS),
    fmtInt(r.nilaiAkademikMurni),
    fmtInt(r.nilaiRapot),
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
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsMain, 'Laporan Nilai Rapot');
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Transparansi Pembobotan');

  const safeKelas = kelasLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `Laporan_Nilai_Rapot_${safeKelas}_${schoolMeta.semester}.xlsx`);
}

export function exportToPdf(
  reports: ComputedStudentReport[],
  config: FormulaConfig,
  kelasFilter: string
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const { schoolMeta } = config;
  const kelasLabel = kelasFilter === 'ALL' ? 'Semua Kelas' : kelasFilter;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN PENYESUAIAN NILAI RAPOT BERBASIS KEHADIRAN', 10, 12);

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
    `Formula: Hadir = ((H*${config.bobotHadir}+S*${config.bobotSakit}+I*${config.bobotIzin}+A*${config.bobotAlpa})/${config.hariEfektif}*${config.maxNilaiKehadiran}) | Prk/Frm = ${config.bobotKehadiranKomponen}% Hadir+${config.bobotNilaiAsliKomponen}% Asli | Rapot = ${config.bobotTP}% TP+${config.bobotSAS}% SAS (Min ${config.minNilaiRapot}-Maks ${config.maxNilaiRapot}) | Ket = (TP+SAS)/2`,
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
        { content: 'NILAI PER TP 1-4 (PENYESUAIAN KEHADIRAN)', colSpan: 12 },
        { content: 'RATA2 TP', rowSpan: 3 },
        { content: 'TPxHDR', rowSpan: 3 },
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
    body: reports.map((r, idx) => [
      idx + 1,
      r.nis,
      r.nisn,
      r.nama,
      r.kelas,
      r.jenisKelamin,
      `${r.totalKehadiran}/${config.hariEfektif} (${r.persentaseKehadiran}%)`,
      fmtInt(r.tp1PraktekHadir),
      fmtInt(r.tp1FormatifHadir),
      fmtInt(r.tp1),
      fmtInt(r.tp2PraktekHadir),
      fmtInt(r.tp2FormatifHadir),
      fmtInt(r.tp2),
      fmtInt(r.tp3PraktekHadir),
      fmtInt(r.tp3FormatifHadir),
      fmtInt(r.tp3),
      fmtInt(r.tp4PraktekHadir),
      fmtInt(r.tp4FormatifHadir),
      fmtInt(r.tp4),
      fmtInt(r.rataRataTpRaw),
      fmtInt(r.rataRataTp),
      fmtInt(r.nilaiSas),
      fmtInt(r.nilaiRapot),
      r.ketercapaianTp.statuses[0],
      r.ketercapaianTp.statuses[1],
      r.ketercapaianTp.statuses[2],
      r.ketercapaianTp.statuses[3],
    ]),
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
  doc.save(`Laporan_Nilai_Rapot_${safeKelas}_${schoolMeta.semester}.pdf`);
}

export function exportSingleStudentPdf(
  report: ComputedStudentReport,
  config: FormulaConfig
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { schoolMeta } = config;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN RINGKASAN NILAI & KEHADIRAN SISWA', 15, 18);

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
        `: ${report.totalKehadiran} / ${config.hariEfektif} hari (${report.persentaseKehadiran}%)`,
        'Rincian Absen',
        `: S: ${report.sakit} · I: ${report.izin} · A: ${report.alpa}`,
      ],
      ['Tier Kedisiplinan', `: ${report.tierLabel}`, 'Nilai Kosong/0', `: ${config.nilaiMinimalKosongNol}-${config.nilaiMaksimalKosong} (sesuai hadir)`],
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
      : '-';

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
        'Praktek x Hadir',
        'Formatif x Hadir',
        'Rata2 TP',
        '(TP+SAS)/2',
        'Ketercapaian',
      ],
    ],
    body: [
      [
        'TP 1',
        report.tp1Praktek <= 0 ? 'Kosong (0)' : fmtInt(report.tp1Praktek),
        report.tp1Formatif <= 0 ? 'Kosong (0)' : fmtInt(report.tp1Formatif),
        fmtInt(report.tp1PraktekHadir),
        fmtInt(report.tp1FormatifHadir),
        fmtInt(report.tp1),
        fmtInt(report.ketercapaianTp.scores[0]),
        formatTpKet(report.ketercapaianTp.statuses[0]),
      ],
      [
        'TP 2',
        report.tp2Praktek <= 0 ? 'Kosong (0)' : fmtInt(report.tp2Praktek),
        report.tp2Formatif <= 0 ? 'Kosong (0)' : fmtInt(report.tp2Formatif),
        fmtInt(report.tp2PraktekHadir),
        fmtInt(report.tp2FormatifHadir),
        fmtInt(report.tp2),
        fmtInt(report.ketercapaianTp.scores[1]),
        formatTpKet(report.ketercapaianTp.statuses[1]),
      ],
      [
        'TP 3',
        report.tp3Praktek <= 0 ? 'Kosong (0)' : fmtInt(report.tp3Praktek),
        report.tp3Formatif <= 0 ? 'Kosong (0)' : fmtInt(report.tp3Formatif),
        fmtInt(report.tp3PraktekHadir),
        fmtInt(report.tp3FormatifHadir),
        fmtInt(report.tp3),
        fmtInt(report.ketercapaianTp.scores[2]),
        formatTpKet(report.ketercapaianTp.statuses[2]),
      ],
      [
        'TP 4',
        report.tp4Praktek <= 0 ? 'Kosong (0)' : fmtInt(report.tp4Praktek),
        report.tp4Formatif <= 0 ? 'Kosong (0)' : fmtInt(report.tp4Formatif),
        fmtInt(report.tp4PraktekHadir),
        fmtInt(report.tp4FormatifHadir),
        fmtInt(report.tp4),
        fmtInt(report.ketercapaianTp.scores[3]),
        formatTpKet(report.ketercapaianTp.statuses[3]),
      ],
      ['Rata-rata Keseluruhan TP', '-', '-', '-', '-', fmtInt(report.rataRataTp), '-', 'Rata-rata TP 1-4'],
      ['Nilai SAS', '-', '-', '-', '-', fmtInt(report.nilaiSas), '-', 'Sumatif Akhir Semester'],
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
      ['Skor Kehadiran', `((H*${config.bobotHadir}+S*${config.bobotSakit}+I*${config.bobotIzin}+A*${config.bobotAlpa})/${config.hariEfektif})*${config.maxNilaiKehadiran}`, String(fmtInt(report.nilaiKehadiran))],
      ['Kontribusi Rata-rata TP', `${config.bobotTP}% x ${fmtInt(report.rataRataTp)}`, String(fmtInt(report.kontribusiTP))],
      ['Kontribusi Nilai SAS', `${config.bobotSAS}% x ${fmtInt(report.nilaiSas)}`, String(fmtInt(report.kontribusiSAS))],
      ['Nilai Rapot Sebelum Min-Maks', 'Pembulatan bilangan bulat', String(fmtInt(report.nilaiRapotSebelumClamp))],
      ['Nilai Akademik Awal (Pembanding)', 'Tanpa faktor kehadiran', String(fmtInt(report.nilaiAkademikMurni))],
      ['NILAI RAPOT AKHIR', `Batas ${config.minNilaiRapot}-${config.maxNilaiRapot} (bulat tanpa desimal)`, String(fmtInt(report.nilaiRapot))],
    ],
  });

  const afterFormulaY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 215;
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`Tingkat Ketercapaian TP: ${report.ketercapaianTp.summaryText}`, 15, afterFormulaY + 10);
  doc.text(`Guru Pengampu: ${schoolMeta.guruPengampu}`, 15, afterFormulaY + 22);

  doc.save(`Ringkasan_Nilai_${report.nis}_${report.nama.replace(/\s+/g, '_')}.pdf`);
}
