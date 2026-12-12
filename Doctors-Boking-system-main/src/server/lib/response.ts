import { NextResponse } from "next/server";
import { ERROR_CODES, type ApiSuccess, type ErrorCode, type Pagination } from "@mediai/shared-types";
import { ZodError } from "zod";
import { AppError } from "./errors";
import { logger } from "./logger";
import { env } from "../config/env";

/**
 * Response envelope helpers (§37) for Next.js route handlers.
 * Success: `{ success: true, message, data }`
 * Error:   `{ success: false, message, error: { code, details? } }`
 */

export function ok<T>(data: T, message = "OK", status = 200): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ success: true, message, data }, { status }) as NextResponse<
    ApiSuccess<T>
  >;
}

export function fail(
  code: ErrorCode | string,
  message: string,
  status: number,
  details?: unknown
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      message,
      error: { code, ...(details !== undefined ? { details } : {}) },
    },
    { status }
  );
}

/** Maps `AppError`, `ZodError` and unknown errors onto the error envelope. */
export function handleError(err: unknown): NextResponse {
  if (err instanceof AppError) {
    if (err.status >= 500) {
      logger.error({ code: err.code, err }, err.message);
    } else {
      logger.info({ code: err.code, msg: err.message }, "handled error");
    }
    return fail(
      err.code,
      err.expose ? err.message : "Internal server error",
      err.status,
      err.expose ? err.details : undefined
    );
  }

  if (err instanceof ZodError) {
    return fail(
      ERROR_CODES.VALIDATION_ERROR,
      "Validation failed",
      400,
      err.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
    );
  }

  const anyErr = err as { code?: string; status?: number; message?: string };
  if (anyErr?.code === "LIMIT_FILE_SIZE") {
    return fail(ERROR_CODES.VALIDATION_ERROR, "File is too large (max 10 MB)", 400);
  }

  logger.error({ err }, "unhandled error");
  return fail(
    ERROR_CODES.INTERNAL,
    env.isProd ? "Internal server error" : (anyErr?.message ?? "Internal server error"),
    500
  );
}

export function pagination(page: number, limit: number, total: number): Pagination {
  return {
    page,
    limit,
    total,
    totalPages: limit > 0 ? Math.ceil(total / limit) : 0,
  };
}
