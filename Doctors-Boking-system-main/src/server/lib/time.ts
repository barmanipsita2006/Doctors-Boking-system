/**
 * Date/time utilities.
 *
 * Policy (§77):
 * - All persisted timestamps are UTC (timestamptz).
 * - Appointment wall-clock values (`date`, `startTime`) are Asia/Kolkata
 *   calendar values: `date` is a pure calendar date (stored as @db.Date and
 *   always constructed/read through UTC midday-safe helpers), `startTime` is
 *   a 24h "HH:MM" IST string.
 * - We never compare date/time strings across timezones; comparisons happen
 *   on minutes-since-midnight integers or real Date objects.
 */

export const IST_OFFSET_MINUTES = 330; // UTC+05:30, no DST in India

/** Current IST calendar date as "YYYY-MM-DD". */
export function todayIst(now = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000);
  return ist.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" → Date safe for Prisma @db.Date (UTC midnight of that date). */
export function isoDateToDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Date/Prisma date → "YYYY-MM-DD". */
export function dateToIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "HH:MM" → minutes since midnight. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** minutes since midnight → "HH:MM". */
export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, minutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function isValidTimeRange(start: string, end: string): boolean {
  return timeToMinutes(start) < timeToMinutes(end);
}

/** "YYYY-MM-DD" → weekday 0=Sunday..6=Saturday (IST calendar date). */
export function weekdayOf(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Generate slot start times ["09:00","09:30",...] within [start,end). */
export function generateSlotStarts(
  start: string,
  end: string,
  durationMins: number
): string[] {
  const slots: string[] = [];
  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  for (let t = startMin; t + durationMins <= endMin; t += durationMins) {
    slots.push(minutesToTime(t));
  }
  return slots;
}

/** Does [s,e) overlap any of the blocked ranges? Ranges may be all-day. */
export function overlapsBlocked(
  slotStart: string,
  slotEnd: string,
  blocked: { startTime: string | null; endTime: string | null }[]
): boolean {
  const s = timeToMinutes(slotStart);
  const e = timeToMinutes(slotEnd);
  return blocked.some((b) => {
    const bs = b.startTime ? timeToMinutes(b.startTime) : 0;
    const be = b.endTime ? timeToMinutes(b.endTime) : 24 * 60;
    return s < be && e > bs;
  });
}

/** Add n calendar days to an ISO date string (timezone-free). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" → Date representing that IST day in UTC (for Date objects). */
export function istDayToUtcInstant(iso: string, time = "00:00"): Date {
  const [y, m, d] = iso.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - IST_OFFSET_MINUTES * 60_000);
}

/** UTC instant → IST wall-clock date + time. */
export function utcInstantToIst(date: Date): { date: string; time: string } {
  const ist = new Date(date.getTime() + IST_OFFSET_MINUTES * 60_000);
  return {
    date: ist.toISOString().slice(0, 10),
    time: ist.toISOString().slice(11, 16),
  };
}

/** Human-friendly IST formatting for receipts/emails. */
export function formatIst(iso: string, time?: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const base = date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  if (!time) return base;
  const [hh, mm] = time.split(":").map(Number);
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const ampm = hh < 12 ? "AM" : "PM";
  return `${base} · ${h12}:${String(mm).padStart(2, "0")} ${ampm} IST`;
}
