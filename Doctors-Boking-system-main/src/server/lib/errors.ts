import type { ErrorCode } from "@mediai/shared-types";
import { ERROR_CODES } from "@mediai/shared-types";

/**
 * Application error with a machine-readable code and HTTP status.
 * The central error middleware converts these into the §37 error envelope.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode | string;
  readonly details?: unknown;
  readonly expose: boolean;

  constructor(
    status: number,
    code: ErrorCode | string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.expose = status < 500;
    Error.captureStackTrace?.(this, AppError);
  }

  static validation(message: string, details?: unknown) {
    return new AppError(400, ERROR_CODES.VALIDATION_ERROR, message, details);
  }
  static unauthenticated(message = "Authentication required") {
    return new AppError(401, ERROR_CODES.UNAUTHENTICATED, message);
  }
  static forbidden(message = "You do not have access to this resource") {
    return new AppError(403, ERROR_CODES.FORBIDDEN, message);
  }
  static notFound(message = "Resource not found") {
    return new AppError(404, ERROR_CODES.NOT_FOUND, message);
  }
  static conflict(message: string, code: string = ERROR_CODES.CONFLICT) {
    return new AppError(409, code, message);
  }
  static slotUnavailable(message = "Appointment slot is no longer available") {
    return new AppError(409, ERROR_CODES.SLOT_UNAVAILABLE, message);
  }
  static rateLimited(message = "Too many requests, please try again later") {
    return new AppError(429, ERROR_CODES.RATE_LIMITED, message);
  }
  static internal(message = "Internal server error") {
    return new AppError(500, ERROR_CODES.INTERNAL, message);
  }
}
