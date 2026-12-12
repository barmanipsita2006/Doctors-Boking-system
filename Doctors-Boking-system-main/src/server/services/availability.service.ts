import { prisma } from "../lib/prisma";
import { AppError } from "../lib/errors";
import {
  addDays,
  dateToIsoDate,
  generateSlotStarts,
  isoDateToDate,
  overlapsBlocked,
  timeToMinutes,
  todayIst,
  weekdayOf,
  minutesToTime,
  IST_OFFSET_MINUTES,
} from "../lib/time";
import type { ConsultationMode } from "@prisma/client";

export interface Slot {
  start: string;
  end: string;
  available: boolean;
  mode: ConsultationMode;
}

interface AvailabilityWindow {
  id: string;
  weekday: number;
  startTime: string;
  endTime: string;
  slotDurationMins: number;
  locationType: ConsultationMode;
  clinicId: string | null;
}

/**
 * The access token carries the auth `User.id`, but every availability row
 * references `Doctor.id` — passing the session id straight through violates
 * `DoctorAvailability_doctorId_fkey` (P2003) on writes and silently returns
 * an empty schedule on reads. DOCTOR-role users without a doctor profile are
 * a data inconsistency, so they get a 404 rather than a server error.
 */
export async function requireDoctorId(userId: string): Promise<string> {
  const doctor = await prisma.doctor.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!doctor) throw AppError.notFound("Doctor profile not found");
  return doctor.id;
}

/**
 * Computes real slots from the database:
 * recurring availability − blocked ranges − already-taken active appointments.
 * The AI layer calls this — it never invents availability (§51).
 */
export async function getSlotsForDate(
  doctorId: string,
  dateIso: string,
  options: { mode?: ConsultationMode; onlyAvailable?: boolean } = {}
): Promise<Slot[]> {
  const weekday = weekdayOf(dateIso);
  const date = isoDateToDate(dateIso);

  const [windows, blocked, taken] = await Promise.all([
    prisma.doctorAvailability.findMany({
      where: {
        doctorId,
        weekday,
        active: true,
        ...(options.mode ? { locationType: options.mode } : {}),
      },
      orderBy: { startTime: "asc" },
    }),
    prisma.blockedSlot.findMany({ where: { doctorId, date } }),
    prisma.appointment.findMany({
      where: {
        doctorId,
        date,
        status: { in: ["PENDING", "CONFIRMED", "RESCHEDULED"] },
        ...(options.mode ? { mode: options.mode } : {}),
      },
      select: { startTime: true, endTime: true, mode: true },
    }),
  ]);

  // Slots that already ended today can no longer be booked (§17).
  const today = todayIst();
  const nowIstMinutes = (() => {
    if (dateIso !== today) return -1;
    const ist = new Date(Date.now() + IST_OFFSET_MINUTES * 60_000);
    return ist.getUTCHours() * 60 + ist.getUTCMinutes();
  })();

  const slots: Slot[] = [];
  for (const win of windows as AvailabilityWindow[]) {
    const starts = generateSlotStarts(win.startTime, win.endTime, win.slotDurationMins);
    for (const start of starts) {
      const end = minutesToTime(timeToMinutes(start) + win.slotDurationMins);
      if (nowIstMinutes >= 0 && timeToMinutes(end) <= nowIstMinutes + 10) continue;
      const blockedHit = overlapsBlocked(start, end, blocked);
      const takenHit = taken.some(
        (t) => timeToMinutes(start) < timeToMinutes(t.endTime) && timeToMinutes(end) > timeToMinutes(t.startTime)
      );
      const available = !blockedHit && !takenHit;
      if (options.onlyAvailable && !available) continue;
      slots.push({ start, end, available, mode: win.locationType });
    }
  }

  // Deterministic order (start time) even across multiple windows.
  slots.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  return slots;
}

/** Next available slot from `fromIso` (default: today) within `horizonDays`. */
export async function getNextAvailableSlot(
  doctorId: string,
  fromIso = todayIst(),
  horizonDays = 14
): Promise<{ date: string; time: string } | null> {
  for (let i = 0; i < horizonDays; i++) {
    const date = addDays(fromIso, i);
    const slots = await getSlotsForDate(doctorId, date, { onlyAvailable: true });
    if (slots.length > 0) return { date, time: slots[0].start };
  }
  return null;
}

/** Availability across a date range — powers the profile calendar (§18). */
export async function getAvailabilityRange(
  doctorId: string,
  fromIso: string,
  days: number
): Promise<Array<{ date: string; slots: Slot[] }>> {
  const out: Array<{ date: string; slots: Slot[] }> = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(fromIso, i);
    const slots = await getSlotsForDate(doctorId, date, { onlyAvailable: true });
    out.push({ date, slots });
  }
  return out;
}

// ── Doctor-managed availability configuration ──

export async function replaceAvailability(
  doctorId: string,
  windows: Array<{
    weekday: number;
    startTime: string;
    endTime: string;
    slotDurationMins: number;
    clinicId?: string;
    locationType: ConsultationMode;
  }>
): Promise<void> {
  for (const w of windows) {
    if (timeToMinutes(w.endTime) <= timeToMinutes(w.startTime)) {
      throw new Error(`Invalid window for weekday ${w.weekday}: end must be after start`);
    }
  }
  await prisma.$transaction([
    prisma.doctorAvailability.deleteMany({ where: { doctorId } }),
    prisma.doctorAvailability.createMany({
      data: windows.map((w) => ({
        doctorId,
        weekday: w.weekday,
        startTime: w.startTime,
        endTime: w.endTime,
        slotDurationMins: w.slotDurationMins,
        clinicId: w.clinicId,
        locationType: w.locationType,
      })),
    }),
  ]);
}

export async function listAvailability(doctorId: string) {
  return prisma.doctorAvailability.findMany({
    where: { doctorId },
    orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
    include: { clinic: { select: { id: true, name: true } } },
  });
}

export async function addBlockedSlot(
  doctorId: string,
  input: { date: string; startTime?: string; endTime?: string; reason?: string }
) {
  return prisma.blockedSlot.create({
    data: {
      doctorId,
      date: isoDateToDate(input.date),
      startTime: input.startTime,
      endTime: input.endTime,
      reason: input.reason,
    },
  });
}

export async function removeBlockedSlot(doctorId: string, id: string) {
  const result = await prisma.blockedSlot.deleteMany({ where: { id, doctorId } });
  return result.count > 0;
}

export async function listBlockedSlots(doctorId: string, fromIso = todayIst(), days = 60) {
  const rows = await prisma.blockedSlot.findMany({
    where: {
      doctorId,
      date: { gte: isoDateToDate(fromIso), lte: isoDateToDate(addDays(fromIso, days)) },
    },
    orderBy: { date: "asc" },
  });
  return rows.map((r) => ({ ...r, date: dateToIsoDate(r.date) }));
}
