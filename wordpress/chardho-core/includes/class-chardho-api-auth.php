<?php
defined('ABSPATH') || exit;

/** Password, OTP and Google entry points for all three portals. */
class Chardho_Api_Auth {
    private static function admin_pin(): string {
        return (string) get_option('chardho_admin_pin', '5152');
    }

    private static function login_payload(WP_User $user): array {
        $session = Chardho_Auth::issue_session($user->ID);
        return [
            'token' => $session['token'],
            'tokenType' => 'Bearer',
            'expiresAt' => $session['expiresAt'],
            'user' => Chardho_Serializer::user($user),
        ];
    }

    public static function login(WP_REST_Request $request) {
        Chardho_Auth::throttle('login', 25);
        $body = Chardho_Rest::body($request);
        $role = Chardho_Rest::enum($body, 'role', ['student', 'faculty', 'admin']);
        $identifier = Chardho_Rest::str($body, 'identifier', 3, 160);
        $password = isset($body['password']) ? (string) $body['password'] : '';
        $pin = isset($body['pin']) ? trim((string) $body['pin']) : '';

        if ($password === '' || mb_strlen($password) > 200) {
            throw Chardho_Error::unauthorized('Those credentials are not valid for this portal');
        }

        $user = Chardho_Auth::find_user($role, $identifier);
        // Always run a hash check so timing does not reveal whether an account exists.
        $hash = $user ? $user->user_pass : '$P$BzmQ9J4p7Yq3z1m8Vn5sW2k6R4t0u9xYcEfGhIjKlMnOpQrStUvWx';
        $ok = wp_check_password($password, $hash, $user ? $user->ID : 0);

        if (!$user || !$ok) {
            throw Chardho_Error::unauthorized('Those credentials are not valid for this portal');
        }

        if ($role === 'admin' && !hash_equals(self::admin_pin(), $pin)) {
            throw new Chardho_Error(401, 'pin_required', 'Enter the correct Hindupur campus PIN');
        }

        Chardho_Auth::clear_throttle('login');
        return Chardho_Rest::ok(
            self::login_payload($user),
            'Welcome back, ' . $user->display_name
        );
    }

    public static function otp_request(WP_REST_Request $request) {
        Chardho_Auth::throttle('otp', 12);
        $body = Chardho_Rest::body($request);
        $role = Chardho_Rest::enum($body, 'role', ['student', 'faculty', 'admin'], false) ?: 'student';
        $identifier = Chardho_Rest::str($body, 'identifier', 3, 160);
        $user = Chardho_Auth::find_user($role, $identifier);

        $payload = ['sent' => true, 'channel' => 'registered_contact', 'expiresInSeconds' => 600];
        $message = 'If an active account matches those details, a 6-digit OTP has been generated for the contact on record.';
        if (!$user) {
            return Chardho_Rest::ok($payload, $message);
        }

        $code = Chardho_Auth::issue_otp($user->ID, 'login');
        if (get_option('chardho_demo_mode')) {
            $payload['demoCode'] = $code;
            $message = 'Demo mode: OTP ' . $code . ' (the published campus demo code also works).';
        }
        return Chardho_Rest::ok($payload, $message);
    }

    public static function otp_verify(WP_REST_Request $request) {
        Chardho_Auth::throttle('otp', 20);
        $body = Chardho_Rest::body($request);
        $role = Chardho_Rest::enum($body, 'role', ['student', 'faculty', 'admin'], false) ?: 'student';
        $identifier = Chardho_Rest::str($body, 'identifier', 3, 160);
        $code = isset($body['code']) ? trim((string) $body['code']) : '';
        $pin = isset($body['pin']) ? trim((string) $body['pin']) : '';

        if (!preg_match('/^\d{6}$/', $code)) {
            throw Chardho_Error::unprocessable('Enter the 6-digit code');
        }

        $user = Chardho_Auth::find_user($role, $identifier);
        if (!$user) {
            throw Chardho_Error::unauthorized('No active account matches those details');
        }
        if ($role === 'admin' && !hash_equals(self::admin_pin(), $pin)) {
            throw new Chardho_Error(401, 'pin_required', 'Enter the correct Hindupur campus PIN');
        }
        if (!Chardho_Auth::verify_otp($user->ID, $code, 'login')) {
            throw Chardho_Error::unauthorized('That OTP is not valid. Please check and try again.');
        }
        Chardho_Auth::clear_throttle('login');
        return Chardho_Rest::ok(self::login_payload($user), 'Welcome back, ' . $user->display_name);
    }

    public static function google_config(WP_REST_Request $request) {
        $client = (string) get_option('chardho_google_client_id', '');
        $response = Chardho_Rest::ok(['enabled' => $client !== '', 'clientId' => $client ?: null]);
        $response->header('Cache-Control', 'no-store');
        return $response;
    }

    private static function b64url_decode(string $value): string {
        $value = strtr($value, '-_', '+/');
        $padding = strlen($value) % 4;
        if ($padding) {
            $value .= str_repeat('=', 4 - $padding);
        }
        return (string) base64_decode($value, true);
    }

    /** Convert a Google JWK (RSA n/e) into a PEM public key. */
    private static function jwk_to_pem(array $jwk): ?string {
        if (empty($jwk['n']) || empty($jwk['e'])) {
            return null;
        }
        $modulus = self::b64url_decode((string) $jwk['n']);
        $exponent = self::b64url_decode((string) $jwk['e']);
        $encode_length = static function (int $length): string {
            if ($length < 128) {
                return chr($length);
            }
            $bytes = ltrim(pack('N', $length), "\0");
            return chr(0x80 | strlen($bytes)) . $bytes;
        };
        $integer = static function (string $bytes) use ($encode_length): string {
            $bytes = ltrim($bytes, "\0");
            if ($bytes === '' || ord($bytes[0]) > 0x7f) {
                $bytes = "\0" . $bytes;
            }
            return "\x02" . $encode_length(strlen($bytes)) . $bytes;
        };
        $rsa = $integer($modulus) . $integer($exponent);
        $sequence = "\x30" . $encode_length(strlen($rsa)) . $rsa;
        $algorithm = hex2bin('300d06092a864886f70d0101010500');
        $bit_string = "\x03" . $encode_length(strlen($sequence) + 1) . "\0" . $sequence;
        $spki = "\x30" . $encode_length(strlen($algorithm . $bit_string)) . $algorithm . $bit_string;
        return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($spki), 64, "\n") . "-----END PUBLIC KEY-----\n";
    }

    private static function google_certs(): array {
        $cached = get_transient('chardho_google_certs');
        if (is_array($cached) && $cached) {
            return $cached;
        }
        $response = wp_remote_get('https://www.googleapis.com/oauth2/v3/certs', ['timeout' => 10]);
        if (is_wp_error($response) || wp_remote_retrieve_response_code($response) !== 200) {
            return [];
        }
        $body = json_decode(wp_remote_retrieve_body($response), true);
        $keys = is_array($body['keys'] ?? null) ? $body['keys'] : [];
        set_transient('chardho_google_certs', $keys, HOUR_IN_SECONDS);
        return $keys;
    }

    /** Verify the Google ID token server-side for both sign-in and sign-up. */
    public static function verify_google_credential(string $credential): array {
        $client = (string) get_option('chardho_google_client_id', '');
        if ($client === '') {
            throw new Chardho_Error(403, 'google_not_configured', 'Google sign-in is not configured on this campus site. Sign in with the password issued by the campus office.');
        }
        $parts = explode('.', trim($credential));
        if (strlen($credential) > 10000 || count($parts) !== 3) {
            throw new Chardho_Error(401, 'invalid_google_token', 'Google did not return a valid sign-in token.');
        }

        $header = json_decode(self::b64url_decode($parts[0]), true);
        $payload = json_decode(self::b64url_decode($parts[1]), true);
        $signature = self::b64url_decode($parts[2]);
        if (!is_array($header) || !is_array($payload) || ($header['alg'] ?? '') !== 'RS256') {
            throw new Chardho_Error(401, 'invalid_google_token', 'Google did not return a valid sign-in token.');
        }
        $issuer = (string) ($payload['iss'] ?? '');
        $audience = $payload['aud'] ?? '';
        if (!in_array($issuer, ['https://accounts.google.com', 'accounts.google.com'], true)
            || $audience !== $client
            || (int) ($payload['exp'] ?? 0) <= time()
            || ($payload['email_verified'] ?? false) !== true
            || empty($payload['sub'])
            || !is_string($payload['email'] ?? null)
            || !is_email($payload['email'])) {
            throw new Chardho_Error(401, 'invalid_google_token', 'That Google token is not valid for this campus site.');
        }

        if (!function_exists('openssl_verify')) {
            throw new Chardho_Error(501, 'openssl_missing', 'Google sign-in needs the PHP OpenSSL extension. Use your campus password or ask the host to enable OpenSSL.');
        }
        $certs = self::google_certs();
        $pem = null;
        foreach ($certs as $key) {
            if (($key['kid'] ?? '') === ($header['kid'] ?? '')) {
                $pem = self::jwk_to_pem($key);
                break;
            }
        }
        if (!$pem) {
            throw new Chardho_Error(503, 'google_unavailable', 'Google sign-in is temporarily unavailable. Use your campus password.');
        }
        $verified = openssl_verify($parts[0] . '.' . $parts[1], $signature, $pem, OPENSSL_ALGO_SHA256);
        if ($verified !== 1) {
            throw new Chardho_Error(401, 'invalid_google_token', 'Google did not return a valid sign-in token.');
        }

        return $payload;
    }

    public static function google_login(WP_REST_Request $request) {
        Chardho_Auth::throttle('google', 20);
        $body = Chardho_Rest::body($request);
        $credential = isset($body['credential']) && is_string($body['credential']) ? $body['credential'] : '';
        $payload = self::verify_google_credential($credential);
        $user = get_user_by('email', strtolower((string) $payload['email']));
        if (!$user || !Chardho_Auth::is_active($user->ID)) {
            throw new Chardho_Error(403, 'account_not_provisioned', 'No active Chardho account uses that Google email. Ask the campus office to add it.');
        }
        if (Chardho_Auth::role_of($user->ID) === 'admin') {
            throw new Chardho_Error(403, 'google_admin_requires_pin', 'Administrator accounts must sign in with a password and the campus PIN.');
        }
        return Chardho_Rest::ok(self::login_payload($user), 'Signed in with Google as ' . $user->display_name);
    }

    public static function me(WP_REST_Request $request) {
        $user = wp_get_current_user();
        return Chardho_Rest::ok(['user' => Chardho_Serializer::user($user)]);
    }

    public static function logout(WP_REST_Request $request) {
        Chardho_Auth::revoke_current();
        if (($GLOBALS['chardho_auth_via'] ?? '') === 'cookie') {
            wp_logout();
        }
        return Chardho_Rest::ok(['loggedOut' => true]);
    }
}
