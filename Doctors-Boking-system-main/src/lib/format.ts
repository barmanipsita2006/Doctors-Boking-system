import type { AppointmentStatus, ConsultationMode } from "./types";

/** ₹1,200 — Indian grouping, no decimals for whole-rupee fees. */
const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatInr(amount: number): string {
  return inr.format(Math.round(amount));
}

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const dateShortFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
});

const timeFmt = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/**
 * Appointment dates arrive either as `YYYY-MM-DD` (lists) or as a full ISO
 * timestamp (detail view) — both are normalized to a wall-clock day.
 */
export function toDateOnly(value: string): Date {
  const datePart = value.slice(0, 10);
  const [y, m, d] = datePart.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function formatDate(value: string): string {
  if (!value) return "";
  return dateFmt.format(toDateOnly(value));
}

export function formatDateShort(value: string): string {
  if (!value) return "";
  return dateShortFmt.format(toDateOnly(value));
}

/** `10:00` → `10:00 AM` */
export function formatTime(hhmm: string): string {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return timeFmt.format(d);
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

export function formatDateTime(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${dateFmt.format(d)} · ${timeFmt.format(d)}`;
}

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["second", 60],
  ["minute", 60],
  ["hour", 24],
  ["day", 7],
  ["week", 4.35],
  ["month", 12],
  ["year", Number.POSITIVE_INFINITY],
];

const relativeFmt = new Intl.RelativeTimeFormat("en-IN", { numeric: "auto" });

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  let seconds = (then - Date.now()) / 1000;
  for (const [unit, span] of RELATIVE_UNITS) {
    if (Math.abs(seconds) < span) return relativeFmt.format(Math.round(seconds), unit);
    seconds /= span;
  }
  return relativeFmt.format(Math.round(seconds), "year");
}

export function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDaysIso(from: string, days: number): string {
  const d = toDateOnly(from);
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isPastDate(dateOnly: string): boolean {
  return dateOnly < todayIso();
}

/** Whether an appointment is starting within the next 30 minutes. */
export function isJoinWindow(date: string, startTime: string): boolean {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  const [hh, mm] = startTime.split(":").map(Number);
  const start = new Date(y, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0, 0, 0);
  const diff = start.getTime() - Date.now();
  return diff <= 30 * 60_000 && diff > -60 * 60_000;
}

export const MODE_LABEL: Record<ConsultationMode, string> = {
  VIDEO: "Video consultation",
  IN_PERSON: "Clinic visit",
  AUDIO: "Audio consultation",
  CHAT: "Chat consultation",
};

export const MODE_SHORT: Record<ConsultationMode, string> = {
  VIDEO: "Video",
  IN_PERSON: "Clinic",
  AUDIO: "Audio",
  CHAT: "Chat",
};

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  PENDING: "Awaiting confirmation",
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REJECTED: "Declined",
  NO_SHOW: "Missed",
  RESCHEDULED: "Rescheduled",
};

export type Tone = "primary" | "accent" | "marigold" | "neutral";

export const STATUS_TONE: Record<AppointmentStatus, Tone> = {
  PENDING: "marigold",
  CONFIRMED: "primary",
  COMPLETED: "neutral",
  CANCELLED: "accent",
  REJECTED: "accent",
  NO_SHOW: "accent",
  RESCHEDULED: "marigold",
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.charAt(0) ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? "") : "";
  return (first + second).toUpperCase();
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}

export function classList(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}
