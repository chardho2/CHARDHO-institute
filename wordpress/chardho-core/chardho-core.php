<?php
/**
 * Plugin Name:       Chardho Core
 * Plugin URI:        https://chardho.com
 * Description:       Admissions, student, faculty and administrator portals for Chardho Aspire Institute. Powers the public catalogue and every dashboard used by the Chardho Aspire theme.
 * Version:           1.0.0
 * Requires at least: 6.4
 * Requires PHP:      8.0
 * Author:            Chardho LLP
 * License:           GPL-2.0-or-later
 * Text Domain:       chardho-core
 */

defined('ABSPATH') || exit;

define('CHARDHO_CORE_VERSION', '1.0.0');
define('CHARDHO_CORE_FILE', __FILE__);
define('CHARDHO_CORE_DIR', plugin_dir_path(__FILE__));
define('CHARDHO_CORE_URL', plugin_dir_url(__FILE__));
define('CHARDHO_DB_VERSION', '1.0.0');

require_once CHARDHO_CORE_DIR . 'includes/class-chardho-error.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-db.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-auth.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-serializer.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-documents.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-guidance.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-attendance.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-api-auth.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-api-public.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-api-student.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-api-faculty.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-api-admin.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-access-requests.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-api-documents.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-rest.php';
require_once CHARDHO_CORE_DIR . 'includes/class-chardho-settings.php';

/**
 * Activation: create roles/tables, seed the demo campus, and flush rewrites.
 * The theme also calls Chardho_DB::maybe_upgrade() on every boot so an upload
 * over FTP (without deactivating the plugin) still migrates safely.
 */
function chardho_core_activate() {
    Chardho_Auth::register_roles();
    Chardho_DB::install();
    Chardho_DB::seed();
    update_option('chardho_flush_rewrites', 1);
    if (!get_option('chardho_admin_pin')) {
        update_option('chardho_admin_pin', '5152');
    }
}
register_activation_hook(__FILE__, 'chardho_core_activate');

add_action('plugins_loaded', function () {
    Chardho_Auth::register_roles();
    Chardho_DB::maybe_upgrade();
});
add_action('init', ['Chardho_Access_Requests', 'register_type']);
add_action('init', function () {
    if (get_option('chardho_flush_rewrites')) {
        flush_rewrite_rules(false);
        delete_option('chardho_flush_rewrites');
    }
});
add_action('rest_api_init', ['Chardho_Rest', 'register']);
Chardho_Settings::register();
add_filter('determine_current_user', ['Chardho_Auth', 'determine_current_user'], 20);
/**
 * A valid portal token must win over a stale wp-admin cookie. Without this,
 * WordPress' cookie-nonce check resets the current user to 0 on a request that
 * carries both a cookie and a Bearer token.
 */
add_filter('rest_authentication_errors', static function ($result) {
    if ($result === null && Chardho_Auth::is_chardho_rest_request() && Chardho_Auth::bearer_token()) {
        return true;
    }
    return $result;
}, 1);
add_filter('rest_post_dispatch', ['Chardho_Rest', 'normalize_error'], 10, 3);

/** Never let XML-RPC become a second, unlogged front door to the portals. */
add_filter('xmlrpc_enabled', '__return_false');

/** WordPress self-registration stays off; access requests require campus approval. */
add_filter('option_users_can_register', '__return_zero');
add_action('admin_init', function () {
    if ((int) get_option('users_can_register') !== 0) {
        update_option('users_can_register', 0);
    }
});

/** Smaller, safer REST responses for anonymous visitors. */
add_filter('rest_endpoints', function ($endpoints) {
    // WordPress user endpoints can enumerate authors; the campus never needs them.
    foreach (array_keys($endpoints) as $route) {
        if (strpos($route, '/wp/v2/users') === 0) {
            unset($endpoints[$route]);
        }
    }
    return $endpoints;
});
