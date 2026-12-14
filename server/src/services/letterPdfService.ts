import PDFDocument from 'pdfkit';

import type { AllocationRow } from '../repositories/allocationRepository.js';

function formatTanggalIndonesia(value: Date | string | null | undefined): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function addAcademicFooter(doc: PDFKit.PDFDocument, leftLabel: string): void {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    const left = doc.page.margins.left;
    const right = doc.page.width - doc.page.margins.right;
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
      .text(leftLabel, left, footerY, { width: (right - left) * 0.65, align: 'left', lineBreak: false })
      .text(`Halaman ${i - range.start + 1} dari ${range.count}`, left, footerY, {
        width: right - left,
        align: 'right',
        lineBreak: false,
      })
      .restore();
  }
}

export async function generateLetterPdf(allocation: AllocationRow): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'portrait',
      margins: { top: 50, bottom: 58, left: 54, right: 54 },
      bufferPages: true,
    });
    const buffers: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => buffers.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', reject);

    const left = doc.page.margins.left;
    const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const right = left + contentWidth;

    const studentName = allocation.studentName || '-';
    const studentIdentifier = allocation.studentIdentifier || '-';
    const title = allocation.title || '-';
    const lecturerName = allocation.lecturerName || '-';
    const lecturerCode = allocation.lecturerCode || '-';
    const approverName = allocation.approverName || 'Ketua Program Studi';
    const slotNo = allocation.slotNo ?? 0;
    const approvedAt = formatTanggalIndonesia(allocation.approvedAt);

    // Kop Institusi (identitas netral sistem tanpa mengarang nama institusi)
    doc
      .font('Times-Bold')
      .fontSize(13)
      .fillColor('#111111')
      .text('SISTEM INFORMASI PENGELOLAAN TUGAS AKHIR', left, doc.y, {
        width: contentWidth,
        align: 'center',
      });
    doc
      .font('Times-Bold')
      .fontSize(11)
      .text('PROGRAM STUDI — AKSARA', left, doc.y + 2, {
        width: contentWidth,
        align: 'center',
      });
    doc
      .font('Times-Italic')
      .fontSize(9.5)
      .fillColor('#333333')
      .text('Dokumen Resmi Penetapan Dosen Pembimbing Tugas Akhir', left, doc.y + 2, {
        width: contentWidth,
        align: 'center',
      });

    const kopLineY = doc.y + 8;
    doc
      .moveTo(left, kopLineY)
      .lineTo(right, kopLineY)
      .lineWidth(1.5)
      .strokeColor('#111111')
      .stroke();
    doc
      .moveTo(left, kopLineY + 3)
      .lineTo(right, kopLineY + 3)
      .lineWidth(0.5)
      .strokeColor('#111111')
      .stroke();

    // Judul Surat
    doc.y = kopLineY + 22;
    doc
      .font('Times-Bold')
      .fontSize(13)
      .fillColor('#111111')
      .text('SURAT PENETAPAN PEMBIMBING TUGAS AKHIR', left, doc.y, {
        width: contentWidth,
        align: 'center',
        underline: true,
      });
    doc
      .font('Times-Roman')
      .fontSize(9.5)
      .fillColor('#444444')
      .text(`Referensi Alokasi: ${allocation.id}`, left, doc.y + 4, {
        width: contentWidth,
        align: 'center',
      });

    // Pembuka Penetapan
    doc.y += 20;
    doc
      .font('Times-Roman')
      .fontSize(11)
      .fillColor('#111111')
      .text(
        'Berdasarkan hasil validasi pengajuan Tugas Akhir dan ketersediaan kuota bimbingan pada basis data Program Studi, Ketua Program Studi menetapkan dosen pembimbing bagi mahasiswa berikut:',
        left,
        doc.y,
        { width: contentWidth, align: 'justify', lineGap: 3 },
      );

    // Blok Identitas Mahasiswa & Penetapan (terstruktur & wrap aman)
    doc.y += 14;
    const rows: ReadonlyArray<{ label: string; value: string }> = [
      { label: 'Nama Mahasiswa', value: studentName },
      { label: 'NIM / ID Pengguna', value: studentIdentifier },
      { label: 'Judul Tugas Akhir', value: title },
      { label: 'Dosen Pembimbing', value: lecturerName },
      { label: 'Kode Dosen', value: lecturerCode },
      { label: 'Slot Kuota', value: `Slot #${slotNo}` },
      { label: 'Tanggal Penetapan', value: approvedAt },
    ];

    const labelWidth = 140;
    const colonWidth = 14;
    const valueWidth = contentWidth - labelWidth - colonWidth - 16;

    for (const row of rows) {
      const valueHeight = doc
        .font('Times-Roman')
        .fontSize(11)
        .heightOfString(row.value, { width: valueWidth, lineGap: 2 });
      const rowHeight = Math.max(18, valueHeight + 4);

      if (doc.y + rowHeight > doc.page.height - doc.page.margins.bottom - 140) {
        doc.addPage();
      }

      const startY = doc.y;
      doc
        .font('Times-Bold')
        .fontSize(11)
        .fillColor('#111111')
        .text(row.label, left + 8, startY, { width: labelWidth });
      doc
        .font('Times-Roman')
        .fontSize(11)
        .text(':', left + 8 + labelWidth, startY, { width: colonWidth });
      doc
        .font('Times-Roman')
        .fontSize(11)
        .text(row.value, left + 8 + labelWidth + colonWidth, startY, {
          width: valueWidth,
          lineGap: 2,
        });
      doc.y = startY + rowHeight + 2;
    }

    // Penutup
    doc.y += 12;
    doc
      .font('Times-Roman')
      .fontSize(11)
      .fillColor('#111111')
      .text(
        'Demikian surat penetapan ini diterbitkan untuk dipergunakan sebagaimana mestinya dalam pelaksanaan bimbingan Tugas Akhir.',
        left,
        doc.y,
        { width: contentWidth, align: 'justify', lineGap: 3 },
      );

    // Area Tanda Tangan Kaprodi (tanpa mengarang NIP atau gambar tanda tangan)
    const signBlockHeight = 115;
    if (doc.y + signBlockHeight > doc.page.height - doc.page.margins.bottom) {
      doc.addPage();
    }

    const signX = left + contentWidth - 220;
    const signY = doc.y + 24;
    doc
      .font('Times-Roman')
      .fontSize(11)
      .text(`Ditetapkan pada ${approvedAt}`, signX, signY, { width: 220, align: 'left' });
    doc
      .font('Times-Roman')
      .fontSize(11)
      .text('Ketua Program Studi,', signX, doc.y + 2, { width: 220, align: 'left' });

    const nameY = doc.y + 52;
    doc
      .font('Times-Bold')
      .fontSize(11)
      .text(approverName, signX, nameY, { width: 220, align: 'left', underline: true });

    addAcademicFooter(doc, `Surat Penetapan Pembimbing — ${studentIdentifier}`);
    doc.end();
  });
}
