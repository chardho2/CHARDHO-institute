<?php
defined('ABSPATH') || exit;

/** Host-level settings. Only the WordPress administrator can change these. */
class Chardho_Settings {
    public static function register(): void {
        add_action('admin_menu', [__CLASS__, 'menu']);
        add_action('admin_init', [__CLASS__, 'settings']);
        add_filter('plugin_action_links_' . plugin_basename(CHARDHO_CORE_FILE), [__CLASS__, 'plugin_link']);
    }

    public static function menu(): void {
        add_options_page(
            'Chardho Campus',
            'Chardho Campus',
            'manage_options',
            'chardho-campus',
            [__CLASS__, 'render']
        );
    }

    public static function settings(): void {
        register_setting('chardho_settings', 'chardho_admin_pin', [
            'type' => 'string',
            'sanitize_callback' => static function ($value) {
                $value = preg_replace('/\D+/', '', (string) $value);
                return strlen($value) >= 4 && strlen($value) <= 8 ? $value : '5152';
            },
            'default' => '5152',
        ]);
        register_setting('chardho_settings', 'chardho_demo_mode', [
            'type' => 'integer',
            'sanitize_callback' => static fn($value) => $value ? 1 : 0,
            'default' => 1,
        ]);
        register_setting('chardho_settings', 'chardho_demo_otp', [
            'type' => 'string',
            'sanitize_callback' => static function ($value) {
                $value = preg_replace('/\D+/', '', (string) $value);
                return strlen($value) === 6 ? $value : '515201';
            },
            'default' => '515201',
        ]);
        register_setting('chardho_settings', 'chardho_google_client_id', [
            'type' => 'string',
            'sanitize_callback' => [__CLASS__, 'sanitize_client_id'],
            'default' => '',
        ]);
    }

    /** Public origin Google must have on the OAuth client (scheme + host + port, no path). */
    public static function google_origin(): string {
        $parts = wp_parse_url(home_url('/'));
        $scheme = isset($parts['scheme']) ? strtolower((string) $parts['scheme']) : 'https';
        $host = isset($parts['host']) ? strtolower((string) $parts['host']) : '';
        $port = isset($parts['port']) ? ':' . (int) $parts['port'] : '';
        return $host === '' ? untrailingslashit(home_url('/')) : $scheme . '://' . $host . $port;
    }

    /** Reject typos before they turn into a failed Google popup. */
    public static function sanitize_client_id($value): string {
        $value = trim(sanitize_text_field((string) $value));
        if ($value === '') {
            return '';
        }
        if (!preg_match('/^[0-9]{6,}-[A-Za-z0-9_-]{6,}\.apps\.googleusercontent\.com$/', $value)) {
            if (function_exists('add_settings_error')) {
                add_settings_error(
                    'chardho_settings',
                    'chardho_google_client_id',
                    'That does not look like a Google OAuth client ID. Paste the full value that ends in .apps.googleusercontent.com. Google sign-in stays hidden until a valid ID is saved.'
                );
            }
            return '';
        }
        return $value;
    }

    public static function plugin_link(array $links): array {
        $links[] = '<a href="' . esc_url(admin_url('options-general.php?page=chardho-campus')) . '">Settings</a>';
        return $links;
    }

    public static function render(): void {
        if (!current_user_can('manage_options')) {
            return;
        }
        $portal = home_url('/portal/admin/dashboard');
        $google_id = (string) get_option('chardho_google_client_id', '');
        $google_origin = self::google_origin();
        $origin_is_local = (bool) preg_match('#^http://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$#', $google_origin);
        $origin_is_secure = str_starts_with($google_origin, 'https://') || $origin_is_local;
        $google_accounts = get_users([
            'role__in' => ['chardho_student', 'chardho_faculty'],
            'number' => 1000,
            'fields' => 'ID',
        ]);
        $google_eligible = 0;
        foreach ($google_accounts as $google_account_id) {
            if (Chardho_Auth::is_active((int) $google_account_id)) {
                $google_eligible++;
            }
        }
        ?>
        <div class="wrap">
            <h1>Chardho Campus</h1>
            <p>The public site, student portal, faculty desk and administrator desk are powered by the
                <strong>Chardho Core</strong> plugin and the <strong>Chardho Aspire</strong> theme.</p>
            <p>
                <a class="button button-primary" href="<?php echo esc_url($portal); ?>">Open the campus administrator portal</a>
                <a class="button" href="<?php echo esc_url(home_url('/')); ?>">Open the website</a>
            </p>
            <form method="post" action="options.php">
                <?php settings_fields('chardho_settings'); ?>
                <table class="form-table" role="presentation">
                    <tr>
                        <th scope="row"><label for="chardho_admin_pin">Administrator campus PIN</label></th>
                        <td>
                            <input name="chardho_admin_pin" id="chardho_admin_pin" type="text" inputmode="numeric"
                                   value="<?php echo esc_attr(get_option('chardho_admin_pin', '5152')); ?>"
                                   class="regular-text" autocomplete="off">
                            <p class="description">4–8 digits. Required after the administrator password at
                                <code><?php echo esc_html(wp_parse_url(home_url('/'), PHP_URL_HOST)); ?>/portal/admin</code>.
                                Change the demo PIN (<code>5152</code>) before going live.</p>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">Demo mode</th>
                        <td>
                            <label>
                                <input type="checkbox" name="chardho_demo_mode" value="1"
                                    <?php checked(1, (int) get_option('chardho_demo_mode', 1)); ?>>
                                Show the OTP on screen and accept the published demo OTP
                            </label>
                            <p class="description">Turn this off once an SMS/email gateway is connected. Password
                                sign-in keeps working either way.</p>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="chardho_demo_otp">Demo OTP</label></th>
                        <td>
                            <input name="chardho_demo_otp" id="chardho_demo_otp" type="text" inputmode="numeric"
                                   value="<?php echo esc_attr(get_option('chardho_demo_otp', '515201')); ?>"
                                   class="regular-text" autocomplete="off">
                            <p class="description">Six digits. Used only while demo mode is on.</p>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="chardho_google_client_id">Google sign-in</label></th>
                        <td>
                            <input name="chardho_google_client_id" id="chardho_google_client_id" type="text"
                                   value="<?php echo esc_attr($google_id); ?>"
                                   class="regular-text" autocomplete="off" spellcheck="false"
                                   placeholder="123456789012-abcdefghijklmnop.apps.googleusercontent.com"
                                   style="font-family:monospace;max-width:520px">
                            <p class="description">
                                Paste the <strong>Web application</strong> OAuth client ID from Google Cloud
                                Console. Leave empty to hide “Continue with Google”. Only the public client ID is
                                stored; no client secret is used.
                            </p>
                            <p>
                                <strong>Status:</strong>
                                <?php if ($google_id !== '') : ?>
                                    <span style="color:#008a20;font-weight:600">On</span> — the Google button shows on
                                    student and faculty sign-in.
                                <?php else : ?>
                                    <span style="color:#b32d2e;font-weight:600">Off</span> — the Google button is hidden.
                                <?php endif; ?>
                                <br>
                                <strong>Eligible accounts:</strong>
                                <?php echo (int) $google_eligible; ?> active student/faculty account(s).
                                Google only signs in when the Google email exactly matches the email on one of those
                                accounts. Administrators must always use password + campus PIN.
                            </p>
                            <div style="max-width:640px;margin:12px 0;padding:10px 14px;border-left:4px solid #2271b1;background:#f6f7f7">
                                <p style="margin:0 0 6px">
                                    <strong>Authorized JavaScript origin</strong> — add this exact value under
                                    Google Cloud Console → APIs &amp; Services → Credentials → your OAuth client →
                                    <em>Authorized JavaScript origins</em>:
                                </p>
                                <input type="text" readonly value="<?php echo esc_attr($google_origin); ?>"
                                       onclick="this.select()" class="regular-text"
                                       aria-label="Authorized JavaScript origin"
                                       style="font-family:monospace;background:#fff">
                                <?php if (!$origin_is_secure) : ?>
                                    <p class="description" style="color:#b32d2e;margin-bottom:0">
                                        This site URL is not HTTPS. Google only accepts HTTPS origins, except
                                        <code>http://localhost</code> for local testing. Turn on the host’s free SSL
                                        certificate first.
                                    </p>
                                <?php else : ?>
                                    <p class="description" style="margin-bottom:0">
                                        No redirect URI is needed for the Google button. If you also use
                                        <code>www</code>, add that origin as a second entry.
                                    </p>
                                <?php endif; ?>
                            </div>
                            <details style="max-width:640px">
                                <summary style="cursor:pointer;font-weight:600">How to create the client ID</summary>
                                <ol style="margin-left:18px;line-height:1.7">
                                    <li>Open <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer">Google Cloud Console → Credentials</a> and pick (or create) a project.</li>
                                    <li>Configure the OAuth consent screen if prompted. “External” is fine; add the campus name and support email. No extra scopes are required.</li>
                                    <li><strong>Create credentials → OAuth client ID → Web application.</strong></li>
                                    <li>Paste the origin above into <em>Authorized JavaScript origins</em>. Leave <em>Authorized redirect URIs</em> empty.</li>
                                    <li>Create, then copy the <strong>Client ID</strong> (ends in <code>.apps.googleusercontent.com</code>) into the field above and save.</li>
                                    <li>Sign in with a Google account whose email belongs to an active student or faculty account. To test with your own Gmail, add it as a student/faculty email in <em>Portal → Admin → Accounts</em> first.</li>
                                </ol>
                            </details>
                            <p class="description">
                                Verify the setting at
                                <a href="<?php echo esc_url(rest_url('chardho/v1/api/auth/google/config')); ?>" target="_blank" rel="noopener noreferrer">the public config endpoint</a>
                                — it should return <code>"enabled":true</code> and the same client ID.
                            </p>
                        </td>
                    </tr>
                </table>
                <?php submit_button('Save campus settings'); ?>
            </form>
            <hr>
            <h2>Demo accounts</h2>
            <p>These accounts are created the first time the plugin is activated. Change every password before
                publishing the site. No public sign-up is possible; administrators create accounts in
                <em>Portal → Admin → Accounts</em>.</p>
            <table class="widefat striped" style="max-width:760px">
                <thead><tr><th>Role</th><th>Email</th><th>Password</th></tr></thead>
                <tbody>
                    <tr><td>Administrator (+ PIN)</td><td>admin@chardho.com</td><td>admin123</td></tr>
                    <tr><td>Faculty</td><td>faculty@chardho.com</td><td>mentor123</td></tr>
                    <tr><td>Student</td><td>student@chardho.com</td><td>student123</td></tr>
                    <tr><td>Students</td><td>anusha.reddy@ · harika.sree@ · mohammed.irfan@ · sravani.devi@ · vikram.naidu@chardho.com</td><td>student123</td></tr>
                </tbody>
            </table>
        </div>
        <?php
    }
}
