<?php
defined('ABSPATH') || exit;

/**
 * Private admission-document store.
 *
 * Files live in uploads/chardho-documents behind a deny-all .htaccess and are
 * only ever streamed through an authenticated REST route. Applicants can use a
 * signed, single-enrollment token that expires after seven days; students can
 * use their normal portal session.
 */
class Chardho_Documents {
    public const MAX_BYTES = 5242880;

    public static function types(): array {
        return [
            [
                'type' => 'id_proof',
                'label' => 'Government photo ID',
                'description' => 'Aadhaar, passport, driving licence, PAN or voter ID. Mask any number you do not want stored.',
                'required' => true,
                'accept' => 'application/pdf,image/jpeg,image/png',
            ],
            [
                'type' => 'qualification_certificate',
                'label' => 'Highest qualification certificate',
                'description' => 'Degree, diploma, intermediate or 10th certificate — or a provisional/consolidated marksheet.',
                'required' => true,
                'accept' => 'application/pdf,image/jpeg,image/png',
            ],
            [
                'type' => 'marksheet',
                'label' => 'Latest marksheet (optional)',
                'description' => 'Final-year or latest semester marksheet, useful when the certificate is pending.',
                'required' => false,
                'accept' => 'application/pdf,image/jpeg,image/png',
            ],
            [
                'type' => 'photo',
                'label' => 'Passport photo (optional)',
                'description' => 'A recent passport-size photograph for the campus ID card.',
                'required' => false,
                'accept' => 'image/jpeg,image/png',
            ],
        ];
    }

    public static function type_keys(): array {
        return array_column(self::types(), 'type');
    }

    public static function required_types(): array {
        return array_values(array_map(
            static fn($type) => $type['type'],
            array_filter(self::types(), static fn($type) => $type['required'])
        ));
    }

    public static function type_info(string $type): ?array {
        foreach (self::types() as $entry) {
            if ($entry['type'] === $type) {
                return $entry;
            }
        }
        return null;
    }

    public static function dir(): string {
        $uploads = wp_upload_dir(null, false);
        $dir = trailingslashit($uploads['basedir']) . 'chardho-documents';
        if (!is_dir($dir)) {
            wp_mkdir_p($dir);
            @file_put_contents($dir . '/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nOrder deny,allow\nDeny from all\n</IfModule>\n");
            @file_put_contents($dir . '/index.php', "<?php\n// Silence is golden.\n");
            @file_put_contents($dir . '/web.config', "<?xml version=\"1.0\"?>\n<configuration><system.webServer><authorization><deny users=\"*\" /></authorization></system.webServer></configuration>\n");
        }
        return $dir;
    }

    public static function storage_path(string $key): string {
        $key = basename($key);
        if (!preg_match('/^[0-9a-f-]{36}\.(pdf|jpg|png)$/', $key)) {
            throw Chardho_Error::not_found('Document file not found');
        }
        return self::dir() . '/' . $key;
    }

    public static function save_upload(string $bytes): array {
        $detected = self::detect($bytes);
        if (!$detected) {
            throw new Chardho_Error(415, 'unsupported_document_type', 'Upload a PDF, JPEG or PNG file');
        }
        if (strlen($bytes) > self::MAX_BYTES) {
            throw new Chardho_Error(413, 'payload_too_large', 'Each document must be 5 MB or smaller');
        }
        $key = wp_generate_uuid4() . '.' . $detected['extension'];
        $path = self::storage_path($key);
        if (file_put_contents($path, $bytes, LOCK_EX) === false) {
            throw new Chardho_Error(500, 'storage_failed', 'The campus could not store that file. Try again.');
        }
        @chmod($path, 0600);
        return [
            'storageKey' => $key,
            'mime' => $detected['mime'],
            'extension' => $detected['extension'],
            'sizeBytes' => strlen($bytes),
            'sha256' => hash('sha256', $bytes),
        ];
    }

    public static function remove_file(string $key): void {
        try {
            $path = self::storage_path($key);
            if (is_file($path)) {
                @unlink($path);
            }
        } catch (Throwable $error) {
            /* metadata still gets removed; a missing file is not fatal */
        }
    }

    public static function read_file(string $key): array {
        $path = self::storage_path($key);
        $real = realpath($path);
        $root = realpath(self::dir());
        if (!$real || !$root || strpos($real, $root . DIRECTORY_SEPARATOR) !== 0 || !is_file($real)) {
            throw Chardho_Error::not_found('Document file is no longer available');
        }
        return ['path' => $real, 'sizeBytes' => (int) filesize($real)];
    }

    /** Detect the real type from bytes — never trust the browser MIME. */
    public static function detect(string $bytes): ?array {
        if (strlen($bytes) < 5) {
            return null;
        }
        if (substr($bytes, 0, 5) === '%PDF-') {
            return ['mime' => 'application/pdf', 'extension' => 'pdf'];
        }
        if (strlen($bytes) >= 3 && ord($bytes[0]) === 0xff && ord($bytes[1]) === 0xd8 && ord($bytes[2]) === 0xff) {
            return ['mime' => 'image/jpeg', 'extension' => 'jpg'];
        }
        if (substr($bytes, 0, 8) === "\x89PNG\r\n\x1a\n") {
            return ['mime' => 'image/png', 'extension' => 'png'];
        }
        return null;
    }

    public static function sanitize_name(string $raw): string {
        $name = rawurldecode($raw);
        $name = basename($name);
        $name = preg_replace('/[\x00-\x1f\x7f]/', '', $name);
        $name = trim((string) $name);
        return $name !== '' ? mb_substr($name, 0, 160) : 'document';
    }

    // ---------------------------------------------------------- Scoped token
    private static function secret(): string {
        return wp_salt('auth') . '|chardho-documents';
    }

    public static function issue_token(string $enrollment_id): array {
        $payload = self::b64(json_encode([
            'e' => $enrollment_id,
            'p' => 'documents',
            'exp' => time() + 7 * DAY_IN_SECONDS,
        ]));
        $token = $payload . '.' . self::b64(hash_hmac('sha256', $payload, self::secret(), true));
        return [
            'token' => $token,
            'expiresAt' => gmdate('Y-m-d\TH:i:s.000\Z', time() + 7 * DAY_IN_SECONDS),
        ];
    }

    public static function verify_token(string $token): ?string {
        $parts = explode('.', $token);
        if (count($parts) !== 2) {
            return null;
        }
        $expected = self::b64(hash_hmac('sha256', $parts[0], self::secret(), true));
        if (!hash_equals($expected, $parts[1])) {
            return null;
        }
        $json = base64_decode(strtr($parts[0], '-_', '+/'), true);
        $payload = $json ? json_decode($json, true) : null;
        if (!is_array($payload) || ($payload['p'] ?? '') !== 'documents' || empty($payload['e'])) {
            return null;
        }
        if ((int) ($payload['exp'] ?? 0) <= time()) {
            return null;
        }
        return (string) $payload['e'];
    }

    private static function b64(string $bytes): string {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }

    /** Resolve the enrollment this request may touch. */
    public static function resolve_enrollment(?WP_REST_Request $request = null) {
        if (!empty($GLOBALS['chardho_doc_enrollment'])) {
            return $GLOBALS['chardho_doc_enrollment'];
        }

        $user_id = get_current_user_id();
        if (!$user_id) {
            throw Chardho_Error::unauthorized('Provide a document access token or sign in');
        }
        if (Chardho_Auth::role_of($user_id) !== 'student') {
            throw Chardho_Error::forbidden('Document uploads are for students and applicants');
        }

        $requested = $request ? ($request->get_param('enrollmentId') ?: $request->get_header('x-enrollment-id')) : null;
        if ($requested) {
            $row = Chardho_DB::get(
                'SELECT * FROM ' . Chardho_DB::table('enrollments') . ' WHERE id = %s AND user_id = %d',
                [(string) $requested, $user_id]
            );
            if (!$row) {
                throw Chardho_Error::not_found('No enrollment matches this student');
            }
            return $row;
        }

        $latest = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('enrollments') . ' WHERE user_id = %d ORDER BY created_at DESC LIMIT 1',
            [$user_id]
        );
        if (!$latest) {
            throw Chardho_Error::not_found('No enrollment is linked to this student account yet');
        }
        return $latest;
    }

    /**
     * Accept a scoped document token OR a student session. Returns the
     * enrollment row on success and throws a typed error otherwise.
     */
    public static function authenticate(?WP_REST_Request $request = null) {
        $token = Chardho_Auth::bearer_token();
        if ($token) {
            $enrollment_id = self::verify_token($token);
            if ($enrollment_id) {
                $row = Chardho_DB::get(
                    'SELECT * FROM ' . Chardho_DB::table('enrollments') . ' WHERE id = %s',
                    [$enrollment_id]
                );
                if (!$row) {
                    throw Chardho_Error::unauthorized('That document link is no longer valid');
                }
                $GLOBALS['chardho_doc_enrollment'] = $row;
                return $row;
            }
        }

        if (!get_current_user_id()) {
            throw Chardho_Error::unauthorized('That document link or session has expired');
        }
        if (($GLOBALS['chardho_auth_via'] ?? '') !== 'token') {
            throw Chardho_Error::unauthorized('Sign in to the portal with your campus account');
        }
        if (!Chardho_Auth::is_active((int) get_current_user_id())) {
            throw Chardho_Error::unauthorized('Account not found or disabled');
        }
        return self::resolve_enrollment($request);
    }

    public static function state(array $enrollment): array {
        $rows = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('student_documents') . ' WHERE enrollment_id = %s ORDER BY uploaded_at DESC',
            [$enrollment['id']]
        );
        $documents = array_map([__CLASS__, 'serialize'], $rows);
        $payload = Chardho_Serializer::enrollment($enrollment);
        unset($payload['phone'], $payload['email']);
        return [
            'enrollment' => $payload,
            'documents' => $documents,
            'summary' => self::summary($documents),
            'types' => self::types(),
            'maxBytes' => self::MAX_BYTES,
        ];
    }

    public static function summary(array $documents): array {
        $by_type = [];
        foreach ($documents as $document) {
            $by_type[$document['type']] = $document;
        }
        $required = [];
        foreach (self::required_types() as $type) {
            $document = $by_type[$type] ?? null;
            $required[] = [
                'type' => $type,
                'label' => self::type_info($type)['label'],
                'uploaded' => (bool) $document,
                'status' => $document['status'] ?? 'missing',
                'reviewNotes' => $document['reviewNotes'] ?? null,
            ];
        }
        $verified = count(array_filter($required, static fn($entry) => $entry['status'] === 'verified'));
        $rejected = count(array_filter($required, static fn($entry) => $entry['status'] === 'rejected')) > 0;

        $status = 'not_started';
        if ($verified === count($required)) {
            $status = 'verified';
        } elseif ($rejected) {
            $status = 'action_required';
        } elseif (count($documents) > 0) {
            $status = 'pending';
        }

        return [
            'status' => $status,
            'verifiedCount' => $verified,
            'requiredCount' => count($required),
            'uploadedCount' => count($documents),
            'required' => $required,
        ];
    }

    public static function serialize(?array $row): ?array {
        if (!$row) {
            return null;
        }
        return [
            'id' => $row['id'],
            'enrollmentId' => $row['enrollment_id'],
            'type' => $row['doc_type'],
            'typeLabel' => self::type_info($row['doc_type'])['label'] ?? $row['doc_type'],
            'originalName' => $row['original_name'],
            'mimeType' => $row['mime_type'],
            'sizeBytes' => (int) $row['size_bytes'],
            'status' => $row['status'],
            'reviewNotes' => $row['review_notes'] ?: null,
            'reviewedAt' => $row['reviewed_at'] ?: null,
            'uploadedAt' => $row['uploaded_at'],
            'updatedAt' => $row['updated_at'],
            'studentName' => $row['student_name'] ?? null,
            'enrollmentReference' => $row['enrollment_reference'] ?? $row['enrollment_id'],
            'courseTitle' => $row['course_title'] ?? null,
            'qualificationLevel' => $row['qualification_level'] ?? null,
            'qualificationInstitution' => $row['qualification_institution'] ?? null,
            'qualificationYear' => isset($row['qualification_year']) ? (int) $row['qualification_year'] : null,
        ];
    }
}
