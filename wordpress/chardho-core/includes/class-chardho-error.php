<?php
defined('ABSPATH') || exit;

/**
 * A typed API failure. REST callbacks catch this and return the same
 * { error: { code, message, details } } envelope the React client expects.
 */
class Chardho_Error extends Exception {
    public int $status;
    public string $error_code;
    public $details;

    public function __construct(int $status, string $code, string $message, $details = null) {
        parent::__construct($message);
        $this->status = $status;
        $this->error_code = $code;
        $this->details = $details;
    }

    public static function bad_request(string $message, $details = null): self {
        return new self(400, 'bad_request', $message, $details);
    }

    public static function unauthorized(string $message = 'Sign in to continue'): self {
        return new self(401, 'unauthorized', $message);
    }

    public static function forbidden(string $message = 'You do not have access to that'): self {
        return new self(403, 'forbidden', $message);
    }

    public static function not_found(string $message = 'Not found'): self {
        return new self(404, 'not_found', $message);
    }

    public static function conflict(string $message): self {
        return new self(409, 'conflict', $message);
    }

    public static function unprocessable(string $message, $details = null): self {
        return new self(422, 'validation_failed', $message, $details);
    }
}
