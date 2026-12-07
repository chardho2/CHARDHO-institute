<?php
defined('ABSPATH') || exit;

/**
 * REST surface. Every React request goes to /wp-json/chardho/v1/api/... which
 * keeps the original /api contract (paths, envelopes, status codes) intact.
 */
class Chardho_Rest {
    public const NS = 'chardho/v1';

    public static function register(): void {
        $routes = [
            // Auth
            ['POST', '/api/auth/access-request', ['Chardho_Access_Requests', 'submit']],
            ['POST', '/api/auth/google/access-request', ['Chardho_Access_Requests', 'submit_google']],
            ['POST', '/api/auth/login', ['Chardho_Api_Auth', 'login']],
            ['POST', '/api/auth/otp/request', ['Chardho_Api_Auth', 'otp_request']],
            ['POST', '/api/auth/otp/verify', ['Chardho_Api_Auth', 'otp_verify']],
            ['GET', '/api/auth/google/config', ['Chardho_Api_Auth', 'google_config']],
            ['POST', '/api/auth/google', ['Chardho_Api_Auth', 'google_login']],
            ['GET', '/api/auth/me', ['Chardho_Api_Auth', 'me'], 'any'],
            ['POST', '/api/auth/logout', ['Chardho_Api_Auth', 'logout'], 'any'],

            // Public
            ['GET', '/api/legal', ['Chardho_Api_Public', 'legal']],
            ['GET', '/api/courses', ['Chardho_Api_Public', 'courses']],
            ['GET', '/api/courses/(?P<id>[A-Za-z0-9-]+)', ['Chardho_Api_Public', 'course']],
            ['GET', '/api/timetable', ['Chardho_Api_Public', 'timetable']],
            ['GET', '/api/faculty', ['Chardho_Api_Public', 'faculty']],
            ['GET', '/api/announcements', ['Chardho_Api_Public', 'announcements']],
            ['POST', '/api/enrollments', ['Chardho_Api_Public', 'enroll']],
            ['POST', '/api/contact', ['Chardho_Api_Public', 'contact']],
            ['POST', '/api/certificates/verify', ['Chardho_Api_Public', 'verify_post']],
            ['GET', '/api/certificates/(?P<credentialId>[^/]+)/qr', ['Chardho_Api_Public', 'qr']],
            ['GET', '/api/certificates/(?P<credentialId>[^/]+)', ['Chardho_Api_Public', 'verify']],

            // Guidance
            ['POST', '/api/guidance/recommend', ['Chardho_Api_Public', 'recommend']],
            ['POST', '/api/guidance/ask', ['Chardho_Api_Public', 'ask']],
            ['POST', '/api/guidance/leads', ['Chardho_Api_Public', 'lead']],

            // Student
            ['GET', '/api/student/dashboard', ['Chardho_Api_Student', 'dashboard'], 'student'],
            ['GET', '/api/student/attendance', ['Chardho_Api_Student', 'attendance'], 'student'],
            ['GET', '/api/student/timetable', ['Chardho_Api_Student', 'timetable'], 'student'],
            ['GET', '/api/student/enrollments', ['Chardho_Api_Student', 'enrollments'], 'student'],
            ['GET', '/api/student/certificates', ['Chardho_Api_Student', 'certificates'], 'student'],
            ['GET', '/api/student/notes', ['Chardho_Api_Student', 'notes'], 'student'],
            ['POST', '/api/student/certificates', ['Chardho_Api_Student', 'issue_certificate'], 'student'],

            // Faculty
            ['GET', '/api/faculty/profile', ['Chardho_Api_Faculty', 'profile'], 'faculty'],
            ['GET', '/api/faculty/timetable', ['Chardho_Api_Faculty', 'timetable'], 'faculty'],
            ['GET', '/api/faculty/summary', ['Chardho_Api_Faculty', 'summary'], 'faculty'],
            ['GET', '/api/faculty/notes', ['Chardho_Api_Faculty', 'notes'], 'faculty'],
            ['POST', '/api/faculty/notes', ['Chardho_Api_Faculty', 'create_note'], 'faculty'],
            ['DELETE', '/api/faculty/notes/(?P<id>[^/]+)', ['Chardho_Api_Faculty', 'delete_note'], 'faculty'],
            ['GET', '/api/faculty/attendance', ['Chardho_Api_Faculty', 'attendance'], 'faculty'],
            ['POST', '/api/faculty/attendance', ['Chardho_Api_Faculty', 'save_attendance'], 'faculty'],
            ['GET', '/api/faculty/students', ['Chardho_Api_Faculty', 'students'], 'faculty'],

            // Admin
            ['GET', '/api/admin/access-requests', ['Chardho_Access_Requests', 'list_pending'], 'admin'],
            ['POST', '/api/admin/access-requests/(?P<id>\d+)', ['Chardho_Access_Requests', 'review'], 'admin'],
            ['GET', '/api/admin/summary', ['Chardho_Api_Admin', 'summary'], 'admin'],
            ['GET', '/api/admin/database', ['Chardho_Api_Admin', 'database'], 'admin'],
            ['GET', '/api/admin/guidance', ['Chardho_Api_Admin', 'guidance'], 'admin'],
            ['PATCH', '/api/admin/guidance/(?P<id>[^/]+)', ['Chardho_Api_Admin', 'update_guidance'], 'admin'],
            ['GET', '/api/admin/enrollments', ['Chardho_Api_Admin', 'enrollments'], 'admin'],
            ['PATCH', '/api/admin/enrollments/(?P<id>[^/]+)', ['Chardho_Api_Admin', 'update_enrollment'], 'admin'],
            ['GET', '/api/admin/enquiries', ['Chardho_Api_Admin', 'enquiries'], 'admin'],
            ['PATCH', '/api/admin/enquiries/(?P<id>[^/]+)', ['Chardho_Api_Admin', 'update_enquiry'], 'admin'],
            ['GET', '/api/admin/attendance/summary', ['Chardho_Api_Admin', 'attendance_summary'], 'admin'],
            ['GET', '/api/admin/attendance', ['Chardho_Api_Admin', 'attendance'], 'admin'],
            ['POST', '/api/admin/attendance', ['Chardho_Api_Admin', 'save_attendance'], 'admin'],
            ['GET', '/api/admin/timetable', ['Chardho_Api_Admin', 'timetable'], 'admin'],
            ['POST', '/api/admin/timetable', ['Chardho_Api_Admin', 'create_class'], 'admin'],
            ['PATCH', '/api/admin/timetable/(?P<id>[^/]+)', ['Chardho_Api_Admin', 'update_class'], 'admin'],
            ['DELETE', '/api/admin/timetable/(?P<id>[^/]+)', ['Chardho_Api_Admin', 'delete_class'], 'admin'],
            ['GET', '/api/admin/documents', ['Chardho_Api_Admin', 'documents'], 'admin'],
            ['GET', '/api/admin/documents/(?P<id>[^/]+)/file', ['Chardho_Api_Admin', 'document_file'], 'admin'],
            ['PATCH', '/api/admin/documents/(?P<id>[^/]+)', ['Chardho_Api_Admin', 'review_document'], 'admin'],
            ['GET', '/api/admin/courses', ['Chardho_Api_Admin', 'courses'], 'admin'],
            ['POST', '/api/admin/courses', ['Chardho_Api_Admin', 'create_course'], 'admin'],
            ['PATCH', '/api/admin/courses/(?P<id>[^/]+)', ['Chardho_Api_Admin', 'update_course'], 'admin'],
            ['DELETE', '/api/admin/courses/(?P<id>[^/]+)', ['Chardho_Api_Admin', 'archive_course'], 'admin'],
            ['GET', '/api/admin/announcements', ['Chardho_Api_Admin', 'announcements'], 'admin'],
            ['POST', '/api/admin/announcements', ['Chardho_Api_Admin', 'create_announcement'], 'admin'],
            ['DELETE', '/api/admin/announcements/(?P<id>[^/]+)', ['Chardho_Api_Admin', 'archive_announcement'], 'admin'],
            ['GET', '/api/admin/certificates', ['Chardho_Api_Admin', 'certificates'], 'admin'],
            ['POST', '/api/admin/certificates', ['Chardho_Api_Admin', 'issue_certificate'], 'admin'],
            ['PATCH', '/api/admin/certificates/(?P<id>[^/]+)/revoke', ['Chardho_Api_Admin', 'revoke_certificate'], 'admin'],
            ['GET', '/api/admin/users', ['Chardho_Api_Admin', 'users'], 'admin'],
            ['POST', '/api/admin/users', ['Chardho_Api_Admin', 'create_user'], 'admin'],
            ['PATCH', '/api/admin/users/(?P<id>[^/]+)', ['Chardho_Api_Admin', 'update_user'], 'admin'],

            // Applicant documents (token or student session enforced in callback)
            ['POST', '/api/documents/session', ['Chardho_Api_Documents', 'session']],
            ['GET', '/api/documents', ['Chardho_Api_Documents', 'state']],
            ['POST', '/api/documents', ['Chardho_Api_Documents', 'upload']],
            ['GET', '/api/documents/(?P<id>[^/]+)/file', ['Chardho_Api_Documents', 'file']],
            ['DELETE', '/api/documents/(?P<id>[^/]+)', ['Chardho_Api_Documents', 'remove']],
        ];

        foreach ($routes as $route) {
            [$method, $path, $callback] = $route;
            $role = $route[3] ?? null;
            register_rest_route(self::NS, $path, [
                'methods' => $method,
                'callback' => static function (WP_REST_Request $request) use ($callback, $role) {
                    try {
                        if ($role !== null) {
                            Chardho_Auth::require($role === 'any' ? null : $role);
                        }
                        return call_user_func($callback, $request);
                    } catch (Chardho_Error $error) {
                        return self::error($error->error_code, $error->getMessage(), $error->status, $error->details);
                    } catch (Throwable $error) {
                        error_log('[chardho] ' . $error->getMessage() . ' in ' . $error->getFile() . ':' . $error->getLine());
                        return self::error('server_error', 'The campus server could not complete that request.', 500);
                    }
                },
                'permission_callback' => '__return_true',
            ]);
        }
    }

    public static function ok($data, ?string $message = null, int $status = 200, ?array $meta = null): WP_REST_Response {
        $body = ['data' => $data];
        if ($message !== null) {
            $body['message'] = $message;
        }
        if ($meta !== null) {
            $body['meta'] = $meta;
        }
        $response = new WP_REST_Response($body, $status);
        $response->header('Cache-Control', 'no-store');
        return $response;
    }

    public static function error(string $code, string $message, int $status, $details = null): WP_REST_Response {
        $error = ['code' => $code, 'message' => $message];
        if ($details !== null) {
            $error['details'] = $details;
        }
        $response = new WP_REST_Response(['error' => $error], $status);
        $response->header('Cache-Control', 'no-store');
        return $response;
    }

    public static function normalize_error($response, $server, $request) {
        if (!$response instanceof WP_Error) {
            return $response;
        }
        if (strpos($request->get_route(), '/' . self::NS . '/') !== 0) {
            return $response;
        }
        $data = $response->get_error_data();
        $status = is_array($data) && isset($data['status']) ? (int) $data['status'] : 400;
        return self::error($response->get_error_code(), wp_strip_all_tags($response->get_error_message()), $status);
    }

    // -------------------------------------------------------------- Inputs
    public static function body(WP_REST_Request $request): array {
        $json = $request->get_json_params();
        if (is_array($json)) {
            return $json;
        }
        $params = $request->get_body_params();
        return is_array($params) ? $params : [];
    }

    public static function str(array $input, string $key, int $min = 1, int $max = 255, bool $required = true): ?string {
        $value = isset($input[$key]) ? trim((string) $input[$key]) : '';
        if ($value === '') {
            if ($required) {
                throw Chardho_Error::unprocessable(ucfirst(str_replace('_', ' ', $key)) . ' is required');
            }
            return null;
        }
        if (mb_strlen($value) < $min) {
            throw Chardho_Error::unprocessable(ucfirst(str_replace('_', ' ', $key)) . " must be at least $min characters");
        }
        if (mb_strlen($value) > $max) {
            throw Chardho_Error::unprocessable(ucfirst(str_replace('_', ' ', $key)) . " must be at most $max characters");
        }
        return $value;
    }

    public static function enum(array $input, string $key, array $allowed, bool $required = true): ?string {
        $value = isset($input[$key]) ? (string) $input[$key] : null;
        if ($value === null || $value === '') {
            if ($required) {
                throw Chardho_Error::unprocessable(ucfirst(str_replace('_', ' ', $key)) . ' is required');
            }
            return null;
        }
        if (!in_array($value, $allowed, true)) {
            throw Chardho_Error::unprocessable('Choose a valid ' . str_replace('_', ' ', $key));
        }
        return $value;
    }

    public static function number(array $input, string $key, int $min = 0, int $max = PHP_INT_MAX, bool $required = true): ?int {
        if (!isset($input[$key]) || $input[$key] === '') {
            if ($required) {
                throw Chardho_Error::unprocessable(ucfirst(str_replace('_', ' ', $key)) . ' is required');
            }
            return null;
        }
        if (!is_numeric($input[$key])) {
            throw Chardho_Error::unprocessable(ucfirst(str_replace('_', ' ', $key)) . ' must be a number');
        }
        $value = (int) $input[$key];
        if ($value < $min || $value > $max) {
            throw Chardho_Error::unprocessable(ucfirst(str_replace('_', ' ', $key)) . " must be between $min and $max");
        }
        return $value;
    }

    public static function phone(array $input, string $key = 'phone'): string {
        $value = self::str($input, $key, 7, 20);
        if (!preg_match('/^[+]?[\d\s()-]{7,20}$/', $value)) {
            throw Chardho_Error::unprocessable('Enter a valid phone number');
        }
        return $value;
    }

    public static function email(array $input, string $key = 'email', bool $required = false): ?string {
        $value = self::str($input, $key, 3, 160, $required);
        if ($value === null) {
            return null;
        }
        if (!is_email($value)) {
            throw Chardho_Error::unprocessable('Enter a valid email address');
        }
        return strtolower($value);
    }

    public static function page(WP_REST_Request $request): array {
        $limit = (int) ($request->get_param('limit') ?: 25);
        $offset = (int) ($request->get_param('offset') ?: 0);
        return [max(1, min(100, $limit)), max(0, $offset)];
    }

    /** Send an in-memory image/SVG body (QR codes) instead of JSON. */
    public static function binary(string $bytes, string $mime, string $cache = 'public, max-age=86400'): void {
        if (ob_get_level()) {
            @ob_end_clean();
        }
        status_header(200);
        header('Content-Type: ' . $mime);
        header('Cache-Control: ' . $cache);
        header('X-Content-Type-Options: nosniff');
        echo $bytes;
        exit;
    }

    /** Stream a private file without exposing its path. */
    public static function stream(string $path, string $mime, string $name): void {
        if (ob_get_level()) {
            @ob_end_clean();
        }
        nocache_headers();
        header('Content-Type: ' . $mime);
        $ascii = preg_replace('/[^\x20-\x7e]/', '_', $name);
        $ascii = str_replace(['"', '\\'], '_', (string) $ascii);
        header('Content-Disposition: attachment; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode($name));
        header('X-Content-Type-Options: nosniff');
        header('Content-Length: ' . filesize($path));
        readfile($path);
        exit;
    }
}
