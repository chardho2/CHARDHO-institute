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
            'sanitize_callback' => 'sanitize_text_field',
            'default' => '',
        ]);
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
                        <th scope="row"><label for="chardho_google_client_id">Google client ID</label></th>
                        <td>
                            <input name="chardho_google_client_id" id="chardho_google_client_id" type="text"
                                   value="<?php echo esc_attr(get_option('chardho_google_client_id', '')); ?>"
                                   class="regular-text" autocomplete="off">
                            <p class="description">Optional. Leave empty to hide Google sign-in. The current build
                                verifies Google IDs server-side; add a client ID only after configuring the Google
                                console origin for this domain.</p>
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
