import { createHash, randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, resolve, sep } from 'node:path';
import config from '../config.js';
import { ApiError } from './errors.js';

export const DOCUMENT_TYPES = Object.freeze([
  {
    type: 'id_proof',
    label: 'Government photo ID',
    description: 'Aadhaar, passport, driving licence, PAN or voter ID. Mask any number you do not want stored.',
    required: true,
    accept: 'application/pdf,image/jpeg,image/png',
  },
  {
    type: 'qualification_certificate',
    label: 'Highest qualification certificate',
    description: 'Degree, diploma, intermediate or 10th certificate — or a provisional/consolidated marksheet.',
    required: true,
    accept: 'application/pdf,image/jpeg,image/png',
  },
  {
    type: 'marksheet',
    label: 'Latest marksheet (optional)',
    description: 'Final-year or latest semester marksheet, useful when the certificate is pending.',
    required: false,
    accept: 'application/pdf,image/jpeg,image/png',
  },
  {
    type: 'photo',
    label: 'Passport photo (optional)',
    description: 'A recent passport-size photograph for the campus ID card.',
    required: false,
    accept: 'image/jpeg,image/png',
  },
]);

export const REQUIRED_DOCUMENT_TYPES = DOCUMENT_TYPES.filter((entry) => entry.required).map((entry) => entry.type);
export const DOCUMENT_TYPE_KEYS = DOCUMENT_TYPES.map((entry) => entry.type);
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

const STORAGE_KEY = /^[0-9a-f-]{36}\.(pdf|jpg|png)$/;

export function documentTypeInfo(type) {
  return DOCUMENT_TYPES.find((entry) => entry.type === type) || null;
}

export function sanitizeOriginalName(raw) {
  let name = String(raw || 'document');
  try {
    name = decodeURIComponent(name);
  } catch {
    /* keep the raw value */
  }
  name = basename(name).replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (name || 'document').slice(0, 160);
}

/** Detect the real file type from the bytes — never trust the browser MIME. */
export function detectDocumentType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return null;
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mime: 'application/pdf', extension: 'pdf' };
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', extension: 'jpg' };
  }
  if (
    buffer.length >= 8
    && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
    && buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', extension: 'png' };
  }
  return null;
}

function ensureDocumentsDir() {
  mkdirSync(config.documentsDir, { recursive: true, mode: 0o700 });
}

export function documentPath(storageKey) {
  if (!STORAGE_KEY.test(String(storageKey || ''))) {
    throw ApiError.notFound('Document file not found');
  }
  const path = resolve(config.documentsDir, storageKey);
  if (!path.startsWith(`${resolve(config.documentsDir)}${sep}`)) {
    throw ApiError.notFound('Document file not found');
  }
  return path;
}

export function saveDocumentBuffer(buffer) {
  const detected = detectDocumentType(buffer);
  if (!detected) {
    throw new ApiError(415, 'unsupported_document_type', 'Upload a PDF, JPEG or PNG file');
  }
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    throw new ApiError(413, 'payload_too_large', 'Each document must be 5 MB or smaller');
  }
  ensureDocumentsDir();
  const key = `${randomUUID()}.${detected.extension}`;
  writeFileSync(documentPath(key), buffer, { mode: 0o600 });
  return {
    storageKey: key,
    mime: detected.mime,
    extension: detected.extension,
    sizeBytes: buffer.length,
    sha256: createHash('sha256').update(buffer).digest('hex'),
  };
}

export function removeDocumentFile(storageKey) {
  try {
    const path = documentPath(storageKey);
    if (existsSync(path)) unlinkSync(path);
  } catch {
    /* the metadata row is still removed; a missing file is not fatal */
  }
}

export function readDocumentFile(storageKey) {
  const path = documentPath(storageKey);
  if (!existsSync(path)) throw ApiError.notFound('Document file is no longer available');
  return { path, sizeBytes: statSync(path).size };
}

export function serializeDocument(row) {
  return {
    id: row.id,
    enrollmentId: row.enrollment_id,
    type: row.doc_type,
    typeLabel: documentTypeInfo(row.doc_type)?.label || row.doc_type,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    status: row.status,
    reviewNotes: row.review_notes ?? null,
    reviewedAt: row.reviewed_at ?? null,
    uploadedAt: row.uploaded_at,
    updatedAt: row.updated_at,
    studentName: row.student_name ?? null,
    enrollmentReference: row.enrollment_reference ?? row.enrollment_id ?? null,
    courseTitle: row.course_title ?? null,
    qualificationLevel: row.qualification_level ?? null,
    qualificationInstitution: row.qualification_institution ?? null,
    qualificationYear: row.qualification_year ?? null,
  };
}

export function documentSummary(documents) {
  const byType = new Map(documents.map((document) => [document.type, document]));
  const required = REQUIRED_DOCUMENT_TYPES.map((type) => {
    const document = byType.get(type);
    return {
      type,
      label: documentTypeInfo(type).label,
      uploaded: Boolean(document),
      status: document?.status ?? 'missing',
      reviewNotes: document?.reviewNotes ?? null,
    };
  });
  const verifiedCount = required.filter((entry) => entry.status === 'verified').length;
  const rejected = required.some((entry) => entry.status === 'rejected');
  const uploadedCount = documents.length;

  let status = 'not_started';
  if (verifiedCount === REQUIRED_DOCUMENT_TYPES.length) status = 'verified';
  else if (rejected) status = 'action_required';
  else if (uploadedCount > 0) status = 'pending';

  return {
    status,
    verifiedCount,
    requiredCount: REQUIRED_DOCUMENT_TYPES.length,
    uploadedCount,
    required,
  };
}

export function serializeQualification(enrollment) {
  return {
    level: enrollment.qualification_level ?? null,
    institution: enrollment.qualification_institution ?? null,
    year: enrollment.qualification_year ?? null,
  };
}

export default {
  DOCUMENT_TYPES,
  REQUIRED_DOCUMENT_TYPES,
  MAX_DOCUMENT_BYTES,
  detectDocumentType,
  saveDocumentBuffer,
  removeDocumentFile,
  readDocumentFile,
  serializeDocument,
  documentSummary,
};
