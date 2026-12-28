export class AppError extends Error {
  constructor(statusCode, message, code = 'ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route ${req.method} ${req.originalUrl} not found.`,
    code: 'NOT_FOUND',
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Invalid JSON request body.',
      code: 'INVALID_JSON',
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
  }

  if (typeof err?.message === 'string' && err.message.includes('CHECK constraint failed')) {
    return res.status(400).json({
      error: 'Task data failed database constraints.',
      code: 'CONSTRAINT_ERROR',
    });
  }

  console.error('[server error]', err);
  return res.status(500).json({
    error: 'Internal server error.',
    code: 'INTERNAL_ERROR',
  });
}
