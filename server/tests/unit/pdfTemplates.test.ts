import { describe, expect, it } from 'vitest';

import type { AllocationRow } from '../../src/repositories/allocationRepository.js';
import { generateLetterPdf } from '../../src/services/letterPdfService.js';
import { generateAllocationsPdf } from '../../src/services/reportExportService.js';

function makeAllocation(index: number, titleOverride?: string): AllocationRow {
  return {
    id: `00000000-0000-4000-8000-00000000000${index}`,
    applicationId: `00000000-0000-4000-8000-00000000100${index}`,
    studentId: `00000000-0000-4000-8000-00000000200${index}`,
    studentIdentifier: `221000${index}`,
    studentName: `Mahasiswa Uji ${index}`,
    lecturerId: '00000000-0000-4000-8000-000000003001',
    lecturerCode: 'DSN-A',
    lecturerName: 'Dr. Anindita Larasati, M.Kom.',
    title:
      titleOverride ??
      `Implementasi Sistem Informasi Pengelolaan Kuota Bimbingan Tugas Akhir ke-${index}`,
    slotNo: index,
    approvedBy: '00000000-0000-4000-8000-000000000001',
    approverName: 'Ratna Kusumawardhani',
    approvedAt: new Date('2026-12-14T00:00:00.000Z'),
  };
}

describe('PDF academic templates', () => {
  it('generates formal A4 portrait assignment letter PDF with real allocation fields', async () => {
    const longTitle =
      'Rancang Bangun Sistem Informasi Pengelolaan Kuota dan Monitoring Bimbingan Tugas Akhir Mahasiswa Berbasis Transaksi Relasional PostgreSQL dengan Pengujian Konkurensi';
    const pdf = await generateLetterPdf(makeAllocation(1, longTitle));

    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    // A4 portrait MediaBox: [0 0 595.28 841.89]
    const raw = pdf.toString('latin1');
    expect(raw).toContain('595.28 841.89');
  });

  it('generates formal A4 landscape allocation report PDF including multi-page and empty cases', async () => {
    const emptyPdf = await generateAllocationsPdf([]);
    expect(emptyPdf.subarray(0, 4).toString()).toBe('%PDF');

    const rows = Array.from({ length: 24 }, (_, idx) => makeAllocation(idx + 1));
    const multiPagePdf = await generateAllocationsPdf(rows);
    expect(multiPagePdf.subarray(0, 4).toString()).toBe('%PDF');
    // A4 landscape MediaBox: [0 0 841.89 595.28]
    const raw = multiPagePdf.toString('latin1');
    expect(raw).toContain('841.89 595.28');
  });
});
