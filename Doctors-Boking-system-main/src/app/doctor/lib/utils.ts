import type { AppointmentStatus, ConsultationMode } from "@mediai/shared-types";
import type { AvailabilityWindow, DoctorTransition } from "../types";

/* ── Dates (Asia/Kolkata wall clock, per docs/API.md §Timezone) ─────────── */

export const IST_OFFSET_MIN = 330;

/** Today's calendar date in IST — matches the server's `todayIst()`. */
export function istToday(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MIN * 60_000).toISOString().slice(0, 10);
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function isValidTime(hhmm: string): boolean {
  return /^\d{2}:\d{2}$/.test(hhmm) && toMinutes(hhmm) >= 0 && toMinutes(hhmm) <= 1439;
}

export function weekdays(): Array<{ index: number; short: string; long: string }> {
  return [
    { index: 0, short: "Sun", long: "Sunday" },
    { index: 1, short: "Mon", long: "Monday" },
    { index: 2, short: "Tue", long: "Tuesday" },
    { index: 3, short: "Wed", long: "Wednesday" },
    { index: 4, short: "Thu", long: "Thursday" },
    { index: 5, short: "Fri", long: "Friday" },
    { index: 6, short: "Sat", long: "Saturday" },
  ];
}

/* ── Availability validation ────────────────────────────────────────────── */

export interface WindowIssue {
  index: number;
  field: "startTime" | "endTime" | "overlap";
  message: string;
}

/**
 * Client-side mirror of the server rules: end after start, valid HH:MM, and
 * no two windows on the same weekday may overlap.
 */
export function validateWindows(
  windows: Array<{ weekday: number; startTime: string; endTime: string }>
): WindowIssue[] {
  const issues: WindowIssue[] = [];

  windows.forEach((window, index) => {
    if (!isValidTime(window.startTime) || !isValidTime(window.endTime)) {
      issues.push({ index, field: "startTime", message: "Use a 24h time like 09:30" });
      return;
    }
    if (toMinutes(window.endTime) <= toMinutes(window.startTime)) {
      issues.push({ index, field: "endTime", message: "End time must be after the start time" });
    }
  });

  const byWeekday = new Map<number, Array<{ index: number; start: number; end: number }>>();
  windows.forEach((window, index) => {
    if (!isValidTime(window.startTime) || !isValidTime(window.endTime)) return;
    const bucket = byWeekday.get(window.weekday) ?? [];
    bucket.push({ index, start: toMinutes(window.startTime), end: toMinutes(window.endTime) });
    byWeekday.set(window.weekday, bucket);
  });

  byWeekday.forEach((bucket) => {
    const sorted = [...bucket].sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      const previous = sorted[i - 1]!;
      const current = sorted[i]!;
      if (current.start < previous.end) {
        issues.push({
          index: current.index,
          field: "overlap",
          message: "This window overlaps another one on the same day",
        });
      }
    }
  });

  return issues;
}

export function sortWindows(windows: AvailabilityWindow[]): AvailabilityWindow[] {
  return [...windows].sort((a, b) =>
    a.weekday === b.weekday
      ? toMinutes(a.startTime) - toMinutes(b.startTime)
      : a.weekday - b.weekday
  );
}

/* ── Appointment state machine ─────────────────────────────────────────── */

/** The four transitions docs/API.md grants a DOCTOR role. */
export const DOCTOR_TRANSITIONS: DoctorTransition[] = [
  "CONFIRMED",
  "REJECTED",
  "COMPLETED",
  "NO_SHOW",
];

export interface TransitionOption {
  to: DoctorTransition;
  label: string;
  blurb: string;
  tone: "primary" | "danger" | "quiet";
}

export const TRANSITION_COPY: Record<DoctorTransition, TransitionOption> = {
  CONFIRMED: {
    to: "CONFIRMED",
    label: "Confirm visit",
    blurb: "Locks the slot and notifies the patient it is going ahead.",
    tone: "primary",
  },
  REJECTED: {
    to: "REJECTED",
    label: "Decline request",
    blurb: "Declines the request and releases the slot for other patients.",
    tone: "danger",
  },
  COMPLETED: {
    to: "COMPLETED",
    label: "Mark completed",
    blurb: "Closes the visit. A prescription can still be attached afterwards.",
    tone: "primary",
  },
  NO_SHOW: {
    to: "NO_SHOW",
    label: "Record no-show",
    blurb: "The patient did not join. The slot is released.",
    tone: "danger",
  },
};

/**
 * Which of the doctor's four transitions are legal from `status`
 * (`APPOINTMENT_TRANSITIONS` in `@mediai/shared-types`).
 */
export function availableTransitions(
  status: AppointmentStatus,
  allowed: readonly AppointmentStatus[] = DOCTOR_TRANSITIONS
): DoctorTransition[] {
  const map: Record<AppointmentStatus, AppointmentStatus[]> = {
    PENDING: ["CONFIRMED", "REJECTED"],
    CONFIRMED: ["COMPLETED", "NO_SHOW"],
    RESCHEDULED: ["CONFIRMED", "CANCELLED"],
    COMPLETED: [],
    CANCELLED: [],
    REJECTED: [],
    NO_SHOW: [],
  };
  return (map[status] ?? []).filter((next): next is DoctorTransition =>
    (allowed as readonly string[]).includes(next)
  );
}

/* ── Misc ──────────────────────────────────────────────────────────────── */

export const LOCATION_LABEL: Record<ConsultationMode, string> = {
  VIDEO: "Video",
  IN_PERSON: "In person",
  AUDIO: "Audio",
  CHAT: "Chat",
};

export function ageFromDob(dateOfBirth: string | null): number | null {
  if (!dateOfBirth) return null;
  const then = new Date(dateOfBirth).getTime();
  if (Number.isNaN(then)) return null;
  return Math.floor((Date.now() - then) / (365.25 * 24 * 60 * 60 * 1000));
}

/** Triggers a browser download for an authenticated binary response. */
export async function downloadBlob(url: string, fallbackName: string): Promise<void> {
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) {
    let message = `Download failed (${response.status})`;
    try {
      const body = (await response.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      /* non-JSON error body */
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename="?([^"]+)"?/.exec(disposition);
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = match?.[1] ?? fallbackName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
