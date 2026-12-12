import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import { notify } from "../services/notification.service";
import { dateToIsoDate, istDayToUtcInstant, todayIst, addDays, utcInstantToIst } from "../lib/time";
import { getSetting } from "../services/setting.service";

/**
 * Appointment reminder scheduler (§27).
 * Runs in-process with a 60s tick; offsets are configurable through
 * SystemSettings (`reminder_offsets_minutes`, default 24h / 1h / 15m).
 * Duplicate sends are prevented by checking existing notifications.
 * When Redis is available, move this payload to BullMQ unchanged.
 */
let timer: NodeJS.Timeout | null = null;

export function startReminderJobs(): void {
  if (timer) return;
  timer = setInterval(() => {
    void tick().catch((err) => logger.error({ err }, "reminder tick failed"));
  }, 60_000);
  logger.info("appointment reminder scheduler started");
}

export function stopReminderJobs(): void {
  if (timer) clearInterval(timer);
  timer = null;
}

async function tick(): Promise<void> {
  const offsets = await getSetting<number[]>("reminder_offsets_minutes", [1440, 60, 15]);
  const now = Date.now();

  // Candidate window: today + tomorrow in IST covers every supported offset.
  const from = istDayToUtcInstant(todayIst(new Date(now)));
  const to = istDayToUtcInstant(addDays(todayIst(new Date(now)), 1));

  const appointments = await prisma.appointment.findMany({
    where: {
      status: { in: ["CONFIRMED", "RESCHEDULED"] },
      date: { gte: from, lte: to },
    },
    include: {
      patient: { include: { user: { select: { fullName: true } } } },
      doctor: { include: { user: { select: { fullName: true } } } },
    },
    take: 500,
  });

  for (const appointment of appointments) {
    const startInstant = istDayToUtcInstant(
      dateToIsoDate(appointment.date),
      appointment.startTime
    );
    const startIst = utcInstantToIst(startInstant);

    for (const offsetMinutes of offsets) {
      // Has the "start − offset" moment just passed (within this tick)?
      const dueAt = startInstant.getTime() - offsetMinutes * 60_000;
      if (now < dueAt || now - dueAt > 120_000) continue;

      const alreadySent = await prisma.notification.findFirst({
        where: {
          type: "APPOINTMENT_REMINDER",
          data: { path: ["appointmentId"], equals: appointment.id },
          createdAt: { gte: new Date(dueAt - 60_000) },
        },
        select: { id: true },
      });
      if (alreadySent) continue;

      const label =
        offsetMinutes >= 1440
          ? "tomorrow"
          : offsetMinutes >= 60
            ? `in ${Math.round(offsetMinutes / 60)} hour(s)`
            : `in ${offsetMinutes} minutes`;

      await notify({
        userId: appointment.patient.userId,
        type: "APPOINTMENT_REMINDER",
        title: "Appointment reminder",
        body: `You have an appointment with Dr. ${appointment.doctor.user.fullName} ${label} at ${appointment.startTime} IST.`,
        data: { appointmentId: appointment.id },
        email: {
          template: "appointment_reminder",
          data: {
            doctor: `Dr. ${appointment.doctor.user.fullName}`,
            when: label,
            mode: appointment.mode,
            appointmentId: appointment.id,
          },
        },
      });

      logger.info(
        { appointmentId: appointment.id, offsetMinutes, start: `${startIst.date} ${startIst.time}` },
        "reminder sent"
      );
    }
  }
}
