import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { param } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/reviews/doctor/:doctorId — public. */
export const GET = api(async (_req, ctx) => {
  const doctorId = await param(ctx, "doctorId");
  const rows = await prisma.review.findMany({
    where: { doctorId, status: "APPROVED" },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { patient: { include: { user: { select: { fullName: true } } } } },
  });
  return ok(
    rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      patientName: r.patient.user.fullName.split(" ")[0] + " •",
    }))
  );
});
