import { createHash } from 'node:crypto';
import { ApiError } from '../errors/ApiError.js';

export interface FileValidationResult {
  readonly sha256: string;
  readonly size: number;
}

export interface DocumentValidationResult extends FileValidationResult {
  readonly mimeType: string;
  readonly extension: '.pdf' | '.docx';
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const PDF_SIGNATURE = Buffer.from([0x25, 0x50, 0x44, 0x46]); // %PDF
const ZIP_SIGNATURE = Buffer.from([0x50, 0x4b, 0x03, 0x04]); // PK\x03\x04
const PDF_MIME = 'application/pdf';
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function isSafeDocumentFilename(filename: string): boolean {
  if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
    return false;
  }
  const lower = filename.toLowerCase();
  return lower.endsWith('.pdf') || lower.endsWith('.docx');
}

export function validatePdfBuffer(buffer: Buffer): FileValidationResult {
  if (!buffer || buffer.length === 0) {
    throw new ApiError(400, 'INVALID_FILE', 'Berkas kosong atau tidak ada.');
  }

  if (buffer.length > MAX_FILE_SIZE) {
    throw new ApiError(400, 'FILE_TOO_LARGE', 'Ukuran berkas melebihi batas maksimal 10 MB.');
  }

  const signature = buffer.subarray(0, 4);
  if (!signature.equals(PDF_SIGNATURE)) {
    throw new ApiError(400, 'INVALID_FILE_TYPE', 'Format berkas bukan PDF yang valid.');
  }

  const sha256 = createHash('sha256').update(buffer).digest('hex');

  return {
    sha256,
    size: buffer.length,
  };
}

/**
 * Validasi signature bytes untuk PDF (%PDF) dan DOCX (ZIP PK\x03\x04 dengan
 * penanda OOXML `[Content_Types].xml` dan `word/`). MIME client diabaikan.
 */
export function validateDocumentBuffer(
  buffer: Buffer,
  filename: string,
): DocumentValidationResult {
  if (!buffer || buffer.length === 0) {
    throw new ApiError(400, 'INVALID_FILE', 'Berkas kosong atau tidak ada.');
  }

  if (buffer.length > MAX_FILE_SIZE) {
    throw new ApiError(400, 'FILE_TOO_LARGE', 'Ukuran berkas melebihi batas maksimal 10 MB.');
  }

  if (!isSafeDocumentFilename(filename)) {
    throw new ApiError(
      400,
      'INVALID_FILE_TYPE',
      'Nama berkas harus berekstensi .pdf atau .docx dan tidak mengandung path.',
    );
  }

  const lower = filename.toLowerCase();
  const signature = buffer.subarray(0, 4);

  if (lower.endsWith('.pdf')) {
    if (!signature.equals(PDF_SIGNATURE)) {
      throw new ApiError(400, 'INVALID_FILE_TYPE', 'Format berkas bukan PDF yang valid.');
    }
    return {
      sha256: createHash('sha256').update(buffer).digest('hex'),
      size: buffer.length,
      mimeType: PDF_MIME,
      extension: '.pdf',
    };
  }

  // .docx (OOXML ZIP)
  if (
    !signature.equals(ZIP_SIGNATURE) ||
    !buffer.includes('[Content_Types].xml') ||
    !buffer.includes('word/')
  ) {
    throw new ApiError(400, 'INVALID_FILE_TYPE', 'Format berkas bukan DOCX yang valid.');
  }

  return {
    sha256: createHash('sha256').update(buffer).digest('hex'),
    size: buffer.length,
    mimeType: DOCX_MIME,
    extension: '.docx',
  };
}
