<?php
defined('ABSPATH') || exit;

/** Roll-call rules shared by the faculty and admin desks. */
class Chardho_Attendance {
    public const STATUSES = ['present', 'absent', 'late', 'excused'];

    public static function campus_today(): string {
        return wp_date('Y-m-d', time(), new DateTimeZone('Asia/Kolkata'));
    }

    public static function is_date($value): bool {
        if (!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            return false;
        }
        [$year, $month, $day] = array_map('intval', explode('-', $value));
        return checkdate($month, $day, $year);
    }

    /** ISO weekday: Monday = 1 … Sunday = 7. */
    public static function weekday_for_date(string $value): ?int {
        if (!self::is_date($value)) {
            return null;
        }
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone('UTC'));
        return $date ? (int) $date->format('N') : null;
    }

    public static function summary(array $records): array {
        $summary = ['present' => 0, 'absent' => 0, 'late' => 0, 'excused' => 0, 'total' => 0, 'percentage' => null];
        foreach ($records as $record) {
            $status = is_array($record) ? ($record['status'] ?? '') : '';
            if (!in_array($status, self::STATUSES, true)) {
                continue;
            }
            $summary[$status]++;
            $summary['total']++;
        }
        if ($summary['total'] > 0) {
            $summary['percentage'] = (int) round((($summary['present'] + $summary['late']) / $summary['total']) * 100);
        }
        return $summary;
    }

    public static function serialize(array $row): array {
        return [
            'id' => $row['id'],
            'attendanceDate' => $row['attendance_date'],
            'status' => $row['status'],
            'notes' => $row['notes'] ?: null,
            'classSessionId' => $row['class_session_id'],
            'classTitle' => $row['class_title'],
            'courseId' => $row['course_id'],
            'courseTitle' => $row['course_title'],
            'batch' => $row['batch'],
            'dayOfWeek' => (int) $row['day_of_week'],
            'startTime' => $row['start_time'],
            'endTime' => $row['end_time'],
            'room' => $row['room'],
            'enrollmentId' => $row['enrollment_id'],
            'studentName' => $row['student_name'],
            'rollNo' => $row['roll_no'] ?: null,
            'markedAt' => $row['marked_at'],
        ];
    }

    public static function roster(string $session_id, string $course_id, string $date): array {
        $rows = Chardho_DB::all(
            'SELECT e.id AS enrollment_id, e.student_name, e.email, e.phone,
                    u.roll_no, a.status, a.notes, a.marked_at
             FROM ' . Chardho_DB::table('enrollments') . ' e
             LEFT JOIN ' . Chardho_DB::table('attendance') . ' a
               ON a.enrollment_id = e.id AND a.class_session_id = %s AND a.attendance_date = %s
             LEFT JOIN (SELECT user_id, MAX(meta_value) AS roll_no FROM ' . self::user_meta_table() . " WHERE meta_key = 'chardho_roll_no' GROUP BY user_id) u
               ON u.user_id = e.user_id
             WHERE e.course_id = %s AND e.status != 'cancelled'
             ORDER BY LOWER(e.student_name)",
            [$session_id, $date, $course_id]
        );
        return array_map(static fn($row) => [
            'enrollmentId' => $row['enrollment_id'],
            'studentName' => $row['student_name'],
            'email' => $row['email'] ?: null,
            'phone' => $row['phone'] ?: null,
            'rollNo' => $row['roll_no'] ?: null,
            'status' => $row['status'] ?: null,
            'notes' => $row['notes'] ?: null,
            'markedAt' => $row['marked_at'] ?: null,
        ], $rows);
    }

    private static function user_meta_table(): string {
        global $wpdb;
        return $wpdb->usermeta;
    }

    public static function sessions_for_date(string $date, ?string $instructor = null, ?string $course_id = null, ?array $course_ids = null): array {
        $weekday = self::weekday_for_date($date);
        if (!$weekday) {
            throw Chardho_Error::unprocessable('Use a valid attendance date');
        }
        $conditions = ['t.is_published = 1', 't.day_of_week = %d'];
        $params = [$weekday];
        if ($instructor !== null) {
            $conditions[] = 'c.instructor = %s';
            $params[] = $instructor;
        }
        if ($course_id) {
            $conditions[] = 't.course_id = %s';
            $params[] = $course_id;
        }
        if ($course_ids !== null) {
            if (!$course_ids) {
                return [];
            }
            $conditions[] = 't.course_id IN (' . implode(',', array_fill(0, count($course_ids), '%s')) . ')';
            $params = array_merge($params, $course_ids);
        }
        return Chardho_DB::all(
            'SELECT t.*, c.title AS course_title, c.instructor
             FROM ' . Chardho_DB::table('class_sessions') . ' t
             JOIN ' . Chardho_DB::table('courses') . " c ON c.id = t.course_id
             WHERE " . implode(' AND ', $conditions) . "
             ORDER BY c.sort_order,
                      CASE t.batch WHEN 'Morning' THEN 0 WHEN 'Evening' THEN 1 ELSE 2 END,
                      t.start_time",
            $params
        );
    }

    public static function register(string $date, ?string $instructor = null, ?string $course_id = null, ?array $course_ids = null): array {
        $sessions = self::sessions_for_date($date, $instructor, $course_id, $course_ids);
        return [
            'date' => $date,
            'weekday' => self::weekday_for_date($date),
            'sessions' => array_map(static function ($session) use ($date) {
                $roster = self::roster($session['id'], $session['course_id'], $date);
                return array_merge(Chardho_Serializer::class_session($session), [
                    'roster' => $roster,
                    'saved' => count(array_filter($roster, static fn($entry) => (bool) $entry['status'])),
                    'summary' => self::summary($roster),
                ]);
            }, $sessions),
        ];
    }

    public static function save(array $input, int $actor_id, ?string $instructor = null): array {
        $session_id = (string) ($input['classSessionId'] ?? '');
        $date = (string) ($input['date'] ?? '');
        $records = $input['records'] ?? null;
        if (!self::is_date($date)) {
            throw Chardho_Error::unprocessable('Use a valid attendance date (YYYY-MM-DD)');
        }
        if ($date > self::campus_today()) {
            throw Chardho_Error::unprocessable('Attendance cannot be marked for a future date');
        }
        if (!is_array($records) || count($records) < 1) {
            throw Chardho_Error::unprocessable('Mark at least one student');
        }

        $session = Chardho_DB::get(
            'SELECT t.*, c.title AS course_title, c.instructor
             FROM ' . Chardho_DB::table('class_sessions') . ' t
             JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = t.course_id
             WHERE t.id = %s',
            [$session_id]
        );
        if (!$session) {
            throw Chardho_Error::not_found('Class session not found');
        }
        if ($instructor !== null && $session['instructor'] !== $instructor) {
            throw Chardho_Error::forbidden('You can only mark attendance for classes you teach');
        }
        if (!(int) $session['is_published']) {
            throw Chardho_Error::unprocessable('Publish this class before marking attendance');
        }
        if (self::weekday_for_date($date) !== (int) $session['day_of_week']) {
            throw Chardho_Error::unprocessable(
                'This class meets on ISO weekday ' . $session['day_of_week'] . '; choose a matching date',
                ['expectedWeekday' => (int) $session['day_of_week'], 'suppliedWeekday' => self::weekday_for_date($date)]
            );
        }

        $allowed = array_column(Chardho_DB::all(
            'SELECT id FROM ' . Chardho_DB::table('enrollments') . " WHERE course_id = %s AND status != 'cancelled'",
            [$session['course_id']]
        ), 'id');
        $allowed = array_flip($allowed);

        foreach ($records as $record) {
            $enrollment_id = (string) ($record['enrollmentId'] ?? '');
            if (!isset($allowed[$enrollment_id])) {
                throw Chardho_Error::bad_request('One of those students is not enrolled in this programme');
            }
            if (!in_array($record['status'] ?? '', self::STATUSES, true)) {
                throw Chardho_Error::unprocessable('Use present, absent, late or excused for attendance');
            }
        }

        $timestamp = Chardho_DB::now();
        foreach ($records as $record) {
            $existing = Chardho_DB::get(
                'SELECT id FROM ' . Chardho_DB::table('attendance') . '
                 WHERE class_session_id = %s AND enrollment_id = %s AND attendance_date = %s',
                [$session['id'], $record['enrollmentId'], $date]
            );
            $notes = isset($record['notes']) ? mb_substr(trim((string) $record['notes']), 0, 240) : null;
            if ($existing) {
                Chardho_DB::run(
                    'UPDATE ' . Chardho_DB::table('attendance') . '
                     SET status = %s, notes = %s, marked_by = %d, marked_at = %s, updated_at = %s
                     WHERE id = %s',
                    [$record['status'], $notes, $actor_id, $timestamp, $timestamp, $existing['id']]
                );
            } else {
                Chardho_DB::run(
                    'INSERT INTO ' . Chardho_DB::table('attendance') . '
                       (id, class_session_id, enrollment_id, attendance_date, status, notes,
                        marked_by, marked_at, created_at, updated_at)
                     VALUES (%s, %s, %s, %s, %s, %s, %d, %s, %s, %s)',
                    ['ATT-' . wp_generate_uuid4(), $session['id'], $record['enrollmentId'], $date, $record['status'], $notes, $actor_id, $timestamp, $timestamp, $timestamp]
                );
            }
        }

        $roster = self::roster($session['id'], $session['course_id'], $date);
        return [
            'classSessionId' => $session['id'],
            'date' => $date,
            'saved' => count($records),
            'summary' => self::summary($roster),
            'roster' => $roster,
        ];
    }

    public static function records_for_student(int $user_id): array {
        $rows = Chardho_DB::all(
            'SELECT a.*, e.student_name, e.course_id,
                    t.title AS class_title, t.batch, t.day_of_week,
                    t.start_time, t.end_time, t.room,
                    c.title AS course_title
             FROM ' . Chardho_DB::table('attendance') . ' a
             JOIN ' . Chardho_DB::table('enrollments') . ' e ON e.id = a.enrollment_id
             JOIN ' . Chardho_DB::table('class_sessions') . ' t ON t.id = a.class_session_id
             JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = t.course_id
             WHERE e.user_id = %d
             ORDER BY a.attendance_date DESC, t.start_time DESC',
            [$user_id]
        );
        return array_map([__CLASS__, 'serialize'], $rows);
    }

    public static function by_course(array $records): array {
        $groups = [];
        foreach ($records as $record) {
            $id = $record['courseId'];
            if (!isset($groups[$id])) {
                $groups[$id] = ['courseId' => $id, 'courseTitle' => $record['courseTitle'], 'records' => []];
            }
            $groups[$id]['records'][] = $record;
        }
        $out = [];
        foreach ($groups as $group) {
            $out[] = array_merge(
                ['courseId' => $group['courseId'], 'courseTitle' => $group['courseTitle']],
                self::summary($group['records'])
            );
        }
        return $out;
    }

    public static function campus_summary(?string $course_id = null): array {
        $condition = $course_id ? ' AND c.id = %s' : '';
        $params = $course_id ? [$course_id] : [];
        $base = ' FROM ' . Chardho_DB::table('attendance') . ' a
             JOIN ' . Chardho_DB::table('enrollments') . ' e ON e.id = a.enrollment_id
             JOIN ' . Chardho_DB::table('class_sessions') . ' t ON t.id = a.class_session_id
             JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = t.course_id
             WHERE 1 = 1 ' . $condition;

        $courses = Chardho_DB::all(
            "SELECT c.id AS course_id, c.title AS course_title,
                    COUNT(*) AS total,
                    SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present,
                    SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent,
                    SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) AS late,
                    SUM(CASE WHEN a.status = 'excused' THEN 1 ELSE 0 END) AS excused,
                    SUM(CASE WHEN a.status IN ('present', 'late') THEN 1 ELSE 0 END) AS attended" .
            $base . ' GROUP BY c.id, c.title ORDER BY c.title',
            $params
        );
        $courses = array_map(static fn($row) => [
            'courseId' => $row['course_id'],
            'courseTitle' => $row['course_title'],
            'present' => (int) $row['present'],
            'absent' => (int) $row['absent'],
            'late' => (int) $row['late'],
            'excused' => (int) $row['excused'],
            'total' => (int) $row['total'],
            'percentage' => (int) $row['total'] ? (int) round(((int) $row['attended'] / (int) $row['total']) * 100) : null,
        ], $courses);

        $students = Chardho_DB::all(
            "SELECT e.id AS enrollment_id, e.student_name, c.id AS course_id, c.title AS course_title,
                    COUNT(*) AS total,
                    SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present,
                    SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent,
                    SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) AS late,
                    SUM(CASE WHEN a.status = 'excused' THEN 1 ELSE 0 END) AS excused,
                    SUM(CASE WHEN a.status IN ('present', 'late') THEN 1 ELSE 0 END) AS attended" .
            $base . ' GROUP BY e.id, e.student_name, c.id, c.title ORDER BY c.title, e.student_name',
            $params
        );
        $students = array_map(static fn($row) => [
            'enrollmentId' => $row['enrollment_id'],
            'studentName' => $row['student_name'],
            'courseId' => $row['course_id'],
            'courseTitle' => $row['course_title'],
            'present' => (int) $row['present'],
            'absent' => (int) $row['absent'],
            'late' => (int) $row['late'],
            'excused' => (int) $row['excused'],
            'total' => (int) $row['total'],
            'percentage' => (int) $row['total'] ? (int) round(((int) $row['attended'] / (int) $row['total']) * 100) : null,
        ], $students);

        $totals = ['present' => 0, 'absent' => 0, 'late' => 0, 'excused' => 0, 'total' => 0];
        foreach ($courses as $course) {
            foreach (array_keys($totals) as $key) {
                $totals[$key] += $course[$key];
            }
        }
        $totals['percentage'] = $totals['total']
            ? (int) round((($totals['present'] + $totals['late']) / $totals['total']) * 100)
            : null;

        return [
            'overall' => $totals,
            'courses' => $courses,
            'students' => $students,
            'lowAttendance' => array_values(array_filter($students, static fn($entry) => $entry['total'] > 0 && $entry['percentage'] < 75)),
        ];
    }
}
