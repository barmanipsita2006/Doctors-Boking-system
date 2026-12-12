import { randomUUID } from "crypto";

/** India — configurable through admin SystemSettings (`emergency_number`). */
export const DEFAULT_EMERGENCY_NUMBER = "112";
export const APP_TIMEZONE = "Asia/Kolkata";
export const CURRENCY = "INR";

export const SLOT_DURATIONS = [15, 20, 30, 45, 60] as const;

export const ALLOWED_MIME_TYPES: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

export const RATE_LIMITS = {
  login: { windowMs: 15 * 60_000, max: 10 },
  register: { windowMs: 60 * 60_000, max: 5 },
  otp: { windowMs: 15 * 60_000, max: 5 },
  passwordReset: { windowMs: 60 * 60_000, max: 5 },
  ai: { windowMs: 15 * 60_000, max: 20 },
  search: { windowMs: 60_000, max: 120 },
  booking: { windowMs: 60_000, max: 20 },
  payment: { windowMs: 60_000, max: 30 },
  default: { windowMs: 60_000, max: 300 },
} as const;

export function newId(): string {
  return randomUUID();
}
