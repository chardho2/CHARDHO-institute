<?php
defined('ABSPATH') || exit;

define('CHARDHO_THEME_VERSION', '1.0.0');

function chardho_aspire_setup(): void {
    add_theme_support('title-tag');
    add_theme_support('post-thumbnails');
    add_theme_support('html5', ['script', 'style']);
    add_theme_support('responsive-embeds');
    register_nav_menus(['primary' => 'Primary menu']);
}
add_action('after_setup_theme', 'chardho_aspire_setup');

/** Find a built asset without hard-coding the content hash. */
function chardho_aspire_asset(string $pattern): ?string {
    $matches = glob(get_template_directory() . '/dist/assets/' . $pattern);
    if (!$matches) {
        return null;
    }
    usort($matches, static fn($a, $b) => filemtime($b) <=> filemtime($a));
    return basename($matches[0]);
}

function chardho_aspire_enqueue(): void {
    $script = chardho_aspire_asset('index-*.js');
    $style = chardho_aspire_asset('index-*.css');
    // An installer may copy over an existing theme, leaving older hashed files.
    // The current build's HTML identifies the exact entry points to enqueue.
    $manifest = @file_get_contents(get_template_directory() . '/dist/index.html');
    if ($manifest) {
        if (preg_match('~assets/(index-[A-Za-z0-9_-]+\.js)~', $manifest, $match) && is_file(get_template_directory() . '/dist/assets/' . $match[1])) {
            $script = $match[1];
        }
        if (preg_match('~assets/(index-[A-Za-z0-9_-]+\.css)~', $manifest, $match) && is_file(get_template_directory() . '/dist/assets/' . $match[1])) {
            $style = $match[1];
        }
    }
    $dist = get_template_directory_uri() . '/dist/assets/';

    if ($style) {
        wp_enqueue_style('chardho-aspire', $dist . $style, [], CHARDHO_THEME_VERSION);
    }
    if (!$script) {
        return;
    }
    wp_enqueue_script('chardho-aspire', $dist . $script, [], CHARDHO_THEME_VERSION, true);
}

/**
 * The config must exist before the module bundle executes. Printing it in the
 * head is more reliable than wp_add_inline_script for a type="module" handle.
 */
add_action('wp_head', function () {
    $config = [
        'restUrl' => untrailingslashit(rest_url('chardho/v1')),
        'homeUrl' => untrailingslashit(home_url('/')),
        'siteUrl' => untrailingslashit(site_url('/')),
        'adminUrl' => admin_url('/'),
        'nonce' => wp_create_nonce('wp_rest'),
        'isLoggedIn' => is_user_logged_in(),
        'version' => CHARDHO_THEME_VERSION,
    ];
    echo '<script id="chardho-wp-config">window.CHARDHO_WP = ' . wp_json_encode($config) . ';</script>' . "\n";
}, 1);
add_action('wp_enqueue_scripts', 'chardho_aspire_enqueue');

/** Vite emits ES modules; WordPress still prints classic script tags. */
add_filter('script_loader_tag', function ($tag, $handle, $src) {
    if ($handle !== 'chardho-aspire') {
        return $tag;
    }
    return '<script type="module" src="' . esc_url($src) . '" id="chardho-aspire-js"></script>' . "\n";
}, 10, 3);

/** Every public URL is a client-side route in the same application shell. */
function chardho_aspire_is_app_route(): bool {
    if (is_admin() || wp_doing_ajax() || (defined('REST_REQUEST') && REST_REQUEST)) {
        return false;
    }
    $path = trim((string) wp_parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), '/');
    $home_path = trim((string) wp_parse_url(home_url('/'), PHP_URL_PATH), '/');
    if ($home_path && strpos($path, $home_path) === 0) {
        $path = trim(substr($path, strlen($home_path)), '/');
    }
    if ($path === '') {
        return true;
    }
    if (preg_match('#^(wp-admin|wp-login\.php|wp-json|wp-content|wp-includes|feed|xmlrpc\.php|robots\.txt|sitemap[^/]*\.xml|favicon\.ico)#', $path)) {
        return false;
    }
    return true;
}

add_filter('template_include', function ($template) {
    if (!chardho_aspire_is_app_route()) {
        return $template;
    }
    $index = get_template_directory() . '/index.php';
    return file_exists($index) ? $index : $template;
}, 99);

add_filter('redirect_canonical', function ($redirect, $requested) {
    return chardho_aspire_is_app_route() ? false : $redirect;
}, 10, 2);

add_action('template_redirect', function () {
    if (!chardho_aspire_is_app_route()) {
        return;
    }
    status_header(200);
    nocache_headers();
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
}, 0);

/**
 * Brand and course images are referenced from the site root (/logo.png,
 * /fsd.webp) by the React application. Serve them from the theme so a fresh
 * WordPress install needs no media-library setup.
 */
add_action('template_redirect', function () {
    if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        return;
    }
    $path = (string) wp_parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    $file = basename($path);
    if (!preg_match('/^[A-Za-z0-9._-]+\.(png|webp|ico|webmanifest)$/', $file)) {
        return;
    }
    $candidate = get_template_directory() . '/assets/img/' . $file;
    if (!is_file($candidate)) {
        return;
    }
    $types = [
        'png' => 'image/png',
        'webp' => 'image/webp',
        'ico' => 'image/x-icon',
        'webmanifest' => 'application/manifest+json; charset=utf-8',
    ];
    $extension = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    status_header(200);
    header('Content-Type: ' . $types[$extension]);
    header('Cache-Control: public, max-age=2592000');
    header('X-Content-Type-Options: nosniff');
    header('Content-Length: ' . filesize($candidate));
    readfile($candidate);
    exit;
}, 1);

/** Keep the initial document title meaningful before React hydrates. */
add_filter('document_title_parts', function ($parts) {
    if (chardho_aspire_is_app_route()) {
        unset($parts['tagline']);
        $parts['title'] = 'Chardho Aspire Institute | Hindupur Career & Tech Academy';
    }
    return $parts;
});

add_filter('document_title_separator', static fn() => '|');

/** No third-party emoji script on a private campus site. */
remove_action('wp_head', 'print_emoji_detection_script', 7);
remove_action('wp_print_styles', 'print_emoji_styles');

/** A little breathing room for the portal login screens in wp-admin too. */
add_action('login_enqueue_scripts', function () {
    echo '<style>.login h1 a{background-image:url(' . esc_url(get_template_directory_uri() . '/assets/img/logo.png') . ');background-size:contain;width:100%;height:80px;}</style>';
});
