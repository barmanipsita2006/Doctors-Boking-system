import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import { searchDoctors } from "../doctor.service";
import { getSlotsForDate } from "../availability.service";
import { dateToIsoDate, todayIst } from "../../lib/time";

/**
 * Controlled AI tools (§50).
 * The model never touches the database directly — every capability is an
 * explicit, audited function. Tools flagged `requiresConfirmation` only run
 * after the user explicitly approves the proposed action.
 */

export interface ToolDefinition {
  name: string;
  description: string;
  requiresConfirmation: boolean;
  execute(args: Record<string, unknown>, ctx: { userId: string; role: string }): Promise<unknown>;
}

export const tools: Record<string, ToolDefinition> = {
  searchDoctors: {
    name: "searchDoctors",
    description: "Search verified doctors by specialty, location, fee, rating and mode.",
    requiresConfirmation: false,
    async execute(args) {
      const result = await searchDoctors({
        specialization: args.specialty ? String(args.specialty) : undefined,
        location: args.location ? String(args.location) : undefined,
        maxFee: args.maxFee != null ? Number(args.maxFee) : undefined,
        minRating: args.minRating != null ? Number(args.minRating) : undefined,
        consultationType: args.mode && args.mode !== "any" ? (args.mode as never) : undefined,
        sort: "relevance",
        page: 1,
        limit: args.limit != null ? Number(args.limit) : 5,
      });
      return result.data;
    },
  },

  getDoctorAvailability: {
    name: "getDoctorAvailability",
    description: "Real free slots for a doctor on a date, from the database.",
    requiresConfirmation: false,
    async execute(args) {
      const doctorId = String(args.doctorId);
      const date = args.date ? String(args.date) : todayIst();
      const slots = await getSlotsForDate(doctorId, date, { onlyAvailable: true });
      return { date, slots: slots.slice(0, 20) };
    },
  },

  createAppointmentDraft: {
    name: "createAppointmentDraft",
    description:
      "Prepare an appointment draft. Nothing is written until the patient confirms and the booking API is called.",
    requiresConfirmation: true,
    async execute(args) {
      return {
        draft: true,
        doctorId: String(args.doctorId),
        date: String(args.date),
        startTime: String(args.startTime),
        mode: String(args.mode ?? "IN_PERSON"),
        note: "Draft only — confirm to book via POST /api/v1/appointments.",
      };
    },
  },

  getPatientAppointments: {
    name: "getPatientAppointments",
    description: "List the signed-in patient's appointments.",
    requiresConfirmation: false,
    async execute(args, ctx) {
      if (ctx.role !== "PATIENT") throw AppError.forbidden("Patients only");
      const patient = await prisma.patient.findUnique({ where: { userId: ctx.userId } });
      if (!patient) return [];
      const rows = await prisma.appointment.findMany({
        where: { patientId: patient.id },
        orderBy: [{ date: "desc" }, { startTime: "desc" }],
        take: 10,
        include: { doctor: { include: { user: { select: { fullName: true } }, specialization: true } } },
      });
      return rows.map((a) => ({
        id: a.id,
        date: dateToIsoDate(a.date),
        startTime: a.startTime,
        status: a.status,
        mode: a.mode,
        doctor: a.doctor.user.fullName,
        specialization: a.doctor.specialization.name,
      }));
    },
  },

  getMedicalDocuments: {
    name: "getMedicalDocuments",
    description: "List the signed-in patient's uploaded medical documents (metadata only).",
    requiresConfirmation: false,
    async execute(_args, ctx) {
      if (ctx.role !== "PATIENT") throw AppError.forbidden("Patients only");
      const patient = await prisma.patient.findUnique({ where: { userId: ctx.userId } });
      if (!patient) return [];
      return prisma.medicalDocument.findMany({
        where: { patientId: patient.id, deletedAt: null },
        select: { id: true, originalName: true, category: true, createdAt: true, aiSummary: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      });
    },
  },

  getAppointmentDetails: {
    name: "getAppointmentDetails",
    description: "Fetch one appointment the user is a participant of.",
    requiresConfirmation: false,
    async execute(args, ctx) {
      const appointment = await prisma.appointment.findUnique({
        where: { id: String(args.appointmentId) },
        include: {
          doctor: { include: { user: { select: { fullName: true } } } },
          patient: { include: { user: { select: { fullName: true } } } },
          prescription: { include: { medicines: true } },
        },
      });
      if (!appointment) throw AppError.notFound("Appointment not found");
      const isParticipant =
        appointment.patient.userId === ctx.userId ||
        appointment.doctor.userId === ctx.userId ||
        ctx.role === "ADMIN";
      if (!isParticipant) throw AppError.forbidden();
      return {
        id: appointment.id,
        date: dateToIsoDate(appointment.date),
        startTime: appointment.startTime,
        status: appointment.status,
        mode: appointment.mode,
        reason: appointment.reason,
        doctorNotes: appointment.doctorNotes,
        prescription: appointment.prescription,
      };
    },
  },
};
