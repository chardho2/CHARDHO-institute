<?php
defined('ABSPATH') || exit;

/** Access requests are private records, not WordPress users or login credentials. */
class Chardho_Access_Requests {
    public static function register_type(): void {
        register_post_type('chardho_access_req', [
            'public' => false, 'show_ui' => false, 'show_in_rest' => false,
            'exclude_from_search' => true, 'supports' => [],
        ]);
    }

    private static function rate_limit(): void {
        // Use the direct peer address, not client-supplied forwarding headers.
        // Hosts behind a shared proxy may share this budget across visitors.
        $peer = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
        $key = 'chardho_access_limit_' . md5($peer);
        $count = (int) get_transient($key);
        if ($count >= 30) {
            throw new Chardho_Error(429, 'rate_limited', 'Too many requests. Please try again later.');
        }
        set_transient($key, $count + 1, HOUR_IN_SECONDS);
    }

    private static function submit_data(array $body, bool $google_verified = false) {
        $name = sanitize_text_field(Chardho_Rest::str($body, 'name', 2, 120));
        if (mb_strlen($name) < 2) {
            throw Chardho_Error::unprocessable('Enter your full name');
        }
        $email = Chardho_Rest::email($body, 'email', true);
        $role = Chardho_Rest::enum($body, 'role', ['student', 'faculty']);
        $phone_raw = Chardho_Rest::str($body, 'phone', 0, 25, false);
        $phone = $phone_raw ? Chardho_Auth::normalize_phone($phone_raw) : null;
        if ($phone_raw && !$phone) {
            throw Chardho_Error::unprocessable('Enter a valid mobile number');
        }
        $roll = strtoupper((string) Chardho_Rest::str($body, 'rollNo', 0, 40, false));
        if ($role === 'student' && $roll && !preg_match('/^[A-Z0-9][A-Z0-9-]{2,39}$/', $roll)) {
            throw Chardho_Error::unprocessable('Roll number must use letters, digits and dashes');
        }
        $department = sanitize_text_field((string) Chardho_Rest::str($body, 'department', 0, 120, false));

        // Do not reveal whether the email already belongs to a user. Duplicate
        // requests are permitted so an applicant can correct their details.
        $id = wp_insert_post(['post_type' => 'chardho_access_req', 'post_status' => 'pending', 'post_title' => $name], true);
        if (is_wp_error($id) || !$id) {
            throw new Chardho_Error(500, 'request_failed', 'Could not submit your request. Please try again.');
        }
        update_post_meta($id, '_chardho_request', [
            'name' => $name, 'email' => $email, 'role' => $role,
            'phone' => $phone ?: '', 'rollNo' => $role === 'student' ? $roll : '',
            'department' => $department, 'googleVerified' => $google_verified,
        ]);
        return Chardho_Rest::ok(['submitted' => true], 'Request submitted. The campus office must approve it before you can sign in.', 201);
    }

    public static function submit(WP_REST_Request $request) {
        self::rate_limit();
        return self::submit_data(Chardho_Rest::body($request));
    }

    public static function submit_google(WP_REST_Request $request) {
        self::rate_limit();
        $body = Chardho_Rest::body($request);
        $role = Chardho_Rest::enum($body, 'role', ['student', 'faculty']);
        $credential = isset($body['credential']) && is_string($body['credential']) ? $body['credential'] : '';
        $identity = Chardho_Api_Auth::verify_google_credential($credential);
        $name = isset($identity['name']) && is_string($identity['name']) ? sanitize_text_field($identity['name']) : '';
        if (mb_strlen($name) < 2) {
            $name = 'Google user';
        }
        // Identity is derived exclusively from the verified token, not fields
        // supplied by the browser. Approval is still required for access.
        return self::submit_data([
            'name' => mb_substr($name, 0, 120),
            'email' => $identity['email'],
            'role' => $role,
        ], true);
    }

    public static function list_pending(WP_REST_Request $request) {
        global $wpdb;
        [$limit, $offset] = Chardho_Rest::page($request);
        $ids = $wpdb->get_col($wpdb->prepare(
            "SELECT ID FROM {$wpdb->posts} WHERE post_type = %s AND post_status = 'pending' ORDER BY ID DESC LIMIT %d OFFSET %d",
            'chardho_access_req', $limit, $offset
        ));
        $rows = [];
        foreach ($ids as $id) {
            $data = get_post_meta((int) $id, '_chardho_request', true);
            if (is_array($data)) {
                $rows[] = array_merge($data, ['id' => (int) $id, 'createdAt' => get_post_time('c', true, (int) $id)]);
            }
        }
        return Chardho_Rest::ok($rows);
    }

    public static function review(WP_REST_Request $request) {
        $id = (int) $request->get_param('id');
        $action = Chardho_Rest::enum(Chardho_Rest::body($request), 'action', ['approve', 'reject']);
        // Atomic per-request lock prevents two simultaneous approvals.
        $lock = 'chardho_request_lock_' . $id;
        if (!add_option($lock, time(), '', false)) {
            throw Chardho_Error::conflict('This request is already being reviewed.');
        }
        try {
            $post = get_post($id);
            $data = get_post_meta($id, '_chardho_request', true);
            if (!$post || $post->post_type !== 'chardho_access_req' || $post->post_status !== 'pending' || !is_array($data)) {
                throw Chardho_Error::not_found('Pending request not found');
            }
            if ($action === 'reject') {
                wp_delete_post($id, true);
                return Chardho_Rest::ok(['rejected' => true], 'Request rejected and removed.');
            }
            if (get_option('chardho_demo_mode', 1)) {
                throw Chardho_Error::conflict('Disable Demo mode in WordPress Settings → Chardho Campus before approving real accounts.');
            }
            // The submitted phone is an unverified contact, not a login factor.
            // Do not attach it to the account without independent verification.
            $data['phone'] = '';
            // Never use a password supplied by an unauthenticated requester.
            // Only the mailbox owner can set it through the emailed reset link.
            if ($data['role'] === 'student' && empty($data['rollNo'])) {
                $data['rollNo'] = 'REQ-' . $id;
            }
            $data['password'] = wp_generate_password(32, true, true);
            $create = new WP_REST_Request('POST');
            $create->set_body_params($data);
            $result = Chardho_Api_Admin::create_user($create);
            wp_delete_post($id, true);
            $mail = retrieve_password($data['email']);
            $sent = !is_wp_error($mail) && $mail === true;
            return Chardho_Rest::ok(['approved' => true, 'emailSent' => $sent], $sent
                ? 'Approved. A password setup email was sent; confirm delivery with the applicant.'
                : 'Approved, but the password email could not be sent. Fix WordPress mail and ask the applicant to use the WordPress lost-password page.');
        } finally {
            delete_option($lock);
        }
    }
}
