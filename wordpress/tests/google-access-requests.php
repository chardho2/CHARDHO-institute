<?php
/** Run only against a disposable WordPress installation, after bootstrapping it.
 * Uses locally generated test keys, not Google or a production OAuth client.
 */
defined('ABSPATH') || exit('Bootstrap a disposable WordPress installation first.');
function google_test_check($condition, $message) {
    if (!$condition) { throw new RuntimeException($message); }
    echo "PASS: $message\n";
}
function google_test_b64($bytes) { return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '='); }
function google_test_jwt($key, $payload) {
    $head = google_test_b64(wp_json_encode(['alg' => 'RS256', 'kid' => 'test-key']));
    $body = google_test_b64(wp_json_encode($payload));
    openssl_sign($head . '.' . $body, $sig, $key, OPENSSL_ALGO_SHA256);
    return $head . '.' . $body . '.' . google_test_b64($sig);
}
function google_test_request($body) {
    $r = new WP_REST_Request('POST');
    $r->set_body_params($body);
    return $r;
}
function google_test_reject($callback, $code, $message) {
    try { $callback(); } catch (Chardho_Error $e) { google_test_check($e->error_code === $code, $message); return; }
    throw new RuntimeException($message . ': unexpectedly accepted');
}
$old_client = get_option('chardho_google_client_id', '');
$old_demo = get_option('chardho_demo_mode', 1);
$old_keys = get_transient('chardho_google_certs');
$email = 'google-test-' . strtolower(wp_generate_password(12, false)) . '@example.com';
$client = '123456789012-testclient.apps.googleusercontent.com';
$request_id = 0;
$user_id = 0;
$mail = function () { return true; };
try {
    $key = openssl_pkey_get_private(file_get_contents(__DIR__ . '/fixtures/google-test-private-key.pem'));
    google_test_check((bool) $key, 'test RSA key loaded');
    $details = openssl_pkey_get_details($key);
    set_transient('chardho_google_certs', [['kid' => 'test-key', 'n' => google_test_b64($details['rsa']['n']), 'e' => google_test_b64($details['rsa']['e'])]], HOUR_IN_SECONDS);
    update_option('chardho_google_client_id', $client);
    update_option('chardho_demo_mode', 0);
    add_filter('pre_wp_mail', $mail);
    $payload = ['iss' => 'https://accounts.google.com', 'aud' => $client, 'exp' => time() + 600, 'sub' => 'test-subject', 'email_verified' => true, 'email' => $email, 'name' => 'Google Test'];
    $token = google_test_jwt($key, $payload);
    google_test_reject(function () use ($token) { Chardho_Api_Auth::google_login(google_test_request(['credential' => $token])); }, 'account_not_provisioned', 'Google login is blocked before approval');
    foreach (['aud' => 'other-client', 'exp' => time() - 1, 'email_verified' => 'false', 'iss' => 'https://evil.example'] as $field => $bad) {
        $bad_payload = $payload; $bad_payload[$field] = $bad;
        google_test_reject(function () use ($key, $bad_payload) { Chardho_Access_Requests::submit_google(google_test_request(['role' => 'student', 'credential' => google_test_jwt($key, $bad_payload)])); }, 'invalid_google_token', 'rejects invalid ' . $field);
    }
    $tampered = explode('.', $token); $tampered[1] = google_test_b64(wp_json_encode(array_merge($payload, ['email' => 'attacker@example.com'])));
    google_test_reject(function () use ($tampered) { Chardho_Access_Requests::submit_google(google_test_request(['role' => 'student', 'credential' => implode('.', $tampered)])); }, 'invalid_google_token', 'rejects tampered signature');
    google_test_reject(function () use ($token) { Chardho_Access_Requests::submit_google(google_test_request(['role' => 'admin', 'credential' => $token])); }, 'validation_failed', 'public admin signup rejected');
    $response = Chardho_Access_Requests::submit_google(google_test_request(['role' => 'student', 'credential' => $token, 'email' => 'attacker@example.com', 'name' => 'Fake']));
    google_test_check($response->get_status() === 201 && !get_user_by('email', $email), 'request creates no account');
    $rows = Chardho_Access_Requests::list_pending(new WP_REST_Request('GET'))->get_data()['data'];
    foreach ($rows as $row) { if ($row['email'] === $email) { $request_id = $row['id']; google_test_check($row['googleVerified'] && $row['name'] === 'Google Test', 'request identity comes from verified token'); break; } }
    google_test_check($request_id > 0, 'request queued for admin review');
    $review = google_test_request(['action' => 'approve']); $review->set_param('id', $request_id);
    Chardho_Access_Requests::review($review);
    $user = get_user_by('email', $email); $user_id = $user ? $user->ID : 0;
    google_test_check($user_id > 0 && Chardho_Auth::is_active($user_id), 'approval creates active account');
    $signed_in = Chardho_Api_Auth::google_login(google_test_request(['credential' => $token]))->get_data();
    google_test_check(!empty($signed_in['data']['token']) && $signed_in['data']['user']['id'] === $user_id, 'Google login works after approval');
    update_user_meta($user_id, 'chardho_role', 'admin');
    google_test_reject(function () use ($token) { Chardho_Api_Auth::google_login(google_test_request(['credential' => $token])); }, 'google_admin_requires_pin', 'Google cannot bypass the admin PIN');
    update_user_meta($user_id, 'chardho_role', 'student');
    update_user_meta($user_id, 'chardho_active', '0');
    google_test_reject(function () use ($token) { Chardho_Api_Auth::google_login(google_test_request(['credential' => $token])); }, 'account_not_provisioned', 'disabled user cannot sign in');
} finally {
    remove_filter('pre_wp_mail', $mail);
    update_option('chardho_google_client_id', $old_client);
    update_option('chardho_demo_mode', $old_demo);
    if ($old_keys === false) { delete_transient('chardho_google_certs'); } else { set_transient('chardho_google_certs', $old_keys, HOUR_IN_SECONDS); }
    if ($request_id && get_post($request_id)) { wp_delete_post($request_id, true); }
    if ($user_id) { require_once ABSPATH . 'wp-admin/includes/user.php'; wp_delete_user($user_id); }
}
