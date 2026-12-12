import { z } from "zod";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { param, readJson } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";
import { audit } from "@/server/services/audit.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const verifySchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED", "SUSPENDED", "PENDING_VERIFICATION"]),
  note: z.string().trim().max(500).optional(),
});

/** PATCH /api/v1/admin/doctors/:id/status — verify / reject / suspend (§79). */
export const PATCH = api(async (req, ctx) => {
  const user = requireRole("ADMIN")(await authenticate(req));
  const { status, note } = validate(verifySchema, await readJson(req));
  const id = await param(ctx, "id");

  const doctor = await prisma.doctor.findUnique({ where: { id } });
  if (!doctor) throw AppError.notFound("Doctor not found");

  const updated = await prisma.doctor.update({
    where: { id: doctor.id },
    data: {
      status,
      ...(status === "VERIFIED" ? { verifiedAt: new Date() } : {}),
    },
  });

  await audit({
    actorId: user.id,
    action: `DOCTOR_${status}`,
    resource: "doctor",
    resourceId: doctor.id,
    req,
    metadata: { note, medicalRegNo: doctor.medicalRegNo },
  });

  return ok(updated, `Doctor marked as ${status}`);
});
