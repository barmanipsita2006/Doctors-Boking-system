import { prisma } from "../lib/prisma";
import { AppError } from "../lib/errors";
import { ERROR_CODES, canTransition, type AppointmentStatus } from "@mediai/shared-types";
import { Prisma, type Prisma as PrismaTypes } from "@prisma/client";
import {
  isoDateToDate,
  dateToIsoDate,
  timeToMinutes,
  minutesToTime,
  todayIst,
} from "../lib/time";
import { getSlotsForDate } from "./availability.service";
import { notify } from "./notification.service";
import { audit } from "./audit.service";

/**
 * Appointment service.
 *
 * Double-booking prevention (§20) — three independent layers:
 *  1. slot availability is recomputed from availability + blocks + active rows
 *  2. everything happens inside a single transaction
 *  3. the `slotKey` UNIQUE constraint is the final arbiter: only one active
 *     appointment (PENDING/CONFIRMED/RESCHEDULED) can hold
 *     `doctorId|date|startTime`. A concurrent insert fails with P2002 and is
 *     translated into SLOT_UNAVAILABLE.
 */

function slotKey(doctorId: string, dateIso: string, startTime: string): string {
  return `${doctorId}|${dateIso}|${startTime}`;
}

async function resolveSlotEnd(
  doctorId: string,
  dateIso: string,
  startTime: string
): Promise<{ endTime: string; window: { clinicId: string | null; locationType: string } | null }> {
  const slots = await getSlotsForDate(doctorId, dateIso);
  const match = slots.find((s) => s.start === startTime);
  if (!match) return { endTime: minutesToTime(timeToMinutes(startTime) + 30), window: null };
  return { endTime: match.end, window: { clinicId: null, locationType: match.mode } };
}

function meetingRoomName(appointmentId: string): string {
  return `mediai-${appointmentId.replace(/-/g, "").slice(0, 20)}`;
}

export async function bookAppointment(
  patientUserId: string,
  input: {
    doctorId: string;
    date: string;
    startTime: string;
    mode: "IN_PERSON" | "VIDEO" | "AUDIO" | "CHAT";
    clinicId?: string;
    reason?: string;
    documentIds?: string[];
    createdViaAi?: boolean;
  }
) {
  const patient = await prisma.patient.findUnique({ where: { userId: patientUserId } });
  if (!patient) throw AppError.notFound("Patient profile not found");

  const doctor = await prisma.doctor.findFirst({
    where: { id: input.doctorId, status: "VERIFIED", deletedAt: null },
    include: {
      user: { select: { fullName: true } },
      clinicAssignments: { select: { clinicId: true, isPrimary: true } },
    },
  });
  if (!doctor) throw AppError.notFound("Doctor not found");

  const { endTime } = await resolveSlotEnd(doctor.id, input.date, input.startTime);
  const needsMeetingRoom = input.mode !== "IN_PERSON";
  const key = slotKey(doctor.id, input.date, input.startTime);

  try {
    const appointment = await prisma.$transaction(async (tx) => {
      // Layer 1: confirm the requested slot exists in this doctor's schedule.
      const slots = await getSlotsForDate(doctor.id, input.date, { onlyAvailable: true });
      const slot = slots.find((s) => s.start === input.startTime && s.mode === input.mode);
      if (!slot) throw AppError.slotUnavailable();

      // Layer 2: re-check inside the transaction for already-committed rows.
      const active = await tx.appointment.count({
        where: {
          doctorId: doctor.id,
          date: isoDateToDate(input.date),
          startTime: input.startTime,
          status: { in: ["PENDING", "CONFIRMED", "RESCHEDULED"] },
        },
      });
      if (active > 0) throw AppError.slotUnavailable();

      // Layer 3: the unique constraint makes this insert the arbiter.
      const created = await tx.appointment.create({
        data: {
          patientId: patient.id,
          doctorId: doctor.id,
          clinicId: input.clinicId ?? doctor.clinicAssignments?.[0]?.clinicId ?? null,
          date: isoDateToDate(input.date),
          startTime: input.startTime,
          endTime,
          mode: input.mode,
          status: "PENDING",
          reason: input.reason,
          slotKey: key,
          meetingRoom: needsMeetingRoom ? meetingRoomName(String(Date.now())) : null,
          createdViaAi: input.createdViaAi ?? false,
        },
      });
      // Full status history from the very first state (§78).
      await tx.appointmentStatusHistory.create({
        data: {
          appointmentId: created.id,
          toStatus: "PENDING",
          note: input.createdViaAi ? "Booked via AI assistant" : "Booked by patient",
          actorUserId: patientUserId,
        },
      });
      return created;
    });

    await notify({
      userId: patientUserId,
      type: "APPOINTMENT_BOOKED",
      title: "Appointment requested",
      body: `Your appointment request with Dr. ${doctor.user.fullName} on ${input.date} at ${input.startTime} was received.`,
      data: { appointmentId: appointment.id },
      email: {
        template: "appointment_confirmation",
        data: {
          doctor: `Dr. ${doctor.user.fullName}`,
          date: input.date,
          time: input.startTime,
          mode: input.mode,
          appointmentId: appointment.id,
        },
      },
    });

    await notify({
      userId: doctor.userId,
      type: "APPOINTMENT_BOOKED",
      title: "New appointment request",
      body: `A patient requested ${input.date} at ${input.startTime}.`,
      data: { appointmentId: appointment.id },
    });

    return appointment;
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      throw AppError.slotUnavailable();
    }
    throw err;
  }
}

// ── State machine (§78) ──

export async function transitionAppointment(params: {
  appointmentId: string;
  actorUserId: string;
  actorRole: "PATIENT" | "DOCTOR" | "ADMIN";
  to: AppointmentStatus;
  note?: string;
}) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: params.appointmentId },
    include: {
      doctor: { include: { user: { select: { fullName: true } } } },
      patient: { include: { user: { select: { fullName: true } } } },
      payment: true,
    },
  });
  if (!appointment) throw AppError.notFound("Appointment not found");

  assertActorAllowed(appointment, params.actorUserId, params.actorRole);

  if (!canTransition(appointment.status, params.to)) {
    throw new AppError(
      409,
      ERROR_CODES.INVALID_TRANSITION,
      `Cannot change appointment from ${appointment.status} to ${params.to}`
    );
  }

  const freesSlot = ["CANCELLED", "REJECTED"].includes(params.to);

  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.appointment.findUniqueOrThrow({
      where: { id: params.appointmentId },
      select: { status: true },
    });
    // Optimistic guard: status must not have changed mid-flight.
    if (current.status !== appointment.status) {
      throw AppError.conflict("Appointment changed, please refresh");
    }

    const row = await tx.appointment.update({
      where: { id: params.appointmentId },
      data: {
        status: params.to,
        // Cancelling/rejecting releases the slot for other patients.
        slotKey: freesSlot ? null : appointment.slotKey,
        ...(freesSlot ? { cancelledBy: params.actorUserId, cancelReason: params.note } : {}),
      },
    });

    await tx.appointmentStatusHistory.create({
      data: {
        appointmentId: appointment.id,
        fromStatus: appointment.status,
        toStatus: params.to,
        actorUserId: params.actorUserId,
        note: params.note,
      },
    });
    return row;
  });

  // Side effects after commit.
  const dateIso = dateToIsoDate(appointment.date);
  if (params.to === "CONFIRMED") {
    await notify({
      userId: appointment.patient.userId,
      type: "APPOINTMENT_CONFIRMED",
      title: "Appointment confirmed",
      body: `Dr. ${appointment.doctor.user.fullName} confirmed your appointment on ${dateIso} at ${appointment.startTime}.`,
      data: { appointmentId: appointment.id },
      email: {
        template: "appointment_confirmation",
        data: {
          doctor: `Dr. ${appointment.doctor.user.fullName}`,
          date: dateIso,
          time: appointment.startTime,
          mode: appointment.mode,
          appointmentId: appointment.id,
        },
      },
    });
  }
  if (freesSlot) {
    await notify({
      userId: appointment.patient.userId,
      type: "APPOINTMENT_CANCELLED",
      title: `Appointment ${params.to.toLowerCase()}`,
      body: `Your appointment on ${dateIso} at ${appointment.startTime} was ${params.to.toLowerCase()}.`,
      data: { appointmentId: appointment.id },
      email: {
        template: "appointment_cancelled",
        data: {
          doctor: `Dr. ${appointment.doctor.user.fullName}`,
          date: dateIso,
          time: appointment.startTime,
          reason: params.note ?? "",
        },
      },
    });
  }

  await audit({
    actorId: params.actorUserId,
    action: `APPOINTMENT_${params.to}`,
    resource: "appointment",
    resourceId: appointment.id,
    metadata: { from: appointment.status, to: params.to },
  });

  return updated;
}

function assertActorAllowed(
  appointment: {
    patient: { userId: string };
    doctor: { userId: string };
  },
  actorUserId: string,
  actorRole: "PATIENT" | "DOCTOR" | "ADMIN"
): void {
  if (actorRole === "ADMIN") return;
  if (actorRole === "PATIENT" && appointment.patient.userId !== actorUserId) {
    throw AppError.forbidden();
  }
  if (actorRole === "DOCTOR" && appointment.doctor.userId !== actorUserId) {
    throw AppError.forbidden();
  }
}

// ── Rescheduling (§22) ──

export async function requestReschedule(
  patientUserId: string,
  appointmentId: string,
  input: { date: string; startTime: string; reason?: string }
) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { patient: true, doctor: true },
  });
  if (!appointment) throw AppError.notFound("Appointment not found");
  if (appointment.patient.userId !== patientUserId) throw AppError.forbidden();
  if (!["PENDING", "CONFIRMED"].includes(appointment.status)) {
    throw AppError.conflict("Only pending or confirmed appointments can be rescheduled");
  }

  // The requested slot must exist and be free right now.
  const slots = await getSlotsForDate(appointment.doctorId, input.date, { onlyAvailable: true });
  if (!slots.some((s) => s.start === input.startTime)) {
    throw AppError.slotUnavailable("That slot is not available for rescheduling");
  }

  const updated = await prisma.appointment.update({
    where: { id: appointmentId },
    data: {
      rescheduleRequestedAt: new Date(),
      rescheduleRequestDate: isoDateToDate(input.date),
      rescheduleRequestTime: input.startTime,
      rescheduleReason: input.reason,
    },
  });

  await notify({
    userId: appointment.doctor.userId,
    type: "APPOINTMENT_RESCHEDULED",
    title: "Reschedule request",
    body: `A patient requested to move an appointment to ${input.date} at ${input.startTime}.`,
    data: { appointmentId },
  });

  return updated;
}

export async function respondToReschedule(
  doctorUserId: string,
  appointmentId: string,
  approve: boolean
) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      doctor: { include: { user: { select: { fullName: true } } } },
      patient: { include: { user: { select: { fullName: true } } } },
    },
  });
  if (!appointment) throw AppError.notFound("Appointment not found");
  if (appointment.doctor.userId !== doctorUserId) throw AppError.forbidden();
  if (!appointment.rescheduleRequestDate || !appointment.rescheduleRequestTime) {
    throw AppError.conflict("No reschedule request pending");
  }

  const newDate = dateToIsoDate(appointment.rescheduleRequestDate);
  const newTime = appointment.rescheduleRequestTime;

  if (!approve) {
    const reverted = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        rescheduleRequestedAt: null,
        rescheduleRequestDate: null,
        rescheduleRequestTime: null,
        rescheduleReason: null,
      },
    });
    await notify({
      userId: appointment.patient.userId ?? "",
      type: "APPOINTMENT_RESCHEDULED",
      title: "Reschedule declined",
      body: `Dr. could not move your appointment to ${newDate} ${newTime}. Your original slot is unchanged.`,
      data: { appointmentId },
    });
    return reverted;
  }

  const key = slotKey(appointment.doctorId, newDate, newTime);
  try {
    const updated = await prisma.$transaction(async (tx) => {
      // Free the old slot, claim the new one — unique constraint arbitrates.
      const row = await tx.appointment.update({
        where: { id: appointmentId },
        data: {
          originalDate: appointment.date,
          originalStartTime: appointment.startTime,
          date: isoDateToDate(newDate),
          startTime: newTime,
          endTime: minutesToTime(timeToMinutes(newTime) + 30),
          slotKey: key,
          status: "RESCHEDULED",
          rescheduleRequestedAt: null,
          rescheduleRequestDate: null,
          rescheduleRequestTime: null,
        },
      });
      await tx.appointmentStatusHistory.create({
        data: {
          appointmentId,
          fromStatus: appointment.status,
          toStatus: "RESCHEDULED",
          actorUserId: doctorUserId,
          note: `Approved move to ${newDate} ${newTime}`,
        },
      });
      return row;
    });

    await notify({
      userId: appointment.patient.userId ?? "",
      type: "APPOINTMENT_RESCHEDULED",
      title: "Appointment rescheduled",
      body: `Your appointment moved to ${newDate} at ${newTime}.`,
      data: { appointmentId },
      email: {
        template: "appointment_confirmation",
        data: {
          doctor: `Dr. ${appointment.doctor.user.fullName}`,
          date: newDate,
          time: newTime,
          mode: appointment.mode,
          appointmentId,
        },
      },
    });
    return updated;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw AppError.slotUnavailable("The requested slot was just taken");
    }
    throw err;
  }
}

// ── Queries ──

export async function listAppointments(
  viewer: { id: string; role: "PATIENT" | "DOCTOR" | "ADMIN" },
  filters: {
    status?: AppointmentStatus;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  }
) {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;

  const where: PrismaTypes.AppointmentWhereInput = {
    ...(viewer.role === "PATIENT" ? { patient: { userId: viewer.id } } : {}),
    ...(viewer.role === "DOCTOR" ? { doctor: { userId: viewer.id } } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.from || filters.to
      ? {
          date: {
            ...(filters.from ? { gte: isoDateToDate(filters.from) } : {}),
            ...(filters.to ? { lte: isoDateToDate(filters.to) } : {}),
          },
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.appointment.count({ where }),
    prisma.appointment.findMany({
      where,
      orderBy: [{ date: "desc" }, { startTime: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        doctor: {
          include: {
            user: { select: { fullName: true, avatarUrl: true } },
            specialization: { select: { name: true } },
          },
        },
        patient: { include: { user: { select: { fullName: true, email: true, phone: true } } } },
        clinic: { select: { id: true, name: true, address: true, city: true } },
        payment: { select: { id: true, amount: true, status: true } },
      },
    }),
  ]);

  return {
    data: rows.map((a) => ({
      id: a.id,
      date: dateToIsoDate(a.date),
      startTime: a.startTime,
      endTime: a.endTime,
      mode: a.mode,
      status: a.status,
      reason: a.reason,
      doctorNotes: a.doctorNotes,
      meetingRoom: a.meetingRoom,
      createdAt: a.createdAt,
      rescheduleRequestDate: a.rescheduleRequestDate
        ? dateToIsoDate(a.rescheduleRequestDate)
        : null,
      rescheduleRequestTime: a.rescheduleRequestTime,
      originalDate: a.originalDate ? dateToIsoDate(a.originalDate) : null,
      originalStartTime: a.originalStartTime,
      doctor: {
        id: a.doctor.id,
        fullName: a.doctor.user.fullName,
        specialization: a.doctor.specialization.name,
        avatarUrl: a.doctor.user.avatarUrl,
        consultationFee: a.doctor.consultationFee,
      },
      patient: {
        id: a.patient.id,
        fullName: a.patient.user.fullName,
        email: a.patient.user.email,
        phone: a.patient.user.phone,
        gender: a.patient.gender,
        age: a.patient.dateOfBirth ? ageFrom(a.patient.dateOfBirth) : null,
      },
      clinic: a.clinic,
      payment: a.payment,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

function ageFrom(dob: Date): number {
  const diff = Date.now() - dob.getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

export async function getAppointmentForViewer(
  appointmentId: string,
  viewer: { id: string; role: "PATIENT" | "DOCTOR" | "ADMIN" }
) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      doctor: { include: { user: { select: { fullName: true, avatarUrl: true } }, specialization: true } },
      patient: { include: { user: { select: { fullName: true, email: true, phone: true } } } },
      clinic: true,
      payment: true,
      prescription: { include: { medicines: true } },
      statusHistory: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!appointment) throw AppError.notFound("Appointment not found");

  const isPatient = appointment.patient.userId === viewer.id;
  const isDoctor = appointment.doctor.userId === viewer.id;
  if (viewer.role === "PATIENT" && !isPatient) throw AppError.forbidden();
  if (viewer.role === "DOCTOR" && !isDoctor) throw AppError.forbidden();

  return appointment;
}

export async function doctorTodayStats(doctorUserId: string) {
  const doctor = await prisma.doctor.findUnique({ where: { userId: doctorUserId } });
  if (!doctor) throw AppError.notFound("Doctor profile not found");

  const today = isoDateToDate(todayIst());
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));

  const [todayCount, pending, totalPatients, completedTodayRows, monthlyEarnings] = await Promise.all([
    prisma.appointment.count({ where: { doctorId: doctor.id, date: today, status: { in: ["CONFIRMED", "COMPLETED"] } } }),
    prisma.appointment.count({ where: { doctorId: doctor.id, status: "PENDING" } }),
    prisma.appointment.findMany({
      where: { doctorId: doctor.id },
      distinct: ["patientId"],
      select: { patientId: true },
    }),
    prisma.appointment.findMany({
      where: { doctorId: doctor.id, date: today, status: "COMPLETED" },
      select: { mode: true },
    }),
    prisma.payment.aggregate({
      where: { appointment: { doctorId: doctor.id }, status: "PAID", createdAt: { gte: monthStart } },
      _sum: { amount: true },
    }),
  ]);

  const todayEarnings = completedTodayRows.reduce(
    (sum, a) => sum + (a.mode === "IN_PERSON" ? doctor.consultationFee : doctor.onlineFee),
    0
  );

  return {
    todayAppointments: todayCount,
    pendingRequests: pending,
    totalPatients: totalPatients.length,
    todayEarnings,
    monthlyEarnings: monthlyEarnings._sum.amount ?? 0,
  };
}
