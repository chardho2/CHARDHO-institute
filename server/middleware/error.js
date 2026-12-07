import { ZodError } from 'zod';
import { ApiError } from '../lib/errors.js';
import config from '../config.js';

/** JSON 404 for anything under /api that reached the end of the stack. */
export function apiNotFound(req, _res, next) {
  next(ApiError.notFound(`No API route matches ${req.method} ${req.originalUrl}`));
}

/** Central error handler: one consistent JSON error envelope. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, _res, _next) {
  let status = 500;
  let code = 'internal_error';
  let message = 'Something went wrong on our side';
  let details;

  if (err instanceof ApiError) {
    ({ status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 422;
    code = 'validation_failed';
    message = 'Some fields need attention';
    details = err.issues.map((issue) => ({
      field: issue.path.join('.') || '(body)',
      message: issue.message,
    }));
  } else if (err?.type === 'entity.too.large') {
    status = 413;
    code = 'payload_too_large';
    message = 'Request body is too large';
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    status = 400;
    code = 'invalid_json';
    message = 'Request body must be valid JSON';
  } else if (
    err?.code === '23505' ||
    (typeof err?.message === 'string' && err.message.includes('UNIQUE constraint failed'))
  ) {
    status = 409;
    code = 'conflict';
    message = 'A record with those details already exists';
  } else if (config.isProduction) {
    console.error('[error]', err);
  } else {
    console.error('[error]', err);
    details = { stack: err?.stack };
  }

  const payload = { error: { code, message } };
  if (details) payload.error.details = details;
  if (!config.isProduction && err?.stack && !details) payload.error.details = { stack: err.stack };

  req.log?.warn?.(`${status} ${code}: ${message}`);
  _res.status(status).json(payload);
}

export default errorHandler;
