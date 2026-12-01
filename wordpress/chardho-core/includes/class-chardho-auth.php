<?php
defined('ABSPATH') || exit;

/**
 * Portal identity on top of WordPress accounts.
 *
 * - Accounts are created by an administrator (no public registration).
 * - A random bearer token is stored hashed; it works even when a proxy strips
 *   cookies, and it can be revoked per session.
 * - Portal routes accept only that token. A wp-admin login cookie is never
 *   enough on its own: the campus PIN would otherwise be bypassable.
 */
class Chardho_Auth {
    public static function register_roles(): void {
        if (!get_role('chardho_student')) {
            add_role('chardho_student', 'Chardho Student', ['read' => true]);
        }
        if (!get_role('chardho_faculty')) {
            add_role('chardho_faculty', 'Chardho Faculty', ['read' => true]);
        }
        if (!get_role('chardho_admin')) {
            // Deliberately not a WordPress administrator: the campus PIN is the
            // only way into the Chardho admin desk.
            add_role('chardho_admin', 'Chardho Administrator', ['read' => true]);
        }
    }

    public static function role_of(int $user_id): ?string {
        $user = get_userdata($user_id);
        if (!$user) {
            return null;
        }
        if (in_array('administrator', (array) $user->roles, true) || user_can($user, 'manage_options')) {
            return 'admin';
        }
        $meta = get_user_meta($user_id, 'chardho_role', true);
        if (in_array($meta, ['student', 'faculty', 'admin'], true)) {
            return $meta;
        }
        if (in_array('chardho_faculty', (array) $user->roles, true)) {
            return 'faculty';
        }
        if (in_array('chardho_student', (array) $user->roles, true)) {
            return 'student';
        }
        return null;
    }

    public static function is_active(int $user_id): bool {
        if (get_user_meta($user_id, 'chardho_active', true) === '0') {
            return false;
        }
        $user = get_userdata($user_id);
        return $user && self::role_of($user_id) !== null;
    }

    public static function normalize_phone($value): ?string {
        $raw = trim((string) $value);
        if ($raw === '') {
            return null;
        }
        $digits = preg_replace('/\D+/', '', $raw);
        if (strlen($digits) < 10) {
            return null;
        }
        if (strlen($digits) === 10) {
            return '+91' . $digits;
        }
        if (strlen($digits) === 11 && $digits[0] === '0') {
            return '+91' . substr($digits, 1);
        }
        if (strlen($digits) === 12 && strpos($digits, '91') === 0) {
            return '+' . $digits;
        }
        return '+' . $digits;
    }

    /** Find an account for a portal, by email, roll number or mobile. */
    public static function find_user(string $role, string $identifier): ?WP_User {
        $value = trim($identifier);
        if ($value === '') {
            return null;
        }

        if (strpos($value, '@') !== false) {
            $user = get_user_by('email', $value);
            if ($user && self::role_of($user->ID) === $role && self::is_active($user->ID)) {
                return $user;
            }
            return null;
        }

        if ($role === 'student') {
            $by_roll = get_users([
                'meta_key' => 'chardho_roll_no',
                'meta_value' => $value,
                'number' => 5,
            ]);
            foreach ($by_roll as $candidate) {
                if (self::role_of($candidate->ID) === 'student' && self::is_active($candidate->ID)) {
                    return $candidate;
                }
            }
        }

        $phone = self::normalize_phone($value);
        if (!$phone) {
            return null;
        }
        $candidates = get_users([
            'meta_key' => 'chardho_phone',
            'number' => 500,
            'orderby' => 'ID',
            'order' => 'ASC',
        ]);
        foreach ($candidates as $candidate) {
            if (self::role_of($candidate->ID) !== $role || !self::is_active($candidate->ID)) {
                continue;
            }
            if (self::normalize_phone(get_user_meta($candidate->ID, 'chardho_phone', true)) === $phone) {
                return $candidate;
            }
        }
        return null;
    }

    public static function issue_session(int $user_id): array {
        global $wpdb;
        $token = bin2hex(random_bytes(32));
        $now = Chardho_DB::now();
        $expires = gmdate('Y-m-d\TH:i:s.000\Z', time() + 12 * HOUR_IN_SECONDS);
        $wpdb->insert(Chardho_DB::table('sessions'), [
            'user_id' => $user_id,
            'token_hash' => hash('sha256', $token),
            'created_at' => $now,
            'expires_at' => $expires,
            'revoked_at' => null,
            'ip' => self::client_ip(),
            'user_agent' => substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
        ]);
        $GLOBALS['chardho_session_id'] = (int) $wpdb->insert_id;
        $GLOBALS['chardho_auth_token'] = $token;
        return ['token' => $token, 'expiresAt' => $expires];
    }

    public static function revoke_current(): void {
        global $wpdb;
        $session_id = (int) ($GLOBALS['chardho_session_id'] ?? 0);
        if ($session_id) {
            $wpdb->update(Chardho_DB::table('sessions'), ['revoked_at' => Chardho_DB::now()], ['id' => $session_id]);
        }
    }

    public static function revoke_user_sessions(int $user_id): void {
        global $wpdb;
        $wpdb->query($wpdb->prepare(
            'UPDATE ' . Chardho_DB::table('sessions') . ' SET revoked_at = %s WHERE user_id = %d AND revoked_at IS NULL',
            Chardho_DB::now(),
            $user_id
        ));
    }

    public static function determine_current_user($user_id) {
        if (isset($GLOBALS['chardho_determining_user'])) {
            return $user_id;
        }
        $GLOBALS['chardho_determining_user'] = true;
        $token = self::bearer_token();
        $resolved = 0;

        if ($token) {
            $row = Chardho_DB::get(
                'SELECT * FROM ' . Chardho_DB::table('sessions') . ' WHERE token_hash = %s LIMIT 1',
                [hash('sha256', $token)]
            );
            if ($row && empty($row['revoked_at']) && $row['expires_at'] > Chardho_DB::now()) {
                $resolved = (int) $row['user_id'];
                $GLOBALS['chardho_session_id'] = (int) $row['id'];
                $GLOBALS['chardho_auth_via'] = 'token';
            }
        }

        if (!$resolved && $user_id) {
            $GLOBALS['chardho_auth_via'] = 'cookie';
            $resolved = (int) $user_id;
        }

        $GLOBALS['chardho_determining_user'] = false;
        return $resolved ?: (int) $user_id;
    }

    /** True for the plugin's own REST namespace, including ?rest_route= URLs. */
    public static function is_chardho_rest_request(): bool {
        $route = '';
        if (isset($GLOBALS['wp']) && is_object($GLOBALS['wp']) && isset($GLOBALS['wp']->query_vars['rest_route'])) {
            $route = (string) $GLOBALS['wp']->query_vars['rest_route'];
        } elseif (isset($_GET['rest_route'])) {
            $route = (string) $_GET['rest_route'];
        }
        return strpos('/' . ltrim($route, '/'), '/chardho/v1/') === 0;
    }

    public static function bearer_token(): ?string {
        $header = '';
        foreach (['HTTP_AUTHORIZATION', 'REDIRECT_HTTP_AUTHORIZATION'] as $key) {
            if (!empty($_SERVER[$key])) {
                $header = (string) $_SERVER[$key];
                break;
            }
        }
        if ($header && preg_match('/^Bearer\s+(.+)$/i', trim($header), $match)) {
            return trim($match[1]);
        }
        if (!empty($_SERVER['HTTP_X_CHARDHO_TOKEN'])) {
            return trim((string) $_SERVER['HTTP_X_CHARDHO_TOKEN']);
        }
        if (function_exists('getallheaders')) {
            $headers = getallheaders();
            foreach ((array) $headers as $name => $value) {
                $lower = strtolower((string) $name);
                if ($lower === 'x-chardho-token' && $value !== '') {
                    return trim((string) $value);
                }
                if ($lower === 'authorization' && preg_match('/^Bearer\s+(.+)$/i', (string) $value, $match)) {
                    return trim($match[1]);
                }
            }
        }
        return null;
    }

    /** Every protected route goes through here. */
    public static function require(?string $role = null): WP_User {
        $user_id = get_current_user_id();
        if (!$user_id) {
            throw Chardho_Error::unauthorized('Sign in to continue');
        }
        if (!self::is_active($user_id)) {
            throw Chardho_Error::unauthorized('This account is not active. Contact the campus office.');
        }
        $actual = self::role_of($user_id);
        if (!$actual) {
            throw Chardho_Error::forbidden('This account is not linked to a Chardho portal');
        }
        if ($role && $actual !== $role) {
            throw Chardho_Error::forbidden('This portal is not available for your role');
        }

        // Portal access requires a session token issued after the portal login
        // (including the admin PIN). A wp-admin cookie alone must never reach
        // these endpoints, otherwise the campus PIN could be bypassed.
        if (($GLOBALS['chardho_auth_via'] ?? '') !== 'token') {
            throw Chardho_Error::unauthorized('Sign in to the portal with your campus account');
        }

        $user = get_userdata($user_id);
        if (!$user) {
            throw Chardho_Error::unauthorized();
        }
        return $user;
    }

    public static function issue_otp(int $user_id, string $purpose = 'login'): string {
        global $wpdb;
        $code = (string) random_int(100000, 999999);
        $wpdb->insert(Chardho_DB::table('otp_codes'), [
            'user_id' => $user_id,
            'code_hash' => hash_hmac('sha256', $code, wp_salt('auth')),
            'purpose' => $purpose,
            'attempts' => 0,
            'expires_at' => gmdate('Y-m-d\TH:i:s.000\Z', time() + 600),
            'created_at' => Chardho_DB::now(),
        ]);
        return $code;
    }

    public static function verify_otp(int $user_id, string $code, string $purpose = 'login'): bool {
        $demo = (string) get_option('chardho_demo_otp', '515201');
        if (get_option('chardho_demo_mode') && hash_equals($demo, $code)) {
            return true;
        }
        $row = Chardho_DB::get(
            'SELECT * FROM ' . Chardho_DB::table('otp_codes') . '
             WHERE user_id = %d AND purpose = %s AND consumed_at IS NULL
             ORDER BY id DESC LIMIT 1',
            [$user_id, $purpose]
        );
        if (!$row) {
            return false;
        }
        if ($row['expires_at'] <= Chardho_DB::now()) {
            return false;
        }
        if ((int) $row['attempts'] >= 5) {
            return false;
        }
        $expected = hash_hmac('sha256', $code, wp_salt('auth'));
        if (!hash_equals($row['code_hash'], $expected)) {
            global $wpdb;
            $wpdb->query($wpdb->prepare(
                'UPDATE ' . Chardho_DB::table('otp_codes') . ' SET attempts = attempts + 1 WHERE id = %d',
                (int) $row['id']
            ));
            return false;
        }
        global $wpdb;
        $wpdb->update(Chardho_DB::table('otp_codes'), ['consumed_at' => Chardho_DB::now()], ['id' => (int) $row['id']]);
        return true;
    }

    /** Simple per-IP limiter backed by transients (works without object cache). */
    public static function throttle(string $bucket, int $limit, int $window = 900): void {
        $ip = self::client_ip();
        $key = 'chardho_throttle_' . md5($bucket . '|' . $ip);
        $count = (int) get_transient($key);
        if ($count >= $limit) {
            throw new Chardho_Error(429, 'rate_limited', 'Too many attempts. Wait a few minutes and try again.');
        }
        set_transient($key, $count + 1, $window);
    }

    public static function clear_throttle(string $bucket): void {
        delete_transient('chardho_throttle_' . md5($bucket . '|' . self::client_ip()));
    }

    public static function client_ip(): string {
        foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'] as $key) {
            if (!empty($_SERVER[$key])) {
                $value = trim(explode(',', (string) $_SERVER[$key])[0]);
                if (filter_var($value, FILTER_VALIDATE_IP)) {
                    return $value;
                }
            }
        }
        return 'unknown';
    }
}
