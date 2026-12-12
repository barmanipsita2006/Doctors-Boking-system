import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";
import { audit } from "@/server/services/audit.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** DELETE /api/v1/admin/specializations/:id — only when no doctor uses it. */
export const DELETE = api(async (req, ctx) => {
  const user = requireRole("ADMIN")(await authenticate(req));
  const id = await param(ctx, "id");

  const doctors = await prisma.doctor.count({ where: { specializationId: id } });
  if (doctors > 0) throw AppError.conflict("Cannot delete a specialization that doctors use");

  await prisma.specialization.delete({ where: { id } }).catch(() => {
    throw AppError.notFound("Specialization not found");
  });

  await audit({
    actorId: user.id,
    action: "SPECIALIZATION_DELETED",
    resource: "specialization",
    resourceId: id,
    req,
  });
  return ok(null, "Specialization deleted");
});
