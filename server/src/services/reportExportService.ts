import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

import type { AllocationRow } from '../repositories/allocationRepository.js';

export async function listAllocationsForExport(): Promise<AllocationRow[]> {
  const { pool } = await import('../db/pool.js');
  const result = await pool.query<AllocationRow>(
    `select
       al.id,
       al.application_id as "applicationId",
       al.student_id as "studentId",
       student.identifier as "studentIdentifier",
       student.name as "studentName",
       al.lecturer_id as "lecturerId",
       lecturer.lecturer_code as "lecturerCode",
       lecturer.name as "lecturerName",
       application.title,
       al.slot_no as "slotNo",
       al.approved_by as "approvedBy",
       approver.name as "approverName",
       al.approved_at as "approvedAt"
     from allocations al
     join applications application on application.id = al.application_id
     join users student on student.id = al.student_id
     join lecturers lecturer on lecturer.id = al.lecturer_id
     join users approver on approver.id = al.approved_by
     order by al.approved_at desc, al.id asc`,
  );
  return result.rows;
}

interface ReportColumn {
  readonly header: string;
  readonly width: number;
  readonly align: 'left' | 'center';
}

const REPORT_COLUMNS: readonly ReportColumn[] = [
  { header: 'No', width: 32, align: 'center' },
  { header: 'NIM', width: 74, align: 'left' },
  { header: 'Nama Mahasiswa', width: 126, align: 'left' },
  { header: 'Judul Pengajuan', width: 230, align: 'left' },
  { header: 'Kode', width: 54, align: 'center' },
  { header: 'Dosen Pembimbing', width: 132, align: 'left' },
  { header: 'Slot', width: 38, align: 'center' },
  { header: 'Tanggal', width: 74, align: 'center' },
];

function drawReportTableHeader(
  doc: PDFKit.PDFDocument,
  startX: number,
  y: number,
): number {
  const headerHeight = 24;
  let x = startX;
  for (const col of REPORT_COLUMNS) {
    doc
      .save()
      .rect(x, y, col.width, headerHeight)
      .fillAndStroke('#f3ece0', '#1b2748')
      .restore();
    doc
      .font('Times-Bold')
      .fontSize(9.5)
      .fillColor('#111111')
      .text(col.header, x + 5, y + 7, {
        width: col.width - 10,
        align: col.align,
        lineBreak: false,
      });
    x += col.width;
  }
  return y + headerHeight;
}

export async function generateAllocationsPdf(allocations: readonly AllocationRow[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margins: { top: 40, bottom: 52, left: 40, right: 40 },
      bufferPages: true,
    });
    const buffers: Buffer[] = [];
    doc.on('data', (c: Buffer) => buffers.push(c));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', reject);

    const left = doc.page.margins.left;
    const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const right = left + contentWidth;
    const printedAt = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    // Kop Laporan Formal
    doc
      .font('Times-Bold')
      .fontSize(11)
      .fillColor('#111111')
      .text('SISTEM INFORMASI PENGELOLAAN TUGAS AKHIR — AKSARA', left, doc.y, {
        width: contentWidth,
        align: 'center',
      });
    doc
      .font('Times-Bold')
      .fontSize(14)
      .text('LAPORAN ALOKASI DOSEN PEMBIMBING', left, doc.y + 2, {
        width: contentWidth,
        align: 'center',
      });

    const kopBottom = doc.y + 8;
    doc
      .moveTo(left, kopBottom)
      .lineTo(right, kopBottom)
      .lineWidth(1.2)
      .strokeColor('#1b2748')
      .stroke();

    doc.y = kopBottom + 8;
    doc
      .font('Times-Roman')
      .fontSize(9.5)
      .fillColor('#333333')
      .text(`Total Alokasi: ${allocations.length}`, left, doc.y, {
        width: contentWidth * 0.5,
        align: 'left',
      })
      .text(`Tanggal Cetak: ${printedAt}`, left, doc.y - 11, {
        width: contentWidth,
        align: 'right',
      });

    let y = doc.y + 10;
    y = drawReportTableHeader(doc, left, y);

    const bottomLimit = doc.page.height - doc.page.margins.bottom;

    if (allocations.length === 0) {
      const totalWidth = REPORT_COLUMNS.reduce((sum, col) => sum + col.width, 0);
      doc.rect(left, y, totalWidth, 26).lineWidth(0.6).strokeColor('#1b2748').stroke();
      doc
        .font('Times-Italic')
        .fontSize(9.5)
        .fillColor('#444444')
        .text('Belum ada data alokasi pembimbing.', left + 6, y + 8, {
          width: totalWidth - 12,
          align: 'center',
        });
    } else {
      allocations.forEach((a, i) => {
        const cells = [
          String(i + 1),
          a.studentIdentifier || '-',
          a.studentName || '-',
          a.title || '-',
          a.lecturerCode || '-',
          a.lecturerName || '-',
          `#${a.slotNo ?? 0}`,
          a.approvedAt ? new Date(a.approvedAt).toLocaleDateString('id-ID') : '-',
        ];

        doc.font('Times-Roman').fontSize(9);
        const textHeights = cells.map((text, idx) =>
          doc.heightOfString(text, {
            width: REPORT_COLUMNS[idx]!.width - 10,
            lineGap: 1.5,
          }),
        );
        const rowHeight = Math.max(22, Math.max(...textHeights) + 10);

        if (y + rowHeight > bottomLimit) {
          doc.addPage();
          y = drawReportTableHeader(doc, left, doc.page.margins.top);
        }

        let x = left;
        cells.forEach((text, idx) => {
          const col = REPORT_COLUMNS[idx]!;
          doc
            .save()
            .rect(x, y, col.width, rowHeight)
            .fillAndStroke(i % 2 === 1 ? '#faf7f2' : '#ffffff', '#1b2748')
            .restore();
          doc
            .font('Times-Roman')
            .fontSize(9)
            .fillColor('#111111')
            .text(text, x + 5, y + 5, {
              width: col.width - 10,
              align: col.align,
              lineGap: 1.5,
            });
          x += col.width;
        });

        y += rowHeight;
      });
    }

    // Nomor halaman di setiap halaman
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      const footerY = doc.page.height - doc.page.margins.bottom + 14;
      doc
        .save()
        .moveTo(left, footerY - 6)
        .lineTo(right, footerY - 6)
        .lineWidth(0.5)
        .strokeColor('#666666')
        .stroke()
        .font('Times-Roman')
        .fontSize(8.5)
        .fillColor('#444444')
        .text('Laporan Alokasi Pembimbing — AKSARA', left, footerY, {
          width: contentWidth * 0.65,
          align: 'left',
          lineBreak: false,
        })
        .text(`Halaman ${i - range.start + 1} dari ${range.count}`, left, footerY, {
          width: contentWidth,
          align: 'right',
          lineBreak: false,
        })
        .restore();
    }

    doc.end();
  });
}

export async function generateAllocationsExcel(allocations: readonly AllocationRow[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Alokasi Pembimbing');

  sheet.columns = [
    { header: 'No', key: 'no', width: 5 },
    { header: 'NIM', key: 'studentIdentifier', width: 15 },
    { header: 'Nama Mahasiswa', key: 'studentName', width: 25 },
    { header: 'Judul Pengajuan', key: 'title', width: 50 },
    { header: 'Kode Dosen', key: 'lecturerCode', width: 12 },
    { header: 'Dosen Pembimbing', key: 'lecturerName', width: 30 },
    { header: 'Slot', key: 'slotNo', width: 8 },
    { header: 'Disetujui Oleh', key: 'approverName', width: 25 },
    { header: 'Tanggal Penetapan', key: 'approvedAt', width: 18 },
  ];

  allocations.forEach((a, i) => {
    sheet.addRow({
      no: i + 1,
      studentIdentifier: a.studentIdentifier,
      studentName: a.studentName,
      title: a.title,
      lecturerCode: a.lecturerCode,
      lecturerName: a.lecturerName,
      slotNo: a.slotNo,
      approverName: a.approverName,
      approvedAt: new Date(a.approvedAt).toLocaleDateString('id-ID'),
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
