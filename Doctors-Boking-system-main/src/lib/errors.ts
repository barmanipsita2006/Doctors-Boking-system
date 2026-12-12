/**
 * Typed API error surface.
 *
 * The API always answers with `{ success:false, message, error:{ code } }`.
 * Everything downstream (toasts, booking recovery, maintenance screen) keys
 * off `code`, never off message text.
 */

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "SLOT_UNAVAILABLE"
  | "RATE_LIMITED"
  | "PAYMENT_FAILED"
  | "INVALID_TRANSITION"
  | "MAINTENANCE"
  | "AI_PROVIDER_ERROR"
  | "INTERNAL"
  // client-side codes
  | "NETWORK_ERROR"
  | "CLIENT_ERROR";

export interface FieldIssue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details: unknown;

  constructor(params: { code: ApiErrorCode; message: string; status: number; details?: unknown }) {
    super(params.message);
    this.name = "ApiError";
    this.code = params.code;
    this.status = params.status;
    this.details = params.details;
  }

  get fieldIssues(): FieldIssue[] {
    if (!Array.isArray(this.details)) return [];
    return (this.details as FieldIssue[]).filter(
      (d) => typeof d?.path === "string" && typeof d?.message === "string"
    );
  }
}

const KNOWN_CODES = new Set<string>([
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "SLOT_UNAVAILABLE",
  "RATE_LIMITED",
  "PAYMENT_FAILED",
  "INVALID_TRANSITION",
  "MAINTENANCE",
  "AI_PROVIDER_ERROR",
  "INTERNAL",
]);

/** Reads the machine code off anything that looks like an API failure. */
export function getErrorCode(err: unknown): ApiErrorCode | null {
  if (err instanceof ApiError) return err.code;
  if (typeof err !== "object" || err === null) return null;
  const code = (err as { code?: unknown }).code;
  if (typeof code === "string" && KNOWN_CODES.has(code)) return code as ApiErrorCode;
  return null;
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

export function isSlotUnavailable(err: unknown): boolean {
  return getErrorCode(err) === "SLOT_UNAVAILABLE";
}

export function isRateLimited(err: unknown): boolean {
  return getErrorCode(err) === "RATE_LIMITED";
}

/** Human-first copy for every code the API can return. */
const FRIENDLY: Record<string, string> = {
  VALIDATION_ERROR: "Please check the highlighted fields and try again.",
  UNAUTHENTICATED: "Your session expired. Please sign in again.",
  FORBIDDEN: "You don't have permission to do that.",
  NOT_FOUND: "We couldn't find what you were looking for.",
  CONFLICT: "That action conflicts with the current state — refresh and retry.",
  SLOT_UNAVAILABLE: "That time slot was just taken. Please pick another one.",
  RATE_LIMITED: "You're going a little fast — wait a moment and try again.",
  PAYMENT_FAILED: "The payment didn't go through. No money was deducted — please retry.",
  INVALID_TRANSITION: "That status change isn't allowed right now.",
  MAINTENANCE: "MediAI is undergoing scheduled maintenance. Please try again shortly.",
  AI_PROVIDER_ERROR: "The AI assistant is unavailable right now. You can still browse and book.",
  INTERNAL: "Something went wrong on our side. Please try again.",
  NETWORK_ERROR: "We couldn't reach MediAI. Check your connection and retry.",
  CLIENT_ERROR: "Something went wrong. Please try again.",
};

/** Message that is safe to show a patient. */
export function friendlyMessage(err: unknown, fallback = FRIENDLY.CLIENT_ERROR): string {
  if (err instanceof ApiError) {
    if (err.code === "VALIDATION_ERROR" && err.fieldIssues.length > 0) {
      return err.fieldIssues[0].message;
    }
    if (err.status >= 500 && err.code === "INTERNAL") return FRIENDLY.INTERNAL;
    return (FRIENDLY[err.code] ?? err.message) || fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export const ERROR_COPY = FRIENDLY;
