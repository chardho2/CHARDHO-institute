<?php
defined('ABSPATH') || exit;

/** Applicant/student document uploads. */
class Chardho_Api_Documents {
    private static function phone_matches(string $stored, string $supplied): bool {
        $a = preg_replace('/\D+/', '', $stored);
        $b = preg_replace('/\D+/', '', $supplied);
        if (!$a || !$b) {
            return false;
        }
        return $a === $b || (strlen($a) >= 10 && strlen($b) >= 10 && substr($a, -10) === substr($b, -10));
    }

    public static function session(WP_REST_Request $request) {
        Chardho_Auth::throttle('documents_session', 40);
        $body = Chardho_Rest::body($request);
        $reference = mb_strtoupper(Chardho_Rest::str($body, 'reference', 4, 64));
        $phone = Chardho_Rest::str($body, 'phone', 7, 20);
        $enrollment = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('enrollments') . ' WHERE id = %s',
            [$reference]
        );
        if (!$enrollment || !self::phone_matches($enrollment['phone'], $phone)) {
            throw Chardho_Error::not_found('No enrollment matches that reference and phone number');
        }
        $access = Chardho_Documents::issue_token($enrollment['id']);
        return Chardho_Rest::ok([
            'token' => $access['token'],
            'expiresAt' => $access['expiresAt'],
            'reference' => $enrollment['id'],
        ], 'Document session opened. Uploads are encrypted in transit and private to the admissions desk.');
    }

    public static function state(WP_REST_Request $request) {
        $enrollment = Chardho_Documents::authenticate($request);
        return Chardho_Rest::ok(Chardho_Documents::state($enrollment));
    }

    public static function upload(WP_REST_Request $request) {
        Chardho_Auth::throttle('documents_upload', 60);
        $enrollment = Chardho_Documents::authenticate($request);
        if ($enrollment['status'] === 'cancelled') {
            throw new Chardho_Error(409, 'enrollment_cancelled', 'This enrollment was cancelled. Contact the admissions desk.');
        }

        $type = trim((string) $request->get_header('x-document-type'));
        if (!in_array($type, Chardho_Documents::type_keys(), true)) {
            throw new Chardho_Error(422, 'validation_error', 'Choose ID proof, qualification certificate, marksheet or photo');
        }
        $info = Chardho_Documents::type_info($type);
        $bytes = $request->get_body();
        if (!is_string($bytes) || $bytes === '') {
            throw new Chardho_Error(400, 'empty_document', 'Choose a PDF, JPEG or PNG file to upload');
        }
        if (strlen($bytes) > Chardho_Documents::MAX_BYTES) {
            throw new Chardho_Error(413, 'payload_too_large', 'Each document must be 5 MB or smaller');
        }
        if ($type === 'photo' && substr($bytes, 0, 5) === '%PDF-') {
            throw new Chardho_Error(415, 'unsupported_document_type', 'A passport photo must be a JPEG or PNG image');
        }

        $saved = Chardho_Documents::save_upload($bytes);
        $existing = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('student_documents') . ' WHERE enrollment_id = %s AND doc_type = %s',
            [$enrollment['id'], $type]
        );
        if ($existing && $existing['status'] === 'verified') {
            Chardho_Documents::remove_file($saved['storageKey']);
            throw new Chardho_Error(409, 'document_locked', $info['label'] . ' is already verified. Contact the admissions desk if it needs to change.');
        }

        $now = Chardho_DB::now();
        $file_name = Chardho_Documents::sanitize_name((string) $request->get_header('x-file-name') ?: $type . '.' . $saved['extension']);
        if ($existing) {
            Chardho_DB::run(
                'UPDATE ' . Chardho_DB::table('student_documents') . '
                 SET original_name = %s, mime_type = %s, size_bytes = %d, sha256 = %s, storage_key = %s,
                     status = \'pending\', review_notes = NULL, reviewed_by = NULL, reviewed_at = NULL,
                     uploaded_at = %s, updated_at = %s
                 WHERE id = %s',
                [$file_name, $saved['mime'], $saved['sizeBytes'], $saved['sha256'], $saved['storageKey'], $now, $now, $existing['id']]
            );
            Chardho_Documents::remove_file($existing['storage_key']);
            $document_id = $existing['id'];
        } else {
            $document_id = 'DOC-' . wp_generate_uuid4();
            Chardho_DB::run(
                'INSERT INTO ' . Chardho_DB::table('student_documents') . '
                   (id, enrollment_id, doc_type, original_name, mime_type, size_bytes, sha256,
                    storage_key, status, uploaded_at, updated_at)
                 VALUES (%s, %s, %s, %s, %s, %d, %s, %s, \'pending\', %s, %s)',
                [$document_id, $enrollment['id'], $type, $file_name, $saved['mime'], $saved['sizeBytes'], $saved['sha256'], $saved['storageKey'], $now, $now]
            );
        }

        $row = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('student_documents') . ' WHERE id = %s',
            [$document_id]
        );
        $payload = Chardho_Documents::state($enrollment);
        $payload['document'] = Chardho_Documents::serialize($row);
        return Chardho_Rest::ok(
            $payload,
            $info['label'] . ' uploaded. The admissions desk will review it — you can replace it until it is verified.',
            201
        );
    }

    private static function owned(WP_REST_Request $request, array $enrollment): array {
        $row = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('student_documents') . ' WHERE id = %s AND enrollment_id = %s',
            [(string) $request->get_param('id'), $enrollment['id']]
        );
        if (!$row) {
            throw Chardho_Error::not_found('Document not found');
        }
        return $row;
    }

    public static function file(WP_REST_Request $request) {
        $enrollment = Chardho_Documents::authenticate($request);
        $row = self::owned($request, $enrollment);
        $file = Chardho_Documents::read_file($row['storage_key']);
        Chardho_Rest::stream($file['path'], $row['mime_type'], $row['original_name']);
    }

    public static function remove(WP_REST_Request $request) {
        Chardho_Auth::throttle('documents_upload', 60);
        $enrollment = Chardho_Documents::authenticate($request);
        $row = self::owned($request, $enrollment);
        if ($row['status'] === 'verified') {
            throw new Chardho_Error(409, 'document_locked', 'Verified documents cannot be removed online. Contact the admissions desk.');
        }
        Chardho_Documents::remove_file($row['storage_key']);
        Chardho_DB::run('DELETE FROM ' . Chardho_DB::table('student_documents') . ' WHERE id = %s', [$row['id']]);
        return Chardho_Rest::ok(
            Chardho_Documents::state($enrollment),
            'Document removed. You can upload a replacement at any time.'
        );
    }
}
