<?php
defined('ABSPATH') || exit;

class Chardho_Api_Faculty {
    private static function taught_courses(string $name): array {
        return Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE instructor = %s ORDER BY sort_order',
            [$name]
        );
    }

    private static function timetable_rows(string $name): array {
        return Chardho_DB::all(
            'SELECT t.*, c.title AS course_title, c.instructor
             FROM ' . Chardho_DB::table('class_sessions') . ' t
             JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = t.course_id
             WHERE c.instructor = %s AND t.is_published = 1
             ORDER BY c.sort_order,
                      CASE t.batch WHEN \'Morning\' THEN 0 WHEN \'Evening\' THEN 1 ELSE 2 END,
                      t.day_of_week, t.start_time',
            [$name]
        );
    }

    private static function note_rows(int $user_id): array {
        return Chardho_DB::all(
            'SELECT n.*, c.title AS course_title
             FROM ' . Chardho_DB::table('faculty_notes') . ' n
             LEFT JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = n.course_id
             WHERE n.faculty_user_id = %d
             ORDER BY n.created_at DESC',
            [$user_id]
        );
    }

    private static function note_payload(array $note): array {
        return array_merge(Chardho_Serializer::note($note), ['courseTitle' => $note['course_title'] ?? null]);
    }

    public static function profile(WP_REST_Request $request) {
        $user = wp_get_current_user();
        $directory = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('faculty') . ' WHERE user_id = %d',
            [$user->ID]
        );
        $courses = self::taught_courses($user->display_name);
        return Chardho_Rest::ok([
            'user' => Chardho_Serializer::user($user),
            'directory' => $directory ? [
                'id' => $directory['id'],
                'name' => $directory['name'],
                'role' => $directory['role'],
                'experience' => $directory['experience'],
                'skills' => $directory['skills'],
            ] : null,
            'courses' => array_map(static fn($course) => [
                'id' => $course['id'],
                'title' => $course['title'],
                'category' => $course['category'],
            ], $courses),
        ]);
    }

    public static function timetable(WP_REST_Request $request) {
        $user = wp_get_current_user();
        return Chardho_Rest::ok(array_map(
            [Chardho_Serializer::class, 'class_session'],
            self::timetable_rows($user->display_name)
        ));
    }

    public static function summary(WP_REST_Request $request) {
        $user = wp_get_current_user();
        $courses = self::taught_courses($user->display_name);
        $ids = array_column($courses, 'id');
        $students = 0;
        if ($ids) {
            $placeholders = implode(',', array_fill(0, count($ids), '%s'));
            $students = (int) Chardho_DB::value(
                'SELECT COUNT(DISTINCT student_name) FROM ' . Chardho_DB::table('enrollments') . " WHERE course_id IN ($placeholders)",
                $ids
            );
        }
        $notes = (int) Chardho_DB::value(
            'SELECT COUNT(*) FROM ' . Chardho_DB::table('faculty_notes') . ' WHERE faculty_user_id = %d',
            [$user->ID]
        );
        return Chardho_Rest::ok([
            'courses' => count($courses),
            'students' => $students,
            'publishedNotes' => $notes,
            'courseIds' => $ids,
        ]);
    }

    public static function notes(WP_REST_Request $request) {
        return Chardho_Rest::ok(array_map([__CLASS__, 'note_payload'], self::note_rows(get_current_user_id())));
    }

    public static function create_note(WP_REST_Request $request) {
        $body = Chardho_Rest::body($request);
        $title = Chardho_Rest::str($body, 'title', 3, 200);
        $text = Chardho_Rest::str($body, 'body', 0, 5000, false) ?: '';
        $course_id = Chardho_Rest::str($body, 'courseId', 0, 64, false);
        if ($course_id && !Chardho_DB::get('SELECT id FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s', [$course_id])) {
            throw Chardho_Error::bad_request('Unknown course for that note');
        }
        $id = wp_generate_uuid4();
        Chardho_DB::run(
            'INSERT INTO ' . Chardho_DB::table('faculty_notes') . '
               (id, faculty_user_id, course_id, title, body, is_published, created_at)
             VALUES (%s, %d, %s, %s, %s, 1, %s)',
            [$id, get_current_user_id(), $course_id, $title, $text, Chardho_DB::now()]
        );
        $row = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('faculty_notes') . ' WHERE id = %s', [$id]);
        return Chardho_Rest::ok(
            array_merge(Chardho_Serializer::note($row), ['courseTitle' => null]),
            'Published "' . $title . '" to the student batch.',
            201
        );
    }

    public static function delete_note(WP_REST_Request $request) {
        $row = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('faculty_notes') . ' WHERE id = %s',
            [(string) $request->get_param('id')]
        );
        if (!$row) {
            throw Chardho_Error::not_found('Note not found');
        }
        if ((int) $row['faculty_user_id'] !== get_current_user_id()) {
            throw Chardho_Error::forbidden('You can only delete your own notes');
        }
        Chardho_DB::run('DELETE FROM ' . Chardho_DB::table('faculty_notes') . ' WHERE id = %s', [$row['id']]);
        return Chardho_Rest::ok(['deleted' => true, 'id' => $row['id']]);
    }

    public static function attendance(WP_REST_Request $request) {
        $date = trim((string) $request->get_param('date')) ?: Chardho_Attendance::campus_today();
        if (!Chardho_Attendance::is_date($date)) {
            throw Chardho_Error::unprocessable('Use a date like 2026-11-30');
        }
        $user = wp_get_current_user();
        return Chardho_Rest::ok(Chardho_Attendance::register(
            $date,
            $user->display_name,
            trim((string) $request->get_param('courseId')) ?: null
        ));
    }

    public static function save_attendance(WP_REST_Request $request) {
        $body = Chardho_Rest::body($request);
        $result = Chardho_Attendance::save($body, get_current_user_id(), wp_get_current_user()->display_name);
        return Chardho_Rest::ok(
            $result,
            'Attendance saved for ' . $result['saved'] . ' student' . ($result['saved'] === 1 ? '' : 's') . ' on ' . $result['date'] . '.'
        );
    }

    public static function students(WP_REST_Request $request) {
        $user = wp_get_current_user();
        $courses = self::taught_courses($user->display_name);
        if (!$courses) {
            return Chardho_Rest::ok([], null, 200, ['count' => 0]);
        }
        $placeholders = implode(',', array_fill(0, count($courses), '%s'));
        $rows = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('enrollments') . " WHERE course_id IN ($placeholders) ORDER BY created_at DESC LIMIT 100",
            array_column($courses, 'id')
        );
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'enrollment'], $rows), null, 200, ['count' => count($rows)]);
    }
}
