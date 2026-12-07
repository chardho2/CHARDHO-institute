<?php
defined('ABSPATH') || exit;

/** Catalogue, enquiry, enrollment, verification and guidance endpoints. */
class Chardho_Api_Public {
    public const POLICY_VERSION = '2026-11-30';
    public const POLICY_UPDATED_AT = '30 November 2026';

    public static function policies(): array {
        return [
            ['slug' => 'terms', 'title' => 'Terms & Conditions', 'href' => '/terms', 'summary' => 'Admissions, attendance, certification, conduct and placement support.'],
            ['slug' => 'fee-policy', 'title' => 'Fee & Refund Policy', 'href' => '/fee-policy', 'summary' => 'Dual fee tracks, payment schedule, cancellation, refunds and scholarships.'],
            ['slug' => 'privacy', 'title' => 'Privacy & Security', 'href' => '/privacy', 'summary' => 'What data the campus collects, how it is protected and your rights.'],
        ];
    }

    /** e.g. CHARDHO-ENR-7F3K2M9Q */
    public static function reference(string $prefix = 'ENR'): string {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $code = '';
        for ($i = 0; $i < 8; $i++) {
            $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }
        return 'CHARDHO-' . $prefix . '-' . $code;
    }

    public static function credential_id(string $prefix): string {
        return $prefix . '-' . random_int(1000, 9999);
    }

    public static function published_courses(): array {
        $rows = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE is_published = 1 ORDER BY sort_order, title'
        );
        return array_map([Chardho_Serializer::class, 'course'], $rows);
    }

    public static function legal(WP_REST_Request $request) {
        return Chardho_Rest::ok([
            'version' => self::POLICY_VERSION,
            'updatedAt' => self::POLICY_UPDATED_AT,
            'policies' => self::policies(),
        ]);
    }

    public static function courses(WP_REST_Request $request) {
        $conditions = ['is_published = 1'];
        $params = [];
        $category = trim((string) $request->get_param('category'));
        $q = trim((string) $request->get_param('q'));
        if ($category !== '' && $category !== 'All') {
            $conditions[] = 'category = %s';
            $params[] = $category;
        }
        if ($q !== '') {
            $conditions[] = '(title LIKE %s OR summary LIKE %s OR instructor LIKE %s)';
            $like = Chardho_DB::like($q);
            array_push($params, $like, $like, $like);
        }
        $rows = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE ' . implode(' AND ', $conditions) . ' ORDER BY sort_order, title',
            $params
        );
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'course'], $rows), null, 200, ['count' => count($rows)]);
    }

    public static function course(WP_REST_Request $request) {
        $row = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s AND is_published = 1',
            [(string) $request->get_param('id')]
        );
        if (!$row) {
            throw Chardho_Error::not_found('Course not found');
        }
        $timetable = Chardho_DB::all(
            'SELECT t.*, c.title AS course_title, c.instructor
             FROM ' . Chardho_DB::table('class_sessions') . ' t
             JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = t.course_id
             WHERE t.course_id = %s AND t.is_published = 1
             ORDER BY CASE t.batch WHEN \'Morning\' THEN 0 WHEN \'Evening\' THEN 1 ELSE 2 END,
                      t.day_of_week, t.start_time',
            [$row['id']]
        );
        $payload = Chardho_Serializer::course($row);
        $payload['timetable'] = array_map([Chardho_Serializer::class, 'class_session'], $timetable);
        return Chardho_Rest::ok($payload);
    }

    public static function timetable(WP_REST_Request $request) {
        $conditions = ['t.is_published = 1', 'c.is_published = 1'];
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
        $rows = Chardho_DB::all(
            'SELECT t.*, c.title AS course_title, c.instructor
             FROM ' . Chardho_DB::table('class_sessions') . ' t
             JOIN ' . Chardho_DB::table('courses') . ' c ON c.id = t.course_id
             WHERE ' . implode(' AND ', $conditions) . '
             ORDER BY c.sort_order,
                      CASE t.batch WHEN \'Morning\' THEN 0 WHEN \'Evening\' THEN 1 ELSE 2 END,
                      t.day_of_week, t.start_time',
            $params
        );
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'class_session'], $rows), null, 200, ['count' => count($rows)]);
    }

    public static function faculty(WP_REST_Request $request) {
        $rows = Chardho_DB::all('SELECT * FROM ' . Chardho_DB::table('faculty') . ' ORDER BY sort_order, name');
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'faculty'], $rows), null, 200, ['count' => count($rows)]);
    }

    public static function announcements(WP_REST_Request $request) {
        $rows = Chardho_DB::all(
            'SELECT * FROM ' . Chardho_DB::table('announcements') . ' WHERE is_published = 1 ORDER BY created_at DESC LIMIT 50'
        );
        return Chardho_Rest::ok(array_map([Chardho_Serializer::class, 'announcement'], $rows), null, 200, ['count' => count($rows)]);
    }

    public static function enroll(WP_REST_Request $request) {
        Chardho_Auth::throttle('public_write', 40);
        $body = Chardho_Rest::body($request);

        $course_id = Chardho_Rest::str($body, 'courseId', 1, 64);
        $track = Chardho_Rest::enum($body, 'track', ['With Placements', 'Without Placements']);
        $student_name = Chardho_Rest::str($body, 'studentName', 2, 120);
        $phone = Chardho_Rest::phone($body);
        $email = Chardho_Rest::email($body);
        $payment = Chardho_Rest::enum($body, 'paymentMethod', ['UPI / QR', 'Card', 'Bank / EMI'], false) ?: 'UPI / QR';
        $notes = Chardho_Rest::str($body, 'notes', 0, 500, false);
        $level = Chardho_Rest::enum($body, 'qualificationLevel', ['10th / SSLC', 'Intermediate / 12th', 'Diploma', "Bachelor's degree", "Master's degree", 'Other']);
        $institution = Chardho_Rest::str($body, 'qualificationInstitution', 2, 160);
        $year = Chardho_Rest::number($body, 'qualificationYear', 1950, (int) gmdate('Y') + 1);
        if (empty($body['acceptTerms'])) {
            throw Chardho_Error::unprocessable('Accept the Terms, Fee Policy and Privacy notice to reserve a seat');
        }

        $course = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('courses') . ' WHERE id = %s AND is_published = 1',
            [$course_id]
        );
        if (!$course) {
            throw Chardho_Error::not_found('That course is not available');
        }

        $amount = $track === 'With Placements' ? (int) $course['with_placements'] : (int) $course['without_placements'];
        $timestamp = Chardho_DB::now();
        $id = self::reference('ENR');
        for ($i = 0; $i < 5 && Chardho_DB::get('SELECT id FROM ' . Chardho_DB::table('enrollments') . ' WHERE id = %s', [$id]); $i++) {
            $id = self::reference('ENR');
        }

        Chardho_DB::run(
            'INSERT INTO ' . Chardho_DB::table('enrollments') . '
               (id, user_id, student_name, phone, email, course_id, course_title,
                track, amount_inr, payment_method, status, notes,
                terms_accepted_at, policy_version,
                qualification_level, qualification_institution, qualification_year,
                created_at, updated_at)
             VALUES (%s, NULL, %s, %s, %s, %s, %s, %s, %d, %s, \'pending\', %s, %s, %s, %s, %s, %d, %s, %s)',
            [$id, $student_name, $phone, $email, $course['id'], $course['title'], $track, $amount, $payment, $notes, $timestamp, self::POLICY_VERSION, $level, $institution, $year, $timestamp, $timestamp]
        );

        $row = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('enrollments') . ' WHERE id = %s', [$id]);
        $access = Chardho_Documents::issue_token($id);
        $payload = Chardho_Serializer::enrollment($row);
        $payload['documentsAccess'] = [
            'token' => $access['token'],
            'expiresAt' => $access['expiresAt'],
            'required' => Chardho_Documents::required_types(),
            'path' => '/documents',
        ];
        return Chardho_Rest::ok(
            $payload,
            'Seat reserved for ' . $student_name . ' in ' . $course['title'] . ' (' . $track . '). Our advisor will confirm on ' . $phone . '. Next step: upload your ID and qualification certificate.',
            201
        );
    }

    public static function contact(WP_REST_Request $request) {
        Chardho_Auth::throttle('public_write', 40);
        $body = Chardho_Rest::body($request);
        $name = Chardho_Rest::str($body, 'name', 2, 120);
        $phone = Chardho_Rest::phone($body);
        $email = Chardho_Rest::email($body);
        $course = Chardho_Rest::str($body, 'course', 0, 160, false);
        $message = Chardho_Rest::str($body, 'message', 5, 2000);
        if (empty($body['consent'])) {
            throw Chardho_Error::unprocessable('Accept the privacy notice so we can contact you');
        }
        $id = self::reference('ENQ');
        $timestamp = Chardho_DB::now();
        Chardho_DB::run(
            'INSERT INTO ' . Chardho_DB::table('enquiries') . '
               (id, name, phone, email, course, message, status, consent_at, policy_version, created_at, updated_at)
             VALUES (%s, %s, %s, %s, %s, %s, \'new\', %s, %s, %s, %s)',
            [$id, $name, $phone, $email, $course, $message, $timestamp, self::POLICY_VERSION, $timestamp, $timestamp]
        );
        return Chardho_Rest::ok(
            ['id' => $id, 'status' => 'new', 'consentAt' => $timestamp, 'policyVersion' => self::POLICY_VERSION, 'createdAt' => $timestamp],
            'Counseling request received! Our Hindupur advisor will call you shortly.',
            201
        );
    }

    private static function normalize_credential($value): string {
        $raw = (string) $value;
        try {
            $raw = rawurldecode($raw);
        } catch (Throwable $error) {
            /* keep as-is */
        }
        return mb_strtoupper(trim($raw));
    }

    private static function find_certificate(string $credential): ?array {
        return Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('certificates') . ' WHERE id = %s OR serial_no = %s LIMIT 1',
            [$credential, $credential]
        );
    }

    private static function verify_payload(string $credential): array {
        $row = self::find_certificate($credential);
        if (!$row) {
            return [
                'verified' => false,
                'credentialId' => $credential,
                'message' => 'No active certificate found for "' . $credential . '".',
            ];
        }
        return [
            'verified' => $row['status'] === 'active',
            'certificateId' => $row['id'],
            'serialNumber' => $row['serial_no'] ?: null,
            'status' => $row['status'],
            'student' => $row['student_name'],
            'course' => $row['course_title'],
            'issuedOn' => $row['issued_on'],
            'grade' => $row['grade'],
            'certificate' => Chardho_Serializer::certificate($row),
        ];
    }

    public static function verify(WP_REST_Request $request) {
        Chardho_Auth::throttle('verify', 120);
        $credential = self::normalize_credential($request->get_param('credentialId'));
        if (mb_strlen($credential) < 4 || mb_strlen($credential) > 64) {
            throw Chardho_Error::unprocessable('Enter a valid credential ID');
        }
        return Chardho_Rest::ok(self::verify_payload($credential));
    }

    public static function verify_post(WP_REST_Request $request) {
        Chardho_Auth::throttle('verify', 120);
        $body = Chardho_Rest::body($request);
        $credential = self::normalize_credential($body['credentialId'] ?? '');
        if (mb_strlen($credential) < 4 || mb_strlen($credential) > 64) {
            throw Chardho_Error::unprocessable('Enter a valid credential ID');
        }
        return Chardho_Rest::ok(self::verify_payload($credential));
    }

    public static function qr(WP_REST_Request $request) {
        $credential = self::normalize_credential($request->get_param('credentialId'));
        $row = self::find_certificate($credential);
        if (!$row) {
            throw Chardho_Error::not_found('Certificate not found');
        }
        $query = $row['serial_no'] ? 'serial=' . rawurlencode($row['serial_no']) : 'credential=' . rawurlencode($row['id']);
        $target = home_url('/verify?' . $query);
        $format = (string) ($request->get_param('format') ?: 'svg');
        require_once CHARDHO_CORE_DIR . 'vendor/phpqrcode/phpqrcode.php';

        if ($format === 'png' && function_exists('imagecreate')) {
            ob_start();
            QRcode::png($target, false, QR_ECLEVEL_M, 8, 1, false, 0xFFFFFF, 0x0F172A);
            $png = ob_get_clean();
            Chardho_Rest::binary($png, 'image/png');
        }
        ob_start();
        QRcode::svg($target, false, QR_ECLEVEL_M, 8, 1, false, 0xFFFFFF, 0x0F172A);
        $svg = ob_get_clean();
        Chardho_Rest::binary($svg, 'image/svg+xml');
    }

    // ------------------------------------------------------------ Guidance
    public static function recommend(WP_REST_Request $request) {
        $body = Chardho_Rest::body($request);
        $answers = [
            'interest' => Chardho_Rest::enum($body, 'interest', ['software', 'data-ai', 'security', 'cloud', 'design', 'marketing']),
            'background' => Chardho_Rest::enum($body, 'background', ['school', 'graduate', 'working', 'non-tech']),
            'maths' => Chardho_Rest::enum($body, 'maths', ['strong', 'average', 'weak']),
            'goal' => Chardho_Rest::enum($body, 'goal', ['first-job', 'switch', 'salary', 'freelance', 'upskill']),
            'budget' => Chardho_Rest::enum($body, 'budget', ['value', 'standard', 'premium', 'flexible']),
        ];
        $courses = self::published_courses();
        if (!$courses) {
            throw Chardho_Error::not_found('The course catalog is being updated');
        }
        $result = Chardho_Guidance::recommend($courses, $answers);
        $message = $result['top']
            ? 'Best fit: ' . $result['top'][0]['course']['title'] . ' (' . $result['top'][0]['matchPercent'] . '% match)'
            : 'No programs matched that profile';
        return Chardho_Rest::ok($result, $message);
    }

    public static function ask(WP_REST_Request $request) {
        $body = Chardho_Rest::body($request);
        $message = Chardho_Rest::str($body, 'message', 1, 500);
        return Chardho_Rest::ok(Chardho_Guidance::answer(self::published_courses(), $message));
    }

    public static function lead(WP_REST_Request $request) {
        Chardho_Auth::throttle('public_write', 40);
        $body = Chardho_Rest::body($request);
        $name = Chardho_Rest::str($body, 'name', 2, 120);
        $phone = Chardho_Rest::phone($body);
        $email = Chardho_Rest::email($body);
        $recommended_id = Chardho_Rest::str($body, 'recommendedCourseId', 0, 64, false);
        $notes = Chardho_Rest::str($body, 'notes', 0, 500, false);
        $answers = isset($body['answers']) && is_array($body['answers']) ? $body['answers'] : [];
        if (empty($body['consent'])) {
            throw Chardho_Error::unprocessable('Accept the privacy notice so an advisor can contact you');
        }

        $courses = self::published_courses();
        $complete = isset($answers['interest'], $answers['background'], $answers['maths'], $answers['goal'], $answers['budget']);
        $course = null;
        $match = null;
        if ($recommended_id) {
            foreach ($courses as $item) {
                if ($item['id'] === $recommended_id) {
                    $course = $item;
                    break;
                }
            }
            if (!$course) {
                throw Chardho_Error::bad_request('That program is not available for guidance');
            }
        }

        if ($complete) {
            $result = Chardho_Guidance::recommend($courses, $answers);
            if (!$course) {
                $course = $result['top'][0]['course'] ?? null;
            }
            foreach ($result['top'] as $entry) {
                if ($course && $entry['course']['id'] === $course['id']) {
                    $match = $entry['matchPercent'];
                    break;
                }
            }
            if ($match === null) {
                $match = $result['top'][0]['matchPercent'] ?? null;
            }
        }
        if (!$course) {
            $course = $courses[0] ?? null;
        }

        $id = self::reference('GUI');
        $timestamp = Chardho_DB::now();
        Chardho_DB::run(
            'INSERT INTO ' . Chardho_DB::table('guidance_leads') . '
               (id, name, phone, email, interest, goal, background, budget, maths,
                recommended_course_id, recommended_course_title, match_percent,
                answers, notes, status, consent_at, policy_version, created_at, updated_at)
             VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %d, %s, %s, \'new\', %s, %s, %s, %s)',
            [
                $id, $name, $phone, $email,
                $answers['interest'] ?? null, $answers['goal'] ?? null, $answers['background'] ?? null,
                $answers['budget'] ?? null, $answers['maths'] ?? null,
                $course['id'] ?? null, $course['title'] ?? null, (int) $match,
                wp_json_encode($answers), $notes, $timestamp, self::POLICY_VERSION, $timestamp, $timestamp,
            ]
        );

        $row = Chardho_DB::get('SELECT * FROM ' . Chardho_DB::table('guidance_leads') . ' WHERE id = %s', [$id]);
        $first = explode(' ', $name)[0];
        return Chardho_Rest::ok(
            Chardho_Serializer::guidance_lead($row),
            'Thanks ' . $first . ' — an admissions advisor will call ' . $phone . ' within one working day with your ' . ($course['title'] ?? 'course') . ' plan.',
            201
        );
    }
}
