export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(statusCode: number, message: string, isOperational = true) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name        = "ApiError";
    this.statusCode  = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this);
  }

  static badRequest(msg: string)   { return new ApiError(400, msg); }
  static unauthorized(msg = "Unauthorized") { return new ApiError(401, msg); }
  static forbidden(msg = "Forbidden")       { return new ApiError(403, msg); }
  static notFound(msg: string)              { return new ApiError(404, msg); }
  static conflict(msg: string)              { return new ApiError(409, msg); }
  static tooManyRequests(msg = "Too many requests") { return new ApiError(429, msg); }
  static internal(msg = "Internal server error") {
    return new ApiError(500, msg, false);
  }
}
