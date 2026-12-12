import type { ZodType } from "zod";
import { AppError } from "../lib/errors";

/**
 * Boundary validation (§38). Returns the parsed value or throws an
 * `AppError` carrying a `VALIDATION_ERROR` with zod field details in the
 * exact shape the old Express middleware produced: `[{ path, message }]`.
 */
export function validate<T>(schema: ZodType<T>, data: unknown, message = "Validation failed"): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw AppError.validation(
      message,
      result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
    );
  }
  return result.data;
}

/** Query-string validation (same details shape, distinct default message). */
export function validateQuery<T>(
  schema: ZodType<T>,
  data: unknown,
  message = "Invalid query parameters"
): T {
  return validate(schema, data, message);
}
