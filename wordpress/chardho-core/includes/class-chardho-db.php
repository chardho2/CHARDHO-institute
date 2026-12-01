<?php
defined('ABSPATH') || exit;

/**
 * Custom tables and the demo campus import.
 *
 * WordPress owns accounts (wp_users + roles); everything the institute needs
 * beyond an account lives in chardho_* tables created with dbDelta so the same
 * code installs cleanly on MySQL, MariaDB and the SQLite test sandbox.
 */
class Chardho_DB {
    public static function table(string $name): string {
        global $wpdb;
        return $wpdb->prefix . 'chardho_' . $name;
    }

    public static function install(): void {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';

        $charset = $wpdb->get_charset_collate();
        $sessions = self::table('sessions');
        $otp = self::table('otp_codes');
        $courses = self::table('courses');
        $faculty = self::table('faculty');
        $announcements = self::table('announcements');
        $enrollments = self::table('enrollments');
        $enquiries = self::table('enquiries');
        $certificates = self::table('certificates');
        $notes = self::table('faculty_notes');
        $leads = self::table('guidance_leads');
        $documents = self::table('student_documents');
        $classes = self::table('class_sessions');
        $attendance = self::table('attendance');

        $sql = [];

        $sql[] = "CREATE TABLE $sessions (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  user_id bigint(20) unsigned NOT NULL,
  token_hash char(64) NOT NULL,
  created_at varchar(32) NOT NULL,
  expires_at varchar(32) NOT NULL,
  revoked_at varchar(32) DEFAULT NULL,
  ip varchar(64) DEFAULT NULL,
  user_agent varchar(255) DEFAULT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY token_hash (token_hash),
  KEY user_id (user_id)
) $charset;";

        $sql[] = "CREATE TABLE $otp (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  user_id bigint(20) unsigned NOT NULL,
  code_hash char(64) NOT NULL,
  purpose varchar(20) NOT NULL DEFAULT 'login',
  attempts int(11) NOT NULL DEFAULT 0,
  expires_at varchar(32) NOT NULL,
  consumed_at varchar(32) DEFAULT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  KEY user_lookup (user_id,purpose)
) $charset;";

        $sql[] = "CREATE TABLE $courses (
  id varchar(64) NOT NULL,
  title varchar(160) NOT NULL,
  category varchar(60) NOT NULL,
  duration varchar(60) NOT NULL,
  instructor varchar(120) NOT NULL,
  with_placements bigint(20) NOT NULL DEFAULT 0,
  without_placements bigint(20) NOT NULL DEFAULT 0,
  cert_prefix varchar(64) NOT NULL,
  image varchar(200) NOT NULL DEFAULT 'logo.png',
  summary text NOT NULL,
  modules longtext NOT NULL,
  is_published tinyint(1) NOT NULL DEFAULT 1,
  sort_order int(11) NOT NULL DEFAULT 0,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  KEY category_published (category,is_published)
) $charset;";

        $sql[] = "CREATE TABLE $faculty (
  id varchar(64) NOT NULL,
  user_id bigint(20) unsigned DEFAULT NULL,
  name varchar(120) NOT NULL,
  role varchar(160) NOT NULL,
  experience varchar(120) NOT NULL DEFAULT '',
  skills varchar(255) NOT NULL DEFAULT '',
  sort_order int(11) NOT NULL DEFAULT 0,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  KEY user_id (user_id)
) $charset;";

        $sql[] = "CREATE TABLE $announcements (
  id varchar(64) NOT NULL,
  tag varchar(40) NOT NULL,
  title varchar(200) NOT NULL,
  body text NOT NULL,
  is_published tinyint(1) NOT NULL DEFAULT 1,
  created_by bigint(20) unsigned DEFAULT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  KEY timeline (is_published,created_at)
) $charset;";

        $sql[] = "CREATE TABLE $enrollments (
  id varchar(64) NOT NULL,
  user_id bigint(20) unsigned DEFAULT NULL,
  student_name varchar(120) NOT NULL,
  phone varchar(32) NOT NULL,
  email varchar(160) DEFAULT NULL,
  course_id varchar(64) NOT NULL,
  course_title varchar(160) NOT NULL,
  track varchar(32) NOT NULL DEFAULT 'With Placements',
  amount_inr bigint(20) NOT NULL DEFAULT 0,
  payment_method varchar(32) NOT NULL DEFAULT 'UPI / QR',
  status varchar(20) NOT NULL DEFAULT 'pending',
  notes text NULL,
  terms_accepted_at varchar(32) DEFAULT NULL,
  policy_version varchar(20) DEFAULT NULL,
  qualification_level varchar(60) DEFAULT NULL,
  qualification_institution varchar(160) DEFAULT NULL,
  qualification_year int(11) DEFAULT NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  KEY user_id (user_id),
  KEY course_id (course_id),
  KEY timeline (created_at)
) $charset;";

        $sql[] = "CREATE TABLE $enquiries (
  id varchar(64) NOT NULL,
  name varchar(120) NOT NULL,
  phone varchar(32) NOT NULL,
  email varchar(160) DEFAULT NULL,
  course varchar(160) DEFAULT NULL,
  message text NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'new',
  consent_at varchar(32) DEFAULT NULL,
  policy_version varchar(20) DEFAULT NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  KEY timeline (status,created_at)
) $charset;";

        $sql[] = "CREATE TABLE $certificates (
  id varchar(64) NOT NULL,
  serial_no varchar(64) DEFAULT NULL,
  user_id bigint(20) unsigned DEFAULT NULL,
  student_name varchar(120) NOT NULL,
  course_id varchar(64) DEFAULT NULL,
  course_title varchar(160) NOT NULL,
  issued_on varchar(60) NOT NULL,
  grade varchar(60) NOT NULL DEFAULT 'A+ (Distinction)',
  status varchar(20) NOT NULL DEFAULT 'active',
  created_by bigint(20) unsigned DEFAULT NULL,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY serial_no (serial_no),
  KEY user_id (user_id),
  KEY timeline (created_at)
) $charset;";

        $sql[] = "CREATE TABLE $notes (
  id varchar(64) NOT NULL,
  faculty_user_id bigint(20) unsigned NOT NULL,
  course_id varchar(64) DEFAULT NULL,
  title varchar(200) NOT NULL,
  body text NOT NULL,
  is_published tinyint(1) NOT NULL DEFAULT 1,
  created_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  KEY faculty_user_id (faculty_user_id),
  KEY course_id (course_id)
) $charset;";

        $sql[] = "CREATE TABLE $leads (
  id varchar(64) NOT NULL,
  name varchar(120) NOT NULL,
  phone varchar(32) NOT NULL,
  email varchar(160) DEFAULT NULL,
  interest varchar(40) DEFAULT NULL,
  goal varchar(40) DEFAULT NULL,
  background varchar(40) DEFAULT NULL,
  budget varchar(40) DEFAULT NULL,
  maths varchar(40) DEFAULT NULL,
  recommended_course_id varchar(64) DEFAULT NULL,
  recommended_course_title varchar(160) DEFAULT NULL,
  match_percent int(11) DEFAULT NULL,
  answers text NULL,
  notes text NULL,
  status varchar(20) NOT NULL DEFAULT 'new',
  consent_at varchar(32) DEFAULT NULL,
  policy_version varchar(20) DEFAULT NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  KEY timeline (status,created_at)
) $charset;";

        $sql[] = "CREATE TABLE $documents (
  id varchar(64) NOT NULL,
  enrollment_id varchar(64) NOT NULL,
  doc_type varchar(40) NOT NULL,
  original_name varchar(200) NOT NULL,
  mime_type varchar(100) NOT NULL,
  size_bytes bigint(20) NOT NULL DEFAULT 0,
  sha256 char(64) NOT NULL,
  storage_key varchar(120) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'pending',
  review_notes text NULL,
  reviewed_by bigint(20) unsigned DEFAULT NULL,
  reviewed_at varchar(32) DEFAULT NULL,
  uploaded_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY enrollment_type (enrollment_id,doc_type),
  KEY timeline (status,uploaded_at)
) $charset;";

        $sql[] = "CREATE TABLE $classes (
  id varchar(64) NOT NULL,
  course_id varchar(64) NOT NULL,
  batch varchar(20) NOT NULL,
  day_of_week int(11) NOT NULL,
  start_time varchar(5) NOT NULL,
  end_time varchar(5) NOT NULL,
  room varchar(60) NOT NULL,
  title varchar(120) NOT NULL,
  is_published tinyint(1) NOT NULL DEFAULT 1,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY slot (course_id,batch,day_of_week,start_time),
  KEY day_lookup (day_of_week,is_published)
) $charset;";

        $sql[] = "CREATE TABLE $attendance (
  id varchar(64) NOT NULL,
  class_session_id varchar(64) NOT NULL,
  enrollment_id varchar(64) NOT NULL,
  attendance_date varchar(10) NOT NULL,
  status varchar(20) NOT NULL,
  notes varchar(255) DEFAULT NULL,
  marked_by bigint(20) unsigned DEFAULT NULL,
  marked_at varchar(32) NOT NULL,
  created_at varchar(32) NOT NULL,
  updated_at varchar(32) NOT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY roll_call (class_session_id,enrollment_id,attendance_date),
  KEY date_lookup (attendance_date),
  KEY enrollment_id (enrollment_id)
) $charset;";

        foreach ($sql as $statement) {
            dbDelta($statement);
        }

        update_option('chardho_db_version', CHARDHO_DB_VERSION);
    }

    public static function maybe_upgrade(): void {
        if (get_option('chardho_db_version') !== CHARDHO_DB_VERSION) {
            self::install();
            self::seed();
        }
    }

    public static function now(): string {
        return gmdate('Y-m-d\TH:i:s.000\Z');
    }

    public static function prepare(string $sql, array $params = []) {
        global $wpdb;
        if (!$params) {
            return $sql;
        }
        return $wpdb->prepare($sql, $params);
    }

    public static function all(string $sql, array $params = []): array {
        global $wpdb;
        $rows = $wpdb->get_results(self::prepare($sql, $params), ARRAY_A);
        return is_array($rows) ? $rows : [];
    }

    public static function get(string $sql, array $params = []) {
        global $wpdb;
        $row = $wpdb->get_row(self::prepare($sql, $params), ARRAY_A);
        return is_array($row) ? $row : null;
    }

    public static function value(string $sql, array $params = []) {
        global $wpdb;
        return $wpdb->get_var(self::prepare($sql, $params));
    }

    public static function run(string $sql, array $params = []) {
        global $wpdb;
        return $wpdb->query(self::prepare($sql, $params));
    }

    /** Escape a LIKE needle without trusting the request. */
    public static function like(string $value): string {
        global $wpdb;
        return '%' . $wpdb->esc_like($value) . '%';
    }

    public static function count(string $table, string $where = '1=1', array $params = []): int {
        return (int) self::value('SELECT COUNT(*) FROM ' . self::table($table) . " WHERE $where", $params);
    }

    // ------------------------------------------------------------------ Seed
    public static function seed(bool $force = false): void {
        if (!$force && get_option('chardho_seeded')) {
            return;
        }
        $file = CHARDHO_CORE_DIR . 'data/demo.json';
        if (!file_exists($file)) {
            return;
        }
        $data = json_decode((string) file_get_contents($file), true);
        if (!is_array($data)) {
            return;
        }

        $user_map = [];
        foreach (($data['users'] ?? []) as $user) {
            $user_map[$user['id']] = self::seed_user($user);
        }
        $map_user = static function ($old) use ($user_map) {
            return $old && isset($user_map[$old]) ? (int) $user_map[$old] : null;
        };

        $timestamp = $data['meta']['exportedAt'] ?? self::now();
        if (strpos($timestamp, 'T') === false) {
            $timestamp = self::now();
        }

        foreach (($data['courses'] ?? []) as $row) {
            self::insert_ignore('courses', [
                'id' => $row['id'],
                'title' => $row['title'],
                'category' => $row['category'],
                'duration' => $row['duration'],
                'instructor' => $row['instructor'],
                'with_placements' => (int) $row['with_placements'],
                'without_placements' => (int) $row['without_placements'],
                'cert_prefix' => $row['cert_prefix'],
                'image' => $row['image'],
                'summary' => $row['summary'],
                'modules' => is_string($row['modules']) ? $row['modules'] : wp_json_encode($row['modules']),
                'is_published' => (int) $row['is_published'],
                'sort_order' => (int) $row['sort_order'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at'],
            ]);
        }

        foreach (($data['faculty'] ?? []) as $row) {
            self::insert_ignore('faculty', [
                'id' => $row['id'],
                'user_id' => $map_user($row['user_id']),
                'name' => $row['name'],
                'role' => $row['role'],
                'experience' => $row['experience'],
                'skills' => $row['skills'],
                'sort_order' => (int) $row['sort_order'],
                'created_at' => $row['created_at'],
            ]);
        }

        foreach (($data['announcements'] ?? []) as $row) {
            self::insert_ignore('announcements', [
                'id' => $row['id'],
                'tag' => $row['tag'],
                'title' => $row['title'],
                'body' => $row['body'],
                'is_published' => (int) $row['is_published'],
                'created_by' => $map_user($row['created_by']),
                'created_at' => $row['created_at'],
            ]);
        }

        foreach (($data['enrollments'] ?? []) as $row) {
            self::insert_ignore('enrollments', [
                'id' => $row['id'],
                'user_id' => $map_user($row['user_id']),
                'student_name' => $row['student_name'],
                'phone' => $row['phone'],
                'email' => $row['email'],
                'course_id' => $row['course_id'],
                'course_title' => $row['course_title'],
                'track' => $row['track'],
                'amount_inr' => (int) $row['amount_inr'],
                'payment_method' => $row['payment_method'],
                'status' => $row['status'],
                'notes' => $row['notes'],
                'terms_accepted_at' => $row['terms_accepted_at'],
                'policy_version' => $row['policy_version'],
                'qualification_level' => $row['qualification_level'],
                'qualification_institution' => $row['qualification_institution'],
                'qualification_year' => $row['qualification_year'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at'],
            ]);
        }

        foreach (($data['enquiries'] ?? []) as $row) {
            self::insert_ignore('enquiries', [
                'id' => $row['id'],
                'name' => $row['name'],
                'phone' => $row['phone'],
                'email' => $row['email'],
                'course' => $row['course'],
                'message' => $row['message'],
                'status' => $row['status'],
                'consent_at' => $row['consent_at'],
                'policy_version' => $row['policy_version'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at'],
            ]);
        }

        foreach (($data['certificates'] ?? []) as $row) {
            self::insert_ignore('certificates', [
                'id' => $row['id'],
                'serial_no' => $row['serial_no'],
                'user_id' => $map_user($row['user_id']),
                'student_name' => $row['student_name'],
                'course_id' => $row['course_id'],
                'course_title' => $row['course_title'],
                'issued_on' => $row['issued_on'],
                'grade' => $row['grade'],
                'status' => $row['status'],
                'created_by' => $map_user($row['created_by']),
                'created_at' => $row['created_at'],
            ]);
        }

        foreach (($data['faculty_notes'] ?? []) as $row) {
            self::insert_ignore('faculty_notes', [
                'id' => $row['id'],
                'faculty_user_id' => $map_user($row['faculty_user_id']),
                'course_id' => $row['course_id'],
                'title' => $row['title'],
                'body' => $row['body'],
                'is_published' => (int) $row['is_published'],
                'created_at' => $row['created_at'],
            ]);
        }

        foreach (($data['guidance_leads'] ?? []) as $row) {
            self::insert_ignore('guidance_leads', [
                'id' => $row['id'],
                'name' => $row['name'],
                'phone' => $row['phone'],
                'email' => $row['email'],
                'interest' => $row['interest'],
                'goal' => $row['goal'],
                'background' => $row['background'],
                'budget' => $row['budget'],
                'maths' => $row['maths'],
                'recommended_course_id' => $row['recommended_course_id'],
                'recommended_course_title' => $row['recommended_course_title'],
                'match_percent' => $row['match_percent'],
                'answers' => is_string($row['answers']) ? $row['answers'] : wp_json_encode($row['answers']),
                'notes' => $row['notes'],
                'status' => $row['status'],
                'consent_at' => $row['consent_at'],
                'policy_version' => $row['policy_version'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at'],
            ]);
        }

        foreach (($data['class_sessions'] ?? []) as $row) {
            self::insert_ignore('class_sessions', [
                'id' => $row['id'],
                'course_id' => $row['course_id'],
                'batch' => $row['batch'],
                'day_of_week' => (int) $row['day_of_week'],
                'start_time' => $row['start_time'],
                'end_time' => $row['end_time'],
                'room' => $row['room'],
                'title' => $row['title'],
                'is_published' => (int) $row['is_published'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at'],
            ]);
        }

        foreach (($data['attendance'] ?? []) as $row) {
            self::insert_ignore('attendance', [
                'id' => $row['id'],
                'class_session_id' => $row['class_session_id'],
                'enrollment_id' => $row['enrollment_id'],
                'attendance_date' => $row['attendance_date'],
                'status' => $row['status'],
                'notes' => $row['notes'],
                'marked_by' => $map_user($row['marked_by']),
                'marked_at' => $row['marked_at'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at'],
            ]);
        }

        update_option('chardho_seeded', gmdate('c'));
        update_option('chardho_admin_pin', get_option('chardho_admin_pin') ?: '5152');
        update_option('chardho_demo_otp', '515201');
        update_option('chardho_demo_mode', 1);
    }

    private static function insert_ignore(string $table, array $row): void {
        global $wpdb;
        $name = self::table($table);
        $columns = implode(',', array_map(static fn($column) => "`$column`", array_keys($row)));
        $placeholders = [];
        $values = [];
        foreach ($row as $value) {
            if ($value === null) {
                // $wpdb->prepare() turns null into an empty string, which MySQL
                // rejects for integer columns in strict mode.
                $placeholders[] = 'NULL';
            } else {
                $placeholders[] = '%s';
                $values[] = $value;
            }
        }
        $sql = "INSERT IGNORE INTO $name ($columns) VALUES (" . implode(',', $placeholders) . ')';
        $wpdb->query($values ? $wpdb->prepare($sql, $values) : $sql);
    }

    private static function seed_user(array $user): int {
        $existing = get_user_by('email', $user['email']);
        $role = $user['role'] === 'admin' ? 'chardho_admin'
            : ($user['role'] === 'faculty' ? 'chardho_faculty' : 'chardho_student');

        $user_id = 0;
        if ($existing) {
            $user_id = (int) $existing->ID;
            $existing->set_role($role);
            if (!empty($user['demo_password'])) {
                wp_set_password($user['demo_password'], $user_id);
            }
        } else {
            $base = sanitize_user(strstr($user['email'], '@', true), true) ?: 'chardho-user';
            $login = $base;
            $suffix = 1;
            while (username_exists($login)) {
                $suffix++;
                $login = $base . '-' . $suffix;
            }
            $user_id = wp_insert_user([
                'user_login' => $login,
                'user_email' => $user['email'],
                'display_name' => $user['name'],
                'first_name' => $user['name'],
                'user_pass' => $user['demo_password'] ?: wp_generate_password(24),
                'role' => $role,
            ]);
            if (is_wp_error($user_id)) {
                error_log('[chardho] seed user failed: ' . $user_id->get_error_message());
                return 0;
            }
        }

        update_user_meta($user_id, 'chardho_role', $user['role']);
        update_user_meta($user_id, 'chardho_phone', $user['phone'] ?: '');
        update_user_meta($user_id, 'chardho_roll_no', $user['roll_no'] ?: '');
        update_user_meta($user_id, 'chardho_department', $user['department'] ?: '');
        update_user_meta($user_id, 'chardho_active', !empty($user['is_active']) ? '1' : '0');
        update_user_meta($user_id, 'chardho_seeded_at', $user['created_at'] ?: self::now());
        return $user_id;
    }
}
