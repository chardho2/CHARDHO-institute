<?php
/** Integration smoke test. Run ONLY against a disposable WordPress installation.
 * Bootstrap WordPress first, then include this file. It creates and removes a user.
 */
defined('ABSPATH') || exit('Bootstrap a disposable WordPress installation first.');
function request_check($condition, $message) {
    if (!$condition) { throw new RuntimeException($message); }
    echo "PASS: $message\n";
}
function request_params(array $body): WP_REST_Request {
    $request = new WP_REST_Request('POST');
    $request->set_body_params($body);
    return $request;
}
$old_demo = get_option('chardho_demo_mode', 1);
$email = 'access-test-' . strtolower(wp_generate_password(12, false)) . '@example.com';
$created_id = 0;
$request_id = 0;
$mail_body = '';
$mail_filter = function ($result, $atts) use (&$mail_body) { $mail_body = $atts['message']; return true; };
try {
    update_option('chardho_demo_mode', 1);
    $result = Chardho_Access_Requests::submit(request_params(['name' => 'Integration Test', 'email' => $email, 'role' => 'student', 'phone' => '9876543210']));
    request_check($result->get_status() === 201 && !get_user_by('email', $email), 'request creates no user');
    $rows = Chardho_Access_Requests::list_pending(new WP_REST_Request('GET'))->get_data()['data'];
    foreach ($rows as $row) { if ($row['email'] === $email) { $request_id = $row['id']; break; } }
    request_check($request_id > 0, 'request is visible for review');
    $review = request_params(['action' => 'approve']);
    $review->set_param('id', $request_id);
    try { Chardho_Access_Requests::review($review); throw new RuntimeException('demo guard missing'); }
    catch (Chardho_Error $e) { request_check($e->status === 409, 'approval blocked while demo mode is enabled'); }
    request_check(!get_user_by('email', $email), 'blocked approval creates no user');
    update_option('chardho_demo_mode', 0);
    add_filter('pre_wp_mail', $mail_filter, 10, 2);
    $approved = Chardho_Access_Requests::review($review)->get_data();
    $user = get_user_by('email', $email);
    $created_id = $user ? $user->ID : 0;
    request_check(!empty($approved['data']['approved']) && !empty($approved['data']['emailSent']), 'approval creates account and sends reset email');
    request_check($user && Chardho_Auth::role_of($created_id) === 'student' && Chardho_Auth::is_active($created_id), 'approved account has student role');
    request_check(!get_user_meta($created_id, 'chardho_phone', true), 'unverified phone not enabled for login');
    request_check(strpos($mail_body, 'action=rp') !== false && strpos($mail_body, 'key=') !== false, 'reset email contains a password setup link');
    request_check(!get_post($request_id), 'approved request removed from queue');
    try { Chardho_Access_Requests::review($review); throw new RuntimeException('duplicate approval succeeded'); }
    catch (Chardho_Error $e) { request_check($e->status === 404, 'request cannot be approved twice'); }
    try { Chardho_Access_Requests::submit(request_params(['name' => 'Invalid Role', 'email' => 'invalid@example.com', 'role' => 'admin'])); throw new RuntimeException('admin request accepted'); }
    catch (Chardho_Error $e) { request_check($e->status === 422, 'public administrator request rejected'); }
} finally {
    remove_filter('pre_wp_mail', $mail_filter, 10);
    update_option('chardho_demo_mode', $old_demo);
    if ($request_id && get_post($request_id)) { wp_delete_post($request_id, true); }
    if ($created_id) { require_once ABSPATH . 'wp-admin/includes/user.php'; wp_delete_user($created_id); }
}
