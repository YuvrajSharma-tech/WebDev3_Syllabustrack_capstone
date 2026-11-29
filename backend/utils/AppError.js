// Error with an HTTP status code that the central error handler understands.
class AppError extends Error {
  constructor(message, statusCode = 500, code) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = code; // optional machine-readable code, e.g. TOKEN_EXPIRED
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
