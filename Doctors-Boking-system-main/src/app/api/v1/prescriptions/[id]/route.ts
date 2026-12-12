import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";
import { dateToIsoDate, formatIst } from "@/server/lib/time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/prescriptions/:id — printable detail. */
export const GET = api(async (req, ctx) => {
  const user = await requireAuth(req);
  const id = await param(ctx, "id");

  const prescription = await prisma.prescription.findUnique({
    where: { id },
    include: {
      medicines: true,
      doctor: {
        include: {
          user: { select: { fullName: true } },
          specialization: true,
          clinicAssignments: { include: { clinic: true } },
        },
      },
      patient: { include: { user: { select: { fullName: true } } } },
      appointment: { select: { id: true, date: true, startTime: true, reason: true } },
    },
  });
  if (!prescription) throw AppError.notFound("Prescription not found");

  const isOwner =
    prescription.patient.userId === user.id ||
    prescription.doctor.userId === user.id ||
    user.role === "ADMIN";
  if (!isOwner) throw AppError.forbidden();

  return ok({
    ...prescription,
    appointment: prescription.appointment
      ? {
          ...prescription.appointment,
          date: dateToIsoDate(prescription.appointment.date),
          dateLabel: formatIst(
            dateToIsoDate(prescription.appointment.date),
            prescription.appointment.startTime
          ),
        }
      : null,
  });
});
