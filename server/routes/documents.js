import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import express from 'express';
import { z } from 'zod';
import { all, get, run, transaction } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { writeLimiter, verifyLimiter } from '../middleware/rate-limit.js';
import { authenticateDocuments, resolveDocumentEnrollment } from '../middleware/document-auth.js';
import {
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_KEYS,
  MAX_DOCUMENT_BYTES,
  documentSummary,
  documentTypeInfo,
  readDocumentFile,
  removeDocumentFile,
  sanitizeOriginalName,
  saveDocumentBuffer,
  serializeDocument,
} from '../lib/documents.js';
import { serializeEnrollment } from '../lib/serialize.js';
import { issueDocumentToken } from '../lib/tokens.js';

const router = Router();

const accessSchema = z.object({
  reference: z.string().trim().min(4).max(64),
  phone: z.string().trim().min(7).max(20),
});

function phoneMatches(stored, supplied) {
  const digits = (value) => String(value || '').replace(/\D/g, '');
  const a = digits(stored);
  const b = digits(supplied);
  if (!a || !b) return false;
  return a === b || (a.length >= 10 && b.length >= 10 && a.slice(-10) === b.slice(-10));
}

function enrollmentPayload(enrollment) {
  return {
    ...serializeEnrollment(enrollment),
    phone: undefined,
    email: undefined,
  };
}

function documentsFor(enrollmentId) {
  return all(
    'SELECT * FROM student_documents WHERE enrollment_id = ? ORDER BY uploaded_at DESC',
    enrollmentId,
  );
}

function statePayload(enrollment) {
  const documents = documentsFor(enrollment.id).map(serializeDocument);
  return {
    enrollment: enrollmentPayload(enrollment),
    documents,
    summary: documentSummary(documents),
    types: DOCUMENT_TYPES,
    maxBytes: MAX_DOCUMENT_BYTES,
  };
}

/**
 * Public applicants can recover their upload session with the reference printed
 * on the enrollment confirmation plus the phone number used for it.
 */
router.post(
  '/session',
  verifyLimiter,
  validate({ body: accessSchema }),
  (req, res) => {
    const reference = req.body.reference.trim().toUpperCase();
    const enrollment = get('SELECT * FROM enrollments WHERE id = ?', reference);
    if (!enrollment || !phoneMatches(enrollment.phone, req.body.phone)) {
      throw ApiError.notFound('No enrollment matches that reference and phone number');
    }
    const access = issueDocumentToken(enrollment.id);
    res.json({
      data: {
        token: access.token,
        expiresAt: access.expiresAt,
        reference: enrollment.id,
      },
      message: 'Document session opened. Uploads are encrypted in transit and private to the admissions desk.',
    });
  },
);

router.use(authenticateDocuments);

// Applicant/student view: status checklist + files.
router.get('/', (req, res) => {
  const enrollment = resolveDocumentEnrollment(req);
  res.json({ data: statePayload(enrollment) });
});

// Upload one file. The body is the raw file, so multipart parsing is not needed.
router.post(
  '/',
  writeLimiter,
  express.raw({ type: () => true, limit: MAX_DOCUMENT_BYTES }),
  (req, res) => {
    const enrollment = resolveDocumentEnrollment(req);
    if (enrollment.status === 'cancelled') {
      throw new ApiError(409, 'enrollment_cancelled', 'This enrollment was cancelled. Contact the admissions desk.');
    }

    const type = String(req.get('x-document-type') || '').trim();
    if (!DOCUMENT_TYPE_KEYS.includes(type)) {
      throw new ApiError(422, 'validation_error', 'Choose ID proof, qualification certificate, marksheet or photo');
    }
    const info = documentTypeInfo(type);
    const buffer = req.body;
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new ApiError(400, 'empty_document', 'Choose a PDF, JPEG or PNG file to upload');
    }
    if (type === 'photo' && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
      throw new ApiError(415, 'unsupported_document_type', 'A passport photo must be a JPEG or PNG image');
    }

    const saved = saveDocumentBuffer(buffer);
    const existing = get(
      'SELECT * FROM student_documents WHERE enrollment_id = ? AND doc_type = ?',
      enrollment.id,
      type,
    );
    if (existing?.status === 'verified') {
      removeDocumentFile(saved.storageKey);
      throw new ApiError(
        409,
        'document_locked',
        `${info.label} is already verified. Contact the admissions desk if it needs to change.`,
      );
    }

    const now = new Date().toISOString();
    const originalName = sanitizeOriginalName(req.get('x-file-name') || `${type}.${saved.extension}`);
    let documentId;
    try {
      documentId = transaction(() => {
        if (existing) {
          run(
            `UPDATE student_documents
             SET original_name = ?, mime_type = ?, size_bytes = ?, sha256 = ?, storage_key = ?,
                 status = 'pending', review_notes = NULL, reviewed_by = NULL, reviewed_at = NULL,
                 uploaded_at = ?, updated_at = ?
             WHERE id = ?`,
            originalName,
            saved.mime,
            saved.sizeBytes,
            saved.sha256,
            saved.storageKey,
            now,
            now,
            existing.id,
          );
          return existing.id;
        }
        const id = `DOC-${randomUUID()}`;
        run(
          `INSERT INTO student_documents
             (id, enrollment_id, doc_type, original_name, mime_type, size_bytes, sha256,
              storage_key, status, uploaded_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
          id,
          enrollment.id,
          type,
          originalName,
          saved.mime,
          saved.sizeBytes,
          saved.sha256,
          saved.storageKey,
          now,
          now,
        );
        return id;
      });
    } catch (err) {
      removeDocumentFile(saved.storageKey);
      throw err;
    }
    if (existing) removeDocumentFile(existing.storage_key);

    const row = get('SELECT * FROM student_documents WHERE id = ?', documentId);
    res.status(201).json({
      data: {
        document: serializeDocument(row),
        ...statePayload(enrollment),
      },
      message: `${info.label} uploaded. The admissions desk will review it — you can replace it until it is verified.`,
    });
  },
);

function ownedDocument(req) {
  const enrollment = resolveDocumentEnrollment(req);
  const row = get(
    'SELECT * FROM student_documents WHERE id = ? AND enrollment_id = ?',
    req.params.id,
    enrollment.id,
  );
  if (!row) throw ApiError.notFound('Document not found');
  return row;
}

router.get('/:id/file', (req, res) => {
  const row = ownedDocument(req);
  const file = readDocumentFile(row.storage_key);
  const asciiName = row.original_name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('Content-Disposition', `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(row.original_name)}`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(file.path);
});

router.delete('/:id', writeLimiter, (req, res) => {
  const row = ownedDocument(req);
  if (row.status === 'verified') {
    throw new ApiError(409, 'document_locked', 'Verified documents cannot be removed online. Contact the admissions desk.');
  }
  removeDocumentFile(row.storage_key);
  run('DELETE FROM student_documents WHERE id = ?', row.id);
  res.json({
    data: statePayload(resolveDocumentEnrollment(req)),
    message: 'Document removed. You can upload a replacement at any time.',
  });
});

export default router;
