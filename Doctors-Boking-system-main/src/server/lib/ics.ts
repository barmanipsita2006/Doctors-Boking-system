import { dateToIsoDate } from "./time";

/** Escape text per RFC 5545. */
function icsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function compactStamp(isoDate: string, hhmm: string): string {
  const digits = `${isoDate.replace(/-/g, "")}T${hhmm.replace(":", "")}00`;
  return digits;
}

export function appointmentToIcs(input: {
  id: string;
  title: string;
  description: string;
  location: string;
  date: Date | string;
  startTime: string;
  endTime: string;
}): string {
  const date = typeof input.date === "string" ? input.date.slice(0, 10) : dateToIsoDate(input.date);
  const dtStart = compactStamp(date, input.startTime);
  const dtEnd = compactStamp(date, input.endTime);
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MediAI//Appointments//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${input.id}@mediai`,
    `DTSTAMP:${now}`,
    `DTSTART;TZID=Asia/Kolkata:${dtStart}`,
    `DTEND;TZID=Asia/Kolkata:${dtEnd}`,
    `SUMMARY:${icsText(input.title)}`,
    `DESCRIPTION:${icsText(input.description)}`,
    `LOCATION:${icsText(input.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** Google Calendar template URL (IST wall clock encoded as local floating time). */
export function googleCalendarUrl(input: {
  title: string;
  details: string;
  location: string;
  date: string;
  startTime: string;
  endTime: string;
}): string {
  const dates = `${compactStamp(input.date, input.startTime)}/${compactStamp(input.date, input.endTime)}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: input.title,
    dates,
    details: input.details,
    location: input.location,
    ctz: "Asia/Kolkata",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
