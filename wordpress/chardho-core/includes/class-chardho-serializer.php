<?php
defined('ABSPATH') || exit;

/** Row -> public API shapes (camelCase, no secrets). */
class Chardho_Serializer {
    public static function user($user): ?array {
        if (!$user instanceof WP_User) {
            $user = get_userdata((int) $user);
        }
        if (!$user) {
            return null;
        }
        $created = get_user_meta($user->ID, 'chardho_seeded_at', true);
        return [
            'id' => (int) $user->ID,
            'role' => Chardho_Auth::role_of($user->ID),
            'name' => $user->display_name,
            'email' => $user->user_email,
            'phone' => get_user_meta($user->ID, 'chardho_phone', true) ?: null,
            'rollNo' => get_user_meta($user->ID, 'chardho_roll_no', true) ?: null,
            'department' => get_user_meta($user->ID, 'chardho_department', true) ?: null,
            'isActive' => get_user_meta($user->ID, 'chardho_active', true) !== '0',
            'createdAt' => $created ?: mysql2date('c', $user->user_registered),
        ];
    }

    public static function modules($value): array {
        if (is_array($value)) {
            return $value;
        }
        $parsed = json_decode((string) $value, true);
        return is_array($parsed) ? $parsed : [];
    }

    public static function course(?array $row): ?array {
        if (!$row) {
            return null;
        }
        return [
            'id' => $row['id'],
            'title' => $row['title'],
            'category' => $row['category'],
            'duration' => $row['duration'],
            'instructor' => $row['instructor'],
            'withPlacements' => (int) $row['with_placements'],
            'withoutPlacements' => (int) $row['without_placements'],
            'certPrefix' => $row['cert_prefix'],
            'image' => $row['image'],
            'summary' => $row['summary'],
            'modules' => self::modules($row['modules']),
            'isPublished' => (bool) $row['is_published'],
            'createdAt' => $row['created_at'],
            'updatedAt' => $row['updated_at'],
        ];
    }

    public static function faculty(?array $row): ?array {
        if (!$row) {
            return null;
        }
        return [
            'id' => $row['id'],
            'name' => $row['name'],
            'role' => $row['role'],
            'experience' => $row['experience'],
            'skills' => $row['skills'],
        ];
    }

    public static function announcement(?array $row): ?array {
        if (!$row) {
            return null;
        }
        return [
            'id' => $row['id'],
            'tag' => $row['tag'],
            'title' => $row['title'],
            'body' => $row['body'],
            'createdAt' => $row['created_at'],
        ];
    }

    public static function class_session(?array $row): ?array {
        if (!$row) {
            return null;
        }
        return [
            'id' => $row['id'],
            'courseId' => $row['course_id'],
            'courseTitle' => $row['course_title'] ?? null,
            'instructor' => $row['instructor'] ?? null,
            'batch' => $row['batch'],
            'dayOfWeek' => (int) $row['day_of_week'],
            'startTime' => $row['start_time'],
            'endTime' => $row['end_time'],
            'room' => $row['room'],
            'title' => $row['title'],
            'isPublished' => (bool) $row['is_published'],
            'createdAt' => $row['created_at'],
            'updatedAt' => $row['updated_at'],
        ];
    }

    public static function enrollment(?array $row): ?array {
        if (!$row) {
            return null;
        }
        return [
            'id' => $row['id'],
            'reference' => $row['id'],
            'studentName' => $row['student_name'],
            'phone' => $row['phone'],
            'email' => $row['email'],
            'courseId' => $row['course_id'],
            'courseTitle' => $row['course_title'],
            'track' => $row['track'],
            'amount' => (int) $row['amount_inr'],
            'paymentMethod' => $row['payment_method'],
            'status' => $row['status'],
            'notes' => $row['notes'],
            'termsAcceptedAt' => $row['terms_accepted_at'] ?: null,
            'policyVersion' => $row['policy_version'] ?: null,
            'qualification' => [
                'level' => $row['qualification_level'] ?: null,
                'institution' => $row['qualification_institution'] ?: null,
                'year' => $row['qualification_year'] !== null ? (int) $row['qualification_year'] : null,
            ],
            'createdAt' => $row['created_at'],
            'updatedAt' => $row['updated_at'],
        ];
    }

    public static function enquiry(?array $row): ?array {
        if (!$row) {
            return null;
        }
        return [
            'id' => $row['id'],
            'name' => $row['name'],
            'phone' => $row['phone'],
            'email' => $row['email'],
            'course' => $row['course'],
            'message' => $row['message'],
            'status' => $row['status'],
            'consentAt' => $row['consent_at'] ?: null,
            'policyVersion' => $row['policy_version'] ?: null,
            'createdAt' => $row['created_at'],
            'updatedAt' => $row['updated_at'],
        ];
    }

    public static function certificate(?array $row): ?array {
        if (!$row) {
            return null;
        }
        $query = $row['serial_no'] ? 'serial=' . rawurlencode($row['serial_no']) : 'credential=' . rawurlencode($row['id']);
        $path = wp_make_link_relative(home_url('/verify?' . $query));
        return [
            'id' => $row['id'],
            'credentialId' => $row['id'],
            'serialNumber' => $row['serial_no'] ?: null,
            'verificationPath' => $path,
            'qrCodePath' => '/api/certificates/' . rawurlencode($row['id']) . '/qr',
            'studentName' => $row['student_name'],
            'courseId' => $row['course_id'],
            'course' => $row['course_title'],
            'issuedOn' => $row['issued_on'],
            'grade' => $row['grade'],
            'status' => $row['status'],
            'createdAt' => $row['created_at'],
        ];
    }

    public static function note(?array $row): ?array {
        if (!$row) {
            return null;
        }
        return [
            'id' => $row['id'],
            'facultyUserId' => (int) $row['faculty_user_id'],
            'courseId' => $row['course_id'],
            'title' => $row['title'],
            'body' => $row['body'],
            'isPublished' => (bool) $row['is_published'],
            'createdAt' => $row['created_at'],
        ];
    }

    public static function guidance_lead(?array $row): ?array {
        if (!$row) {
            return null;
        }
        $answers = json_decode((string) ($row['answers'] ?? '{}'), true);
        if (!is_array($answers)) {
            $answers = [];
        }
        return [
            'id' => $row['id'],
            'name' => $row['name'],
            'phone' => $row['phone'],
            'email' => $row['email'],
            'interest' => $row['interest'],
            'goal' => $row['goal'],
            'background' => $row['background'],
            'budget' => $row['budget'],
            'maths' => $row['maths'],
            'recommendedCourseId' => $row['recommended_course_id'],
            'recommendedCourseTitle' => $row['recommended_course_title'],
            'matchPercent' => $row['match_percent'] !== null ? (int) $row['match_percent'] : null,
            'answers' => $answers,
            'notes' => $row['notes'],
            'status' => $row['status'],
            'consentAt' => $row['consent_at'] ?: null,
            'policyVersion' => $row['policy_version'] ?: null,
            'createdAt' => $row['created_at'],
            'updatedAt' => $row['updated_at'],
        ];
    }
}
