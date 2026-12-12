import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** DELETE /api/v1/patients/me/emergency-contacts/:id */
export const DELETE = api(async (req, ctx) => {
  const user = requireRole("PATIENT")(await authenticate(req));
  const patient = await prisma.patient.findUnique({ where: { userId: user.id } });
  if (!patient) throw AppError.notFound("Patient profile not found");
  const result = await prisma.emergencyContact.deleteMany({
    where: { id: await param(ctx, "id"), patientId: patient.id },
  });
  if (result.count === 0) throw AppError.notFound("Contact not found");
  return ok(null, "Contact removed");
});
