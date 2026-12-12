import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";
import { dateToIsoDate } from "@/server/lib/time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/patients/dashboard — upcoming, recent, counts, reviewable (§14). */
export const GET = api(async (req) => {
  const user = requireRole("PATIENT")(await authenticate(req));
  const patient = await prisma.patient.findUnique({ where: { userId: user.id } });
  if (!patient) throw AppError.notFound("Patient profile not found");

  const [upcoming, recent, records, prescriptions, reviewable] = await Promise.all([
    prisma.appointment.findFirst({
      where: {
        patientId: patient.id,
        status: { in: ["CONFIRMED", "PENDING", "RESCHEDULED"] },
        date: { gte: new Date(new Date().toDateString()) },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      include: {
        doctor: {
          include: {
            user: { select: { fullName: true, avatarUrl: true } },
            specialization: true,
          },
        },
        clinic: { select: { name: true, address: true } },
      },
    }),
    prisma.appointment.findMany({
      where: { patientId: patient.id, status: { in: ["COMPLETED", "CANCELLED", "NO_SHOW"] } },
      orderBy: { date: "desc" },
      take: 5,
      include: {
        doctor: {
          include: {
            user: { select: { fullName: true, avatarUrl: true } },
            specialization: true,
          },
        },
      },
    }),
    prisma.medicalDocument.count({ where: { patientId: patient.id, deletedAt: null } }),
    prisma.prescription.count({ where: { patientId: patient.id } }),
    prisma.appointment.findMany({
      where: { patientId: patient.id, status: "COMPLETED", review: null },
      select: { id: true },
      take: 3,
    }),
  ]);

  return ok({
    upcoming: upcoming
      ? {
          ...upcoming,
          date: dateToIsoDate(upcoming.date),
          doctor: {
            id: upcoming.doctor.id,
            fullName: upcoming.doctor.user.fullName,
            avatarUrl: upcoming.doctor.user.avatarUrl,
            specialization: upcoming.doctor.specialization.name,
            consultationFee: upcoming.doctor.consultationFee,
            onlineFee: upcoming.doctor.onlineFee,
          },
        }
      : null,
    recent: recent.map((a) => ({
      id: a.id,
      date: dateToIsoDate(a.date),
      startTime: a.startTime,
      status: a.status,
      mode: a.mode,
      doctor: {
        fullName: a.doctor.user.fullName,
        avatarUrl: a.doctor.user.avatarUrl,
        specialization: a.doctor.specialization.name,
      },
    })),
    counts: { records, prescriptions, pendingReview: reviewable.length },
    reviewable,
  });
});
