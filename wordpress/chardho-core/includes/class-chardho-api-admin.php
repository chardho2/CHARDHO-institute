<?php
defined('ABSPATH') || exit;

/** The campus administrator desk. Every method is admin-only at the router. */
class Chardho_Api_Admin {
    private static function count(string $table, string $where = '1=1', array $params = []): int {
        return (int) Chardho_DB::value(
            'SELECT COUNT(*) FROM ' . Chardho_DB::table($table) . " WHERE $where",
            $params
        );
    }

    private static function portal_user_count(): int {
        $query = new WP_User_Query([
            'meta_key' => 'chardho_role',
            'count_total' => true,
            'fields' => 'ID',
            'number' => 1,
        ]);
        return (int) $query->get_total();
    }

    public static function summary(WP_REST_Request $request) {
        $verified = self::count('enrollments', "status = 'verified'");
        $placement = self::count('enrollments', "status = 'verified' AND track = 'With Placements'");
        $attendance_records = self::count('attendance');
        $attended = self::count('attendance', "status IN ('present', 'late')");
        $revenue = (float) Chardho_DB::value(
            'SELECT COALESCE(SUM(amount_inr), 0) FROM ' . Chardho_DB::table('enrollments') . " WHERE status = 'verified'"
        );
        $recent = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('enrollments') . ' ORDER BY created_at DESC LIMIT 5'
        );
        return Chardho_Rest::ok([
            'courses' => self::count('courses', 'is_published = 1'),
            'enrollments' => self::count('enrollments'),
            'verifiedEnrollments' => $verified,
            'pendingEnrollments' => self::count('enrollments', "status = 'pending'"),
            'placementRatio' => $verified ? (int) round(($placement / $verified) * 100) : 0,
            'activeCertificates' => self::count('certificates', "status = 'active'"),
            'newEnquiries' => self::count('enquiries', "status = 'new'"),
            'pendingDocuments' => self::count('student_documents', "status = 'pending'"),
            'verifiedDocuments' => self::count('student_documents', "status = 'verified'"),
            'weeklyClasses' => self::count('class_sessions', 'is_published = 1'),
            'attendanceRecords' => $attendance_records,
            'attendanceRate' => $attendance_records ? (int) round(($attended / $attendance_records) * 100) : null,
            'guidanceLeads' => self::count('guidance_leads'),
            'newGuidanceLeads' => self::count('guidance_leads', "status = 'new'"),
            'revenueInr' => $revenue,
            'recentEnrollments' => array_map([Chardho_Serializer::class, 'enrollment'], $recent),
        ]);
    }

    public static function database(WP_REST_Request $request) {
        global $wpdb;
        $tables = [
            'users' => self::portal_user_count(),
            'sessions' => self::count('sessions'),
            'otp_codes' => self::count('otp_codes'),
            'courses' => self::count('courses'),
            'faculty' => self::count('faculty'),
            'announcements' => self::count('announcements'),
            'enrollments' => self::count('enrollments'),
            'enquiries' => self::count('enquiries'),
            'certificates' => self::count('certificates'),
            'faculty_notes' => self::count('faculty_notes'),
            'guidance_leads' => self::count('guidance_leads'),
            'student_documents' => self::count('student_documents'),
            'class_sessions' => self::count('class_sessions'),
            'attendance' => self::count('attendance'),
        ];
        $engine = defined('DB_ENGINE') ? DB_ENGINE : 'mysql';
        $size = null;
        if ($engine !== 'sqlite') {
            $size = Chardho_DB::value(
                'SELECT SUM(data_length + index_length) FROM information_schema.TABLES WHERE table_schema = %s',
                [DB_NAME]
            );
        } else {
            $database_file = defined('FQDB') ? FQDB : null;
            if ($database_file && is_file($database_file)) {
                $size = filesize($database_file);
            }
        }
        return Chardho_Rest::ok([
            'engine' => $engine === 'sqlite' ? 'sqlite' : 'mysql',
            'version' => $wpdb->db_version(),
            'path' => $engine === 'sqlite' ? (defined('FQDB') ? FQDB : 'SQLite database') : DB_NAME,
            'database' => DB_NAME,
            'sizeBytes' => $size !== null ? (int) $size : null,
            'tables' => $tables,
        ]);
    }

    // ---------------------------------------------------------------- Guidance
    public static function guidance(WP_REST_Request $request) {
        [$limit, $offset] = Chardho_Rest::page($request);
        $conditions = [];
        $params = [];
        $status = trim((string) $request->get_param('status'));
        $q = trim((string) $request->get_param('q'));
        if ($status !== '') {
            if (!in_array($status, ['new', 'contacted', 'closed'], true)) {
                throw Chardho_Error::unprocessable('Choose a valid status');
            }
            $conditions[] = 'status = %s';
            $params[] = $status;
        }
        if ($q !== '') {
            $conditions[] = '(name LIKE %s OR phone LIKE %s OR recommended_course_title LIKE %s OR interest LIKE %s)';
            $like = Chardho_DB::like($q);
            array_push($params, $like, $like, $like, $like);
        }
        $where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';
        $total = (int) Chardho_DB::value('SELECT COUNT(*) FROM ' . Chardho_DB::table('guidance_leads') . " $where", $params);
        $rows = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('guidance_leads') . " $where ORDER BY created_at DESC LIMIT %d OFFSET %d",
            array_merge($params, [$limit, $offset])
        );
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'guidance_lead'], $rows), null, 200, [
            'total' => $total,
            'limit' => $limit,
            'offset' => $offset,
            'newCount' => self::count('guidance_leads', "status = 'new'"),
        ]);
    }

    public static function update_guidance(WP_REST_Request $request) {
        $id = (string) $request->get_param('id');
        $row = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('guidance_leads') . ' WHERE id = %s', [$id]);
        if (!$row) {
            throw Chardho_Error::not_found('Guidance lead not found');
        }
        $body = Chardho_Rest::body($request);
        $status = Chardho_Rest::enum($body, 'status', ['new', 'contacted', 'closed']);
        $notes = Chardho_Rest::str($body, 'notes', 0, 500, false);
        if ($notes === null) {
            Chardho_DB::run(
                'UPDATE ' . Chardho_DB::table('guidance_leads') . ' SET status = %s, updated_at = %s WHERE id = %s',
                [$status, Chardho_DB::now(), $row['id']]
            );
        } else {
            Chardho_DB::run(
                'UPDATE ' . Chardho_DB::table('guidance_leads') . ' SET status = %s, notes = %s, updated_at = %s WHERE id = %s',
                [$status, $notes, Chardho_DB::now(), $row['id']]
            );
        }
        return Chardho_Rest::ok(Chardho_Serializer::guidance_lead(
            Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('guidance_leads') . ' WHERE id = %s', [$row['id']])
        ));
    }

    // ------------------------------------------------------------- Enrollments
    public static function enrollments(WP_REST_Request $request) {
        [$limit, $offset] = Chardho_Rest::page($request);
        $conditions = [];
        $params = [];
        $status = trim((string) $request->get_param('status'));
        $q = trim((string) $request->get_param('q'));
        if ($status !== '') {
            if (!in_array($status, ['pending', 'verified', 'cancelled'], true)) {
                throw Chardho_Error::unprocessable('Choose a valid enrollment status');
            }
            $conditions[] = 'status = %s';
            $params[] = $status;
        }
        if ($q !== '') {
            $conditions[] = '(student_name LIKE %s OR phone LIKE %s OR id LIKE %s)';
            $like = Chardho_DB::like($q);
            array_push($params, $like, $like, $like);
        }
        $where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';
        $total = (int) Chardho_DB::value('SELECT COUNT(*) FROM ' . Chardho_DB::table('enrollments') . " $where", $params);
        $rows = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('enrollments') . " $where ORDER BY created_at DESC LIMIT %d OFFSET %d",
            array_merge($params, [$limit, $offset])
        );
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'enrollment'], $rows), null, 200, [
            'total' => $total,
            'limit' => $limit,
            'offset' => $offset,
        ]);
    }

    public static function update_enrollment(WP_REST_Request $request) {
        $id = (string) $request->get_param('id');
        $row = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('enrollments') . ' WHERE id = %s', [$id]);
        if (!$row) {
            throw Chardho_Error::not_found('Enrollment not found');
        }
        $body = Chardho_Rest::body($request);
        $status = Chardho_Rest::enum($body, 'status', ['pending', 'verified', 'cancelled']);
        $notes = Chardho_Rest::str($body, 'notes', 0, 500, false);
        if ($notes === null) {
            Chardho_DB::run(
                'UPDATE ' . Chardho_DB::table('enrollments') . ' SET status = %s, updated_at = %s WHERE id = %s',
                [$status, Chardho_DB::now(), $row['id']]
            );
        } else {
            Chardho_DB::run(
                'UPDATE ' . Chardho_DB::table('enrollments') . ' SET status = %s, notes = %s, updated_at = %s WHERE id = %s',
                [$status, $notes, Chardho_DB::now(), $row['id']]
            );
        }
        return Chardho_Rest::ok(Chardho_Serializer::enrollment(
            Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('enrollments') . ' WHERE id = %s', [$row['id']])
        ));
    }

    // --------------------------------------------------------------- Enquiries
    public static function enquiries(WP_REST_Request $request) {
        [$limit, $offset] = Chardho_Rest::page($request);
        $total = self::count('enquiries');
        $rows = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('enquiries') . ' ORDER BY created_at DESC LIMIT %d OFFSET %d',
            [$limit, $offset]
        );
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'enquiry'], $rows), null, 200, [
            'total' => $total,
            'limit' => $limit,
            'offset' => $offset,
        ]);
    }

    public static function update_enquiry(WP_REST_Request $request) {
        $id = (string) $request->get_param('id');
        $row = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('enquiries') . ' WHERE id = %s', [$id]);
        if (!$row) {
            throw Chardho_Error::not_found('Enquiry not found');
        }
        $body = Chardho_Rest::body($request);
        $status = Chardho_Rest::enum($body, 'status', ['new', 'contacted', 'closed']);
        Chardho_DB::run(
            'UPDATE ' . Chardho_DB::table('enquiries') . ' SET status = %s, updated_at = %s WHERE id = %s',
            [$status, Chardho_DB::now(), $row['id']]
        );
        return Chardho_Rest::ok(Chardho_Serializer::enquiry(
            Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('enquiries') . ' WHERE id = %s', [$row['id']])
        ));
    }

    // -------------------------------------------------------------- Attendance
    public static function attendance(WP_REST_Request $request) {
        $date = trim((string) $request->get_param('date')) ?: Chardho_Attendance::campus_today();
        if (!Chardho_Attendance::is_date($date)) {
            throw Chardho_Error::unprocessable('Use a date like 2026-11-30');
        }
        return Chardho_Rest::ok(Chardho_Attendance::register(
            $date,
            null,
            trim((string) $request->get_param('courseId')) ?: null
        ));
    }

    public static function attendance_summary(WP_REST_Request $request) {
        return Chardho_Rest::ok(Chardho_Attendance::campus_summary(
            trim((string) $request->get_param('courseId')) ?: null
        ));
    }

    public static function save_attendance(WP_REST_Request $request) {
        $result = Chardho_Attendance::save(Chardho_Rest::body($request), get_current_user_id());
        return Chardho_Rest::ok(
            $result,
            'Attendance saved for ' . $result['saved'] . ' student' . ($result['saved'] === 1 ? '' : 's') . ' on ' . $result['date'] . '.'
        );
    }

    // --------------------------------------------------------------- Timetable
    private static function timetable_row(string $id): ?array {
        return Chardho_DB::get(
            'SELECT t.*, c.title AS course_title, c.instructor
             FROM ' . Chardho_DB::table('class_sessions') . ' t
             JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = t.course_id
             WHERE t.id = %s',
            [$id]
        );
    }

    public static function timetable(WP_REST_Request $request) {
        [$limit, $offset] = Chardho_Rest::page($request);
        $conditions = [];
        $params = [];
        $course_id = trim((string) $request->get_param('courseId'));
        $batch = trim((string) $request->get_param('batch'));
        if ($course_id !== '') {
            $conditions[] = 't.course_id = %s';
            $params[] = $course_id;
        }
        if ($batch !== '') {
            if (!in_array($batch, ['Morning', 'Evening', 'Weekend'], true)) {
                throw Chardho_Error::unprocessable('Choose a valid batch');
            }
            $conditions[] = 't.batch = %s';
            $params[] = $batch;
        }
        $where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';
        $rows = Chardho_DB::all(
            'SELECT t.*, c.title AS course_title, c.instructor
             FROM ' . Chardho_DB::table('class_sessions') . ' t
             JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = t.course_id
             ' . $where . '
             ORDER BY c.sort_order,
                      CASE t.batch WHEN \'Morning\' THEN 0 WHEN \'Evening\' THEN 1 ELSE 2 END,
                      t.day_of_week, t.start_time
             LIMIT %d OFFSET %d',
            array_merge($params, [$limit, $offset])
        );
        $total = (int) Chardho_DB::value(
            'SELECT COUNT(*) FROM ' . Chardho_DB::table('class_sessions') . " t $where",
            $params
        );
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'class_session'], $rows), null, 200, [
            'count' => count($rows),
            'total' => $total,
            'limit' => $limit,
            'offset' => $offset,
        ]);
    }

    private static function ensure_slot(string $course_id, string $batch, int $day, string $start, ?string $exclude = null): void {
        $sql = 'SELECT id FROM ' . Chardho_DB::table('class_sessions') . '
                WHERE course_id = %s AND batch = %s AND day_of_week = %d AND start_time = %s';
        $params = [$course_id, $batch, $day, $start];
        if ($exclude) {
            $sql .= ' AND id != %s';
            $params[] = $exclude;
        }
        if (Chardho_DB::get($sql . ' LIMIT 1', $params)) {
            throw Chardho_Error::conflict('That batch already has a class at this day and time.');
        }
    }

    private static function time_value(array $body, string $key, bool $required): ?string {
        $value = isset($body[$key]) ? trim((string) $body[$key]) : '';
        if ($value === '') {
            if ($required) {
                throw Chardho_Error::unprocessable(ucfirst(str_replace('_', ' ', $key)) . ' is required');
            }
            return null;
        }
        if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $value)) {
            throw Chardho_Error::unprocessable('Use a 24-hour time like 07:00');
        }
        return $value;
    }

    public static function create_class(WP_REST_Request $request) {
        $body = Chardho_Rest::body($request);
        $course_id = Chardho_Rest::str($body, 'courseId', 1, 64);
        $course = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s', [$course_id]);
        if (!$course) {
            throw Chardho_Error::not_found('Course not found');
        }
        $batch = Chardho_Rest::enum($body, 'batch', ['Morning', 'Evening', 'Weekend']);
        $day = Chardho_Rest::number($body, 'dayOfWeek', 1, 7);
        $start = self::time_value($body, 'startTime', true);
        $end = self::time_value($body, 'endTime', true);
        if ($end <= $start) {
            throw Chardho_Error::unprocessable('End time must be after start time');
        }
        $room = Chardho_Rest::str($body, 'room', 1, 60);
        $title = Chardho_Rest::str($body, 'title', 2, 120);
        $published = !isset($body['isPublished']) || (bool) $body['isPublished'];
        self::ensure_slot($course['id'], $batch, $day, $start);

        $id = 'CLS-' . wp_generate_uuid4();
        $timestamp = Chardho_DB::now();
        Chardho_DB::run(
            'INSERT INTO ' . Chardho_DB::table('class_sessions') . '
               (id, course_id, batch, day_of_week, start_time, end_time, room, title,
                is_published, created_at, updated_at)
             VALUES (%s, %s, %s, %d, %s, %s, %s, %s, %d, %s, %s)',
            [$id, $course['id'], $batch, $day, $start, $end, $room, $title, $published ? 1 : 0, $timestamp, $timestamp]
        );
        return Chardho_Rest::ok(
            Chardho_Serializer::class_session(self::timetable_row($id)),
            $course['title'] . ' · ' . $batch . ' class added to the timetable.',
            201
        );
    }

    public static function update_class(WP_REST_Request $request) {
        $row = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('class_sessions') . ' WHERE id = %s',
            [(string) $request->get_param('id')]
        );
        if (!$row) {
            throw Chardho_Error::not_found('Class session not found');
        }
        $body = Chardho_Rest::body($request);
        $course_id = isset($body['courseId']) ? Chardho_Rest::str($body, 'courseId', 1, 64) : $row['course_id'];
        if (!Chardho_DB::get('SELECT id FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s', [$course_id])) {
            throw Chardho_Error::not_found('Course not found');
        }
        $batch = isset($body['batch']) ? Chardho_Rest::enum($body, 'batch', ['Morning', 'Evening', 'Weekend']) : $row['batch'];
        $day = isset($body['dayOfWeek']) ? Chardho_Rest::number($body, 'dayOfWeek', 1, 7) : (int) $row['day_of_week'];
        $start = self::time_value($body, 'startTime', false) ?: $row['start_time'];
        $end = self::time_value($body, 'endTime', false) ?: $row['end_time'];
        if ($end <= $start) {
            throw Chardho_Error::unprocessable('End time must be after start time');
        }
        $room = isset($body['room']) ? Chardho_Rest::str($body, 'room', 1, 60) : $row['room'];
        $title = isset($body['title']) ? Chardho_Rest::str($body, 'title', 2, 120) : $row['title'];
        $published = array_key_exists('isPublished', $body) ? (bool) $body['isPublished'] : (bool) $row['is_published'];
        self::ensure_slot($course_id, $batch, $day, $start, $row['id']);

        Chardho_DB::run(
            'UPDATE ' . Chardho_DB::table('class_sessions') . '
             SET course_id = %s, batch = %s, day_of_week = %d, start_time = %s, end_time = %s,
                 room = %s, title = %s, is_published = %d, updated_at = %s
             WHERE id = %s',
            [$course_id, $batch, $day, $start, $end, $room, $title, $published ? 1 : 0, Chardho_DB::now(), $row['id']]
        );
        return Chardho_Rest::ok(
            Chardho_Serializer::class_session(self::timetable_row($row['id'])),
            array_key_exists('isPublished', $body)
                ? 'Class ' . ($published ? 'published' : 'hidden') . ' from the public timetable.'
                : 'Class timing updated.'
        );
    }

    public static function delete_class(WP_REST_Request $request) {
        $row = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('class_sessions') . ' WHERE id = %s',
            [(string) $request->get_param('id')]
        );
        if (!$row) {
            throw Chardho_Error::not_found('Class session not found');
        }
        Chardho_DB::run('DELETE FROM ' . Chardho_DB::table('class_sessions') . ' WHERE id = %s', [$row['id']]);
        return Chardho_Rest::ok(['deleted' => true, 'id' => $row['id']], 'Class removed from the timetable.');
    }

    // ----------------------------------------------------------- Documents
    public static function documents(WP_REST_Request $request) {
        [$limit, $offset] = Chardho_Rest::page($request);
        $conditions = [];
        $params = [];
        $status = trim((string) $request->get_param('status'));
        $q = trim((string) $request->get_param('q'));
        if ($status !== '') {
            if (!in_array($status, ['pending', 'verified', 'rejected'], true)) {
                throw Chardho_Error::unprocessable('Choose a valid document status');
            }
            $conditions[] = 'd.status = %s';
            $params[] = $status;
        }
        if ($q !== '') {
            $conditions[] = '(e.student_name LIKE %s OR e.id LIKE %s OR e.course_title LIKE %s OR d.original_name LIKE %s OR e.qualification_institution LIKE %s)';
            $like = Chardho_DB::like($q);
            array_push($params, $like, $like, $like, $like, $like);
        }
        $where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';
        $from = ' FROM ' . Chardho_DB::table('student_documents') . ' d
                  JOIN ' . Chardho_DB::table('enrollments') . ' e ON e.id = d.enrollment_id ';
        $rows = Chardho_DB::all(
            'SELECT d.*, e.student_name, e.id AS enrollment_reference, e.course_title,
                    e.qualification_level, e.qualification_institution, e.qualification_year' .
            $from . $where . "
             ORDER BY CASE d.status WHEN 'pending' THEN 0 WHEN 'rejected' THEN 1 ELSE 2 END,
                      d.uploaded_at DESC
             LIMIT %d OFFSET %d",
            array_merge($params, [$limit, $offset])
        );
        $total = (int) Chardho_DB::value('SELECT COUNT(*)' . $from . $where, $params);
        return Chardho_Rest::ok(array_map([Chardho_Documents::class, 'serialize'], $rows), null, 200, [
            'count' => count($rows),
            'total' => $total,
            'limit' => $limit,
            'offset' => $offset,
            'counts' => [
                'pending' => self::count('student_documents', "status = 'pending'"),
                'verified' => self::count('student_documents', "status = 'verified'"),
                'rejected' => self::count('student_documents', "status = 'rejected'"),
            ],
        ]);
    }

    public static function document_file(WP_REST_Request $request) {
        $row = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('student_documents') . ' WHERE id = %s',
            [(string) $request->get_param('id')]
        );
        if (!$row) {
            throw Chardho_Error::not_found('Document not found');
        }
        $file = Chardho_Documents::read_file($row['storage_key']);
        Chardho_Rest::stream($file['path'], $row['mime_type'], $row['original_name']);
    }

    public static function review_document(WP_REST_Request $request) {
        $row = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('student_documents') . ' WHERE id = %s',
            [(string) $request->get_param('id')]
        );
        if (!$row) {
            throw Chardho_Error::not_found('Document not found');
        }
        $body = Chardho_Rest::body($request);
        $status = Chardho_Rest::enum($body, 'status', ['verified', 'rejected']);
        $notes = Chardho_Rest::str($body, 'notes', 0, 500, false);
        if ($status === 'rejected' && !$notes) {
            throw Chardho_Error::unprocessable('Tell the applicant why the document was rejected');
        }
        $timestamp = Chardho_DB::now();
        Chardho_DB::run(
            'UPDATE ' . Chardho_DB::table('student_documents') . '
             SET status = %s, review_notes = %s, reviewed_by = %d, reviewed_at = %s, updated_at = %s
             WHERE id = %s',
            [$status, $notes, get_current_user_id(), $timestamp, $timestamp, $row['id']]
        );
        $updated = Chardho_DB::get(
            'SELECT d.*, e.student_name, e.id AS enrollment_reference, e.course_title,
                    e.qualification_level, e.qualification_institution, e.qualification_year
             FROM ' . Chardho_DB::table('student_documents') . ' d
             JOIN ' . Chardho_DB::table('enrollments') . ' e ON e.id = d.enrollment_id
             WHERE d.id = %s',
            [$row['id']]
        );
        return Chardho_Rest::ok(
            Chardho_Documents::serialize($updated),
            $status === 'verified'
                ? 'Document verified. The applicant can see the updated status.'
                : 'Document rejected. The applicant has been shown your note and can upload a replacement.'
        );
    }

    // ---------------------------------------------------------------- Courses
    public static function courses(WP_REST_Request $request) {
        $rows = Chardho_DB::all('SELECT * FROM ' . Chardho_DB::table('courses') . ' ORDER BY sort_order, title');
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'course'], $rows), null, 200, ['count' => count($rows)]);
    }

    private static function unique_course_id(string $title): string {
        $base = sanitize_title($title);
        $base = $base !== '' ? substr($base, 0, 60) : 'course';
        $candidate = $base;
        $counter = 2;
        while (Chardho_DB::get('SELECT id FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s', [$candidate])) {
            $candidate = $base . '-' . $counter;
            $counter++;
        }
        return $candidate;
    }

    private static function course_input(array $body, bool $partial = false): array {
        $out = [];
        $out['title'] = $partial && !isset($body['title']) ? null : Chardho_Rest::str($body, 'title', 2, 160);
        $out['category'] = $partial && !isset($body['category']) ? null : Chardho_Rest::str($body, 'category', 2, 60);
        $out['duration'] = $partial && !isset($body['duration']) ? null : (Chardho_Rest::str($body, 'duration', 1, 60, false) ?: '6 Months');
        $out['instructor'] = $partial && !isset($body['instructor']) ? null : Chardho_Rest::str($body, 'instructor', 2, 120);
        $out['withPlacements'] = $partial && !isset($body['withPlacements']) ? null : Chardho_Rest::number($body, 'withPlacements', 0, 10000000);
        $out['withoutPlacements'] = $partial && !isset($body['withoutPlacements']) ? null : Chardho_Rest::number($body, 'withoutPlacements', 0, 10000000);
        $out['image'] = $partial && !isset($body['image']) ? null : (Chardho_Rest::str($body, 'image', 0, 200, false) ?: 'logo.png');
        $out['summary'] = $partial && !isset($body['summary']) ? null : (Chardho_Rest::str($body, 'summary', 0, 2000, false) ?: '');
        $out['isPublished'] = array_key_exists('isPublished', $body) ? (bool) $body['isPublished'] : ($partial ? null : true);
        $out['modules'] = null;
        if (array_key_exists('modules', $body)) {
            if (!is_array($body['modules']) || count($body['modules']) > 60) {
                throw Chardho_Error::unprocessable('Modules must be a list of at most 60 items');
            }
            $modules = [];
            foreach ($body['modules'] as $module) {
                $module = trim((string) $module);
                if (mb_strlen($module) > 200) {
                    throw Chardho_Error::unprocessable('Each module must be 200 characters or fewer');
                }
                $modules[] = $module;
            }
            $out['modules'] = $modules;
        } elseif (!$partial) {
            $out['modules'] = [];
        }
        $out['certPrefix'] = null;
        if (isset($body['certPrefix']) && trim((string) $body['certPrefix']) !== '') {
            $prefix = trim((string) $body['certPrefix']);
            if (!preg_match('/^CHARDHO-[A-Z0-9]{1,8}(-\d{4})?$/', $prefix)) {
                throw Chardho_Error::unprocessable('Use a prefix like CHARDHO-NEW-2026');
            }
            $out['certPrefix'] = $prefix;
        } elseif (!$partial) {
            $initials = '';
            foreach (explode('-', sanitize_title($out['title'])) as $part) {
                $initials .= substr($part, 0, 1);
            }
            $out['certPrefix'] = 'CHARDHO-' . strtoupper(substr($initials, 0, 3)) . '-2026';
        }
        return $out;
    }

    public static function create_course(WP_REST_Request $request) {
        $body = Chardho_Rest::body($request);
        $input = self::course_input($body, false);
        $id = self::unique_course_id($input['title']);
        $timestamp = Chardho_DB::now();
        Chardho_DB::run(
            'INSERT INTO ' . Chardho_DB::table('courses') . '
               (id, title, category, duration, instructor, with_placements, without_placements,
                cert_prefix, image, summary, modules, is_published, sort_order, created_at, updated_at)
             VALUES (%s, %s, %s, %s, %s, %d, %d, %s, %s, %s, %s, %d, 0, %s, %s)',
            [$id, $input['title'], $input['category'], $input['duration'], $input['instructor'],
             $input['withPlacements'], $input['withoutPlacements'], $input['certPrefix'],
             $input['image'], $input['summary'], wp_json_encode($input['modules']),
             $input['isPublished'] ? 1 : 0, $timestamp, $timestamp]
        );
        return Chardho_Rest::ok(
            Chardho_Serializer::course(Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s', [$id])),
            '"' . $input['title'] . '" is now live in the catalog.',
            201
        );
    }

    public static function update_course(WP_REST_Request $request) {
        $id = (string) $request->get_param('id');
        $existing = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s', [$id]);
        if (!$existing) {
            throw Chardho_Error::not_found('Course not found');
        }
        $input = self::course_input(Chardho_Rest::body($request), true);
        $columns = [
            'title' => 'title', 'category' => 'category', 'duration' => 'duration', 'instructor' => 'instructor',
            'withPlacements' => 'with_placements', 'withoutPlacements' => 'without_placements',
            'image' => 'image', 'summary' => 'summary', 'certPrefix' => 'cert_prefix',
        ];
        $sets = [];
        $params = [];
        foreach ($columns as $key => $column) {
            if ($input[$key] !== null) {
                $sets[] = "$column = %s";
                $params[] = $input[$key];
            }
        }
        if ($input['modules'] !== null) {
            $sets[] = 'modules = %s';
            $params[] = wp_json_encode($input['modules']);
        }
        if ($input['isPublished'] !== null) {
            $sets[] = 'is_published = %d';
            $params[] = $input['isPublished'] ? 1 : 0;
        }
        if (!$sets) {
            throw Chardho_Error::bad_request('Nothing to update');
        }
        $sets[] = 'updated_at = %s';
        $params[] = Chardho_DB::now();
        $params[] = $id;
        Chardho_DB::run('UPDATE ' . Chardho_DB::table('courses') . ' SET ' . implode(', ', $sets) . ' WHERE id = %s', $params);
        return Chardho_Rest::ok(Chardho_Serializer::course(
            Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s', [$id])
        ));
    }

    public static function archive_course(WP_REST_Request $request) {
        $existing = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s',
            [(string) $request->get_param('id')]
        );
        if (!$existing) {
            throw Chardho_Error::not_found('Course not found');
        }
        Chardho_DB::run(
            'UPDATE ' . Chardho_DB::table('courses') . ' SET is_published = 0, updated_at = %s WHERE id = %s',
            [Chardho_DB::now(), $existing['id']]
        );
        return Chardho_Rest::ok(['archived' => true, 'id' => $existing['id']]);
    }

    // ---------------------------------------------------------- Announcements
    public static function announcements(WP_REST_Request $request) {
        $rows = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('announcements') . ' ORDER BY created_at DESC LIMIT 100'
        );
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'announcement'], $rows));
    }

    public static function create_announcement(WP_REST_Request $request) {
        $body = Chardho_Rest::body($request);
        $tag = Chardho_Rest::str($body, 'tag', 2, 40, false) ?: 'Campus Alert';
        $title = Chardho_Rest::str($body, 'title', 3, 160);
        $text = Chardho_Rest::str($body, 'body', 3, 2000);
        $id = wp_generate_uuid4();
        Chardho_DB::run(
            'INSERT INTO ' . Chardho_DB::table('announcements') . '
               (id, tag, title, body, is_published, created_by, created_at)
             VALUES (%s, %s, %s, %s, 1, %d, %s)',
            [$id, $tag, $title, $text, get_current_user_id(), Chardho_DB::now()]
        );
        return Chardho_Rest::ok(
            Chardho_Serializer::announcement(Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('announcements') . ' WHERE id = %s', [$id])),
            'Announcement broadcast to the home noticeboard.',
            201
        );
    }

    public static function archive_announcement(WP_REST_Request $request) {
        $row = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('announcements') . ' WHERE id = %s',
            [(string) $request->get_param('id')]
        );
        if (!$row) {
            throw Chardho_Error::not_found('Announcement not found');
        }
        Chardho_DB::run('UPDATE ' . Chardho_DB::table('announcements') . ' SET is_published = 0 WHERE id = %s', [$row['id']]);
        return Chardho_Rest::ok(['archived' => true, 'id' => $row['id']]);
    }

    // ----------------------------------------------------------- Certificates
    public static function certificates(WP_REST_Request $request) {
        [$limit, $offset] = Chardho_Rest::page($request);
        $total = self::count('certificates');
        $rows = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('certificates') . ' ORDER BY created_at DESC LIMIT %d OFFSET %d',
            [$limit, $offset]
        );
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'certificate'], $rows), null, 200, [
            'total' => $total,
            'limit' => $limit,
            'offset' => $offset,
        ]);
    }

    public static function issue_certificate(WP_REST_Request $request) {
        $body = Chardho_Rest::body($request);
        $student_name = Chardho_Rest::str($body, 'studentName', 2, 120);
        $course_id = Chardho_Rest::str($body, 'courseId', 1, 64);
        $grade = Chardho_Rest::str($body, 'grade', 0, 60, false) ?: 'A+ (Distinction)';
        $student_email = Chardho_Rest::email($body, 'studentEmail', false);
        $course = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s', [$course_id]);
        if (!$course) {
            throw Chardho_Error::not_found('Course not found');
        }

        $owner_id = null;
        if ($student_email) {
            $student = get_user_by('email', $student_email);
            if ($student && Chardho_Auth::role_of($student->ID) === 'student') {
                $owner_id = (int) $student->ID;
            }
        }

        $id = Chardho_Api_Public::credential_id($course['cert_prefix']);
        for ($i = 0; $i < 8 && Chardho_DB::get('SELECT id FROM ' . Chardho_DB::table('certificates') . ' WHERE id = %s', [$id]); $i++) {
            $id = Chardho_Api_Public::credential_id($course['cert_prefix']);
        }
        if (Chardho_DB::get('SELECT id FROM ' . Chardho_DB::table('certificates') . ' WHERE id = %s', [$id])) {
            throw Chardho_Error::conflict('Could not allocate a credential ID. Please retry.');
        }

        $issued_on = wp_date('F j, Y');
        $serial = Chardho_Api_Student::next_serial();
        Chardho_DB::run(
            'INSERT INTO ' . Chardho_DB::table('certificates') . '
               (id, serial_no, user_id, student_name, course_id, course_title, issued_on, grade, status, created_by, created_at)
             VALUES (%s, %s, %d, %s, %s, %s, %s, %s, \'active\', %d, %s)',
            [$id, $serial, (int) $owner_id, $student_name, $course['id'], $course['title'], $issued_on, $grade, get_current_user_id(), Chardho_DB::now()]
        );
        return Chardho_Rest::ok(
            Chardho_Serializer::certificate(Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('certificates') . ' WHERE id = %s', [$id])),
            'Issued credential ' . $id . ' (serial ' . $serial . ') for ' . $student_name . '.',
            201
        );
    }

    public static function revoke_certificate(WP_REST_Request $request) {
        $id = mb_strtoupper((string) $request->get_param('id'));
        $row = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('certificates') . ' WHERE id = %s', [$id]);
        if (!$row) {
            throw Chardho_Error::not_found('Certificate not found');
        }
        Chardho_DB::run('UPDATE ' . Chardho_DB::table('certificates') . " SET status = 'revoked' WHERE id = %s", [$row['id']]);
        return Chardho_Rest::ok(Chardho_Serializer::certificate(
            Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('certificates') . ' WHERE id = %s', [$row['id']])
        ));
    }

    // ------------------------------------------------------------------ Users
    public static function users(WP_REST_Request $request) {
        [$limit, $offset] = Chardho_Rest::page($request);
        $query = new WP_User_Query([
            'meta_key' => 'chardho_role',
            'number' => $limit,
            'offset' => $offset,
            'orderby' => 'registered',
            'order' => 'DESC',
        ]);
        return Chardho_Rest::ok(
            array_map([Chardho_Serializer::class, 'user'], $query->get_results()),
            null,
            200,
            ['total' => (int) $query->get_total(), 'limit' => $limit, 'offset' => $offset]
        );
    }

    public static function create_user(WP_REST_Request $request) {
        $body = Chardho_Rest::body($request);
        $role = Chardho_Rest::enum($body, 'role', ['student', 'faculty']);
        $name = Chardho_Rest::str($body, 'name', 2, 120);
        $email = Chardho_Rest::email($body, 'email', true);
        $phone_raw = Chardho_Rest::str($body, 'phone', 0, 25, false);
        $password = isset($body['password']) ? (string) $body['password'] : '';
        $roll_raw = Chardho_Rest::str($body, 'rollNo', 0, 40, false);
        $department = Chardho_Rest::str($body, 'department', 0, 120, false);

        if (mb_strlen($password) < 8 || mb_strlen($password) > 200) {
            throw Chardho_Error::unprocessable('Use at least 8 characters');
        }
        $phone = $phone_raw ? Chardho_Auth::normalize_phone($phone_raw) : null;
        if ($phone_raw && !$phone) {
            throw Chardho_Error::unprocessable('Enter a valid mobile number');
        }
        $roll = $role === 'student' ? mb_strtoupper((string) $roll_raw) : null;
        if ($role === 'student' && !$roll) {
            throw Chardho_Error::unprocessable('A student account needs a roll number');
        }
        if ($roll && !preg_match('/^[A-Z0-9][A-Z0-9-]{2,39}$/', $roll)) {
            throw Chardho_Error::unprocessable('Use letters, digits and dashes');
        }
        if (get_user_by('email', $email)) {
            throw Chardho_Error::conflict('An account with that email address already exists.');
        }
        if ($roll) {
            $existing = get_users(['meta_key' => 'chardho_roll_no', 'meta_value' => $roll, 'number' => 1]);
            if ($existing) {
                throw Chardho_Error::conflict('That roll number is already in use.');
            }
        }
        if ($phone) {
            $candidates = get_users(['meta_key' => 'chardho_phone', 'number' => 500]);
            foreach ($candidates as $candidate) {
                if (Chardho_Auth::normalize_phone(get_user_meta($candidate->ID, 'chardho_phone', true)) === $phone) {
                    throw Chardho_Error::conflict('That mobile number is already linked to another account.');
                }
            }
        }

        $base = sanitize_user(strstr($email, '@', true), true) ?: 'chardho-user';
        $login = $base;
        $suffix = 1;
        while (username_exists($login)) {
            $suffix++;
            $login = $base . '-' . $suffix;
        }

        $user_id = wp_insert_user([
            'user_login' => $login,
            'user_email' => $email,
            'display_name' => $name,
            'first_name' => $name,
            'user_pass' => $password,
            'role' => $role === 'faculty' ? 'chardho_faculty' : 'chardho_student',
        ]);
        if (is_wp_error($user_id)) {
            throw new Chardho_Error(500, 'user_create_failed', $user_id->get_error_message());
        }

        update_user_meta($user_id, 'chardho_role', $role);
        update_user_meta($user_id, 'chardho_phone', $phone ?: '');
        update_user_meta($user_id, 'chardho_roll_no', $roll ?: '');
        update_user_meta($user_id, 'chardho_department', $department ?: ($role === 'faculty' ? 'Faculty' : 'Chardho Aspire Institute'));
        update_user_meta($user_id, 'chardho_active', '1');
        update_user_meta($user_id, 'chardho_seeded_at', Chardho_DB::now());

        $row = get_userdata($user_id);
        return Chardho_Rest::ok(
            Chardho_Serializer::user($row),
            $row->display_name . ' can now sign in as a ' . $role . ' with the password you set.',
            201
        );
    }

    public static function update_user(WP_REST_Request $request) {
        $user_id = (int) $request->get_param('id');
        $user = get_userdata($user_id);
        if (!$user || !get_user_meta($user_id, 'chardho_role', true)) {
            throw Chardho_Error::not_found('User not found');
        }
        $body = Chardho_Rest::body($request);
        if (!array_key_exists('isActive', $body)) {
            throw Chardho_Error::unprocessable('isActive is required');
        }
        $active = (bool) $body['isActive'];
        if ($user_id === get_current_user_id() && !$active) {
            throw Chardho_Error::bad_request('You cannot deactivate your own account');
        }
        update_user_meta($user_id, 'chardho_active', $active ? '1' : '0');
        if (!$active) {
            Chardho_Auth::revoke_user_sessions($user_id);
        }
        return Chardho_Rest::ok(Chardho_Serializer::user($user));
    }
}
