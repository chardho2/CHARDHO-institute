<?php
defined('ABSPATH') || exit;

class Chardho_Api_Student {
    private static function enrollment_rows(int $user_id): array {
        return Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('enrollments') . ' WHERE user_id = %d ORDER BY created_at DESC',
            [$user_id]
        );
    }

    private static function certificate_rows(int $user_id): array {
        return Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('certificates') . ' WHERE user_id = %d ORDER BY created_at DESC',
            [$user_id]
        );
    }

    private static function note_rows(int $user_id): array {
        return Chardho_DB::all(
            'SELECT n.*, c.title AS course_title
             FROM ' . Chardho_DB::table('faculty_notes') . ' n
             LEFT JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = n.course_id
             WHERE n.is_published = 1
               AND (n.course_id IS NULL OR n.course_id IN (
                 SELECT course_id FROM ' . Chardho_DB::table('enrollments') . ' WHERE user_id = %d
               ))
             ORDER BY n.created_at DESC
             LIMIT 50',
            [$user_id]
        );
    }

    private static function timetable_rows(int $user_id): array {
        return Chardho_DB::all(
            'SELECT t.*, c.title AS course_title, c.instructor
             FROM ' . Chardho_DB::table('class_sessions') . ' t
             JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = t.course_id
             WHERE t.is_published = 1
               AND t.course_id IN (
                 SELECT course_id FROM ' . Chardho_DB::table('enrollments') . " WHERE user_id = %d AND status != 'cancelled'
               )
             ORDER BY c.sort_order,
                      CASE t.batch WHEN 'Morning' THEN 0 WHEN 'Evening' THEN 1 ELSE 2 END,
                      t.day_of_week, t.start_time",
            [$user_id]
        );
    }

    private static function note_payload(array $note): array {
        return array_merge(Chardho_Serializer::note($note), ['courseTitle' => $note['course_title'] ?? null]);
    }

    public static function dashboard(WP_REST_Request $request) {
        $user = wp_get_current_user();
        $attendance = Chardho_Attendance::records_for_student($user->ID);
        return Chardho_Rest::ok([
            'user' => Chardho_Serializer::user($user),
            'enrollments' => array_map([Chardho_Serializer::class, 'enrollment'], self::enrollment_rows($user->ID)),
            'certificates' => array_map([Chardho_Serializer::class, 'certificate'], self::certificate_rows($user->ID)),
            'notes' => array_map([__CLASS__, 'note_payload'], self::note_rows($user->ID)),
            'timetable' => array_map([Chardho_Serializer::class, 'class_session'], self::timetable_rows($user->ID)),
            'attendance' => [
                'summary' => Chardho_Attendance::summary($attendance),
                'byCourse' => Chardho_Attendance::by_course($attendance),
            ],
        ]);
    }

    public static function attendance(WP_REST_Request $request) {
        $records = Chardho_Attendance::records_for_student(get_current_user_id());
        return Chardho_Rest::ok([
            'summary' => Chardho_Attendance::summary($records),
            'byCourse' => Chardho_Attendance::by_course($records),
            'records' => $records,
        ]);
    }

    public static function timetable(WP_REST_Request $request) {
        return Chardho_Rest::ok(array_map(
            [Chardho_Serializer::class, 'class_session'],
            self::timetable_rows(get_current_user_id())
        ));
    }

    public static function enrollments(WP_REST_Request $request) {
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'enrollment'], self::enrollment_rows(get_current_user_id())));
    }

    public static function certificates(WP_REST_Request $request) {
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'certificate'], self::certificate_rows(get_current_user_id())));
    }

    public static function notes(WP_REST_Request $request) {
        return Chardho_Rest::ok(array_map([__CLASS__, 'note_payload'], self::note_rows(get_current_user_id())));
    }

    public static function issue_certificate(WP_REST_Request $request) {
        $body = Chardho_Rest::body($request);
        $course_id = Chardho_Rest::str($body, 'courseId', 1, 64);
        $user = wp_get_current_user();

        $enrollment = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('enrollments') . " WHERE user_id = %d AND course_id = %s AND status != 'cancelled'",
            [$user->ID, $course_id]
        );
        if (!$enrollment) {
            throw Chardho_Error::forbidden('You are not enrolled in that program');
        }
        $course = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s', [$course_id]);
        if (!$course) {
            throw Chardho_Error::not_found('Course not found');
        }

        $credential = Chardho_Api_Public::credential_id($course['cert_prefix']);
        for ($i = 0; $i < 8 && Chardho_DB::get('SELECT id FROM ' . Chardho_DB::table('certificates') . ' WHERE id = %s', [$credential]); $i++) {
            $credential = Chardho_Api_Public::credential_id($course['cert_prefix']);
        }
        if (Chardho_DB::get('SELECT id FROM ' . Chardho_DB::table('certificates') . ' WHERE id = %s', [$credential])) {
            throw Chardho_Error::conflict('Could not allocate a credential ID. Please retry.');
        }

        $issued_on = wp_date('F j, Y');
        $serial = self::next_serial();
        Chardho_DB::run(
            'INSERT INTO ' . Chardho_DB::table('certificates') . '
               (id, serial_no, user_id, student_name, course_id, course_title, issued_on, grade, status, created_by, created_at)
             VALUES (%s, %s, %d, %s, %s, %s, %s, \'A+ (Distinction)\', \'active\', %d, %s)',
            [$credential, $serial, $user->ID, $user->display_name, $course['id'], $course['title'], $issued_on, $user->ID, Chardho_DB::now()]
        );
        $row = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('certificates') . ' WHERE id = %s', [$credential]);
        return Chardho_Rest::ok(
            Chardho_Serializer::certificate($row),
            'Credential ' . $credential . ' (serial ' . $serial . ') issued. It is verifiable on the public verification page.',
            201
        );
    }

    public static function next_serial(?int $year = null): string {
        $year = $year ?: (int) gmdate('Y');
        $prefix = 'CHARDHO-CERT-' . $year . '-';
        $rows = Chardho_DB::all(
            'SELECT serial_no FROM ' . Chardho_DB::table('certificates') . ' WHERE serial_no LIKE %s',
            [$prefix . '%']
        );
        $highest = 0;
        foreach ($rows as $row) {
            if (preg_match('/^CHARDHO-CERT-(\d{4})-(\d{6})$/', (string) $row['serial_no'], $match) && (int) $match[1] === $year) {
                $highest = max($highest, (int) $match[2]);
            }
        }
        return $prefix . str_pad((string) ($highest + 1), 6, '0', STR_PAD_LEFT);
    }
}
