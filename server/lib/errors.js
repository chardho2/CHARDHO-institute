/** Error type that maps cleanly onto an HTTP response. */
export class ApiError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, details) {
    return new ApiError(400, 'bad_request', message, details);
  }

  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, 'unauthorized', message);
  }

  static forbidden(message = 'You do not have access to this resource') {
    return new ApiError(403, 'forbidden', message);
  }

  static notFound(message = 'Resource not found') {
    return new ApiError(404, 'not_found', message);
  }

  static conflict(message, details) {
    return new ApiError(409, 'conflict', message, details);
  }

  static unprocessable(message, details) {
    return new ApiError(422, 'validation_failed', message, details);
  }

  static tooManyRequests(message = 'Too many requests, please slow down') {
    return new ApiError(429, 'rate_limited', message);
  }

  static internal(message = 'Something went wrong on our side') {
    return new ApiError(500, 'internal_error', message);
  }
}

export default ApiError;
