import { createPrescriptionSchema, uuidSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireAuth, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";
import { notify } from "@/server/services/notification.service";
import { audit } from "@/server/services/audit.service";
import { dateToIsoDate } from "@/server/lib/time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * The shared schema validates the medicine payload; `appointmentId` is part of
 * the request contract (docs/API.md §Records) but is not in the shared schema,
 * so it is added here rather than read from unvalidated input.
 */
const createPrescriptionInput = createPrescriptionSchema.extend({
  appointmentId: uuidSchema,
});

/** POST /api/v1/prescriptions — doctor writes a prescription (§30). */
export const POST = api(async (req) => {
  const user = requireRole("DOCTOR")(await authenticate(req));
  const { appointmentId, ...data } = validate(createPrescriptionInput, await readJson(req));

  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      doctor: true,
      patient: { include: { user: { select: { fullName: true } } } },
    },
  });
  if (!appointment) throw AppError.notFound("Appointment not found");
  if (appointment.doctor.userId !== user.id) throw AppError.forbidden();
  if (!["CONFIRMED", "COMPLETED"].includes(appointment.status)) {
    throw AppError.conflict(
      "Prescriptions can only be written for confirmed or completed visits"
    );
  }

  const existing = await prisma.prescription.findUnique({ where: { appointmentId } });
  if (existing) throw AppError.conflict("A prescription already exists for this appointment");

  const prescription = await prisma.prescription.create({
    data: {
      appointmentId,
      doctorId: appointment.doctorId,
      patientId: appointment.patientId,
      diagnosis: data.diagnosis as string | undefined,
      notes: data.notes as string | undefined,
      followUp: data.followUp as string | undefined,
      followUpDate: data.followUpDate ? new Date(String(data.followUpDate)) : undefined,
      medicines: {
        create: data.medicines as never[],
      },
    },
    include: { medicines: true },
  });

  await prisma.appointment.update({
    where: { id: appointmentId },
    data: { status: "COMPLETED" },
  });

  await notify({
    userId: appointment.patient.userId,
    type: "PRESCRIPTION_UPLOADED",
    title: "Prescription available",
    body: `Dr. uploaded a prescription for your appointment on ${dateToIsoDate(appointment.date)}.`,
    data: { prescriptionId: prescription.id, appointmentId },
    email: {
      template: "prescription_available",
      data: {
        doctor: "Your doctor",
        date: dateToIsoDate(appointment.date),
        link: `${process.env.CLIENT_URL ?? ""}/prescriptions/${prescription.id}`,
      },
    },
  });

  await audit({
    actorId: user.id,
    action: "PRESCRIPTION_CREATED",
    resource: "prescription",
    resourceId: prescription.id,
    req,
    metadata: { appointmentId },
  });

  return ok(prescription, "Prescription created", 201);
});

/** GET /api/v1/prescriptions — role-scoped list. */
export const GET = api(async (req) => {
  const user = await requireAuth(req);

  const rows = await prisma.prescription.findMany({
    where:
      user.role === "DOCTOR"
        ? { doctor: { userId: user.id } }
        : user.role === "PATIENT"
          ? { patient: { userId: user.id } }
          : {},
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      medicines: true,
      doctor: { include: { user: { select: { fullName: true } }, specialization: true } },
      appointment: { select: { id: true, date: true, startTime: true, status: true } },
    },
  });

  return ok(
    rows.map((p) => ({
      ...p,
      appointment: p.appointment
        ? { ...p.appointment, date: dateToIsoDate(p.appointment.date) }
        : null,
    }))
  );
});
