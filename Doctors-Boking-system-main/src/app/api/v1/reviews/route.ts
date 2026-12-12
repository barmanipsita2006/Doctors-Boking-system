import { createReviewSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/reviews — one review per completed appointment (§31). */
export const POST = api(async (req) => {
  const user = await requireAuth(req);
  const { appointmentId, rating, comment } = validate(
    createReviewSchema,
    await readJson(req)
  );

  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { patient: true, review: true },
  });
  if (!appointment) throw AppError.notFound("Appointment not found");
  if (appointment.patient.userId !== user.id) throw AppError.forbidden();
  if (appointment.status !== "COMPLETED") {
    throw AppError.conflict("You can review an appointment after it is completed");
  }
  if (appointment.review) throw AppError.conflict("You already reviewed this appointment");

  const review = await prisma.$transaction(async (tx) => {
    const row = await tx.review.create({
      data: {
        appointmentId,
        doctorId: appointment.doctorId,
        patientId: appointment.patientId,
        rating,
        comment,
      },
    });

    // Recompute the doctor's aggregate rating inside the same transaction.
    const agg = await tx.review.aggregate({
      where: { doctorId: appointment.doctorId, status: "APPROVED" },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await tx.doctor.update({
      where: { id: appointment.doctorId },
      data: {
        rating: Number((agg._avg.rating ?? 0).toFixed(2)),
        reviewCount: agg._count._all,
      },
    });
    return row;
  });

  return ok(review, "Review submitted", 201);
});
