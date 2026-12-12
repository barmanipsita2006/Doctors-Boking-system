import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { AppError } from "@/server/lib/errors";
import { requireAuth } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** DELETE /api/v1/medical-records/documents/:id — soft delete. */
export const DELETE = api(async (req, ctx) => {
  const user = await requireAuth(req);
  const id = await param(ctx, "id");

  const doc = await prisma.medicalDocument.findUnique({ where: { id } });
  if (!doc) throw AppError.notFound("Document not found");

  const patient = await prisma.patient.findUnique({
    where: { id: doc.patientId },
    select: { userId: true },
  });
  const isOwner = patient?.userId === user.id;
  const isUploader = doc.uploadedById === user.id;
  if (!isOwner && !isUploader && user.role !== "ADMIN") throw AppError.forbidden();

  await prisma.medicalDocument.update({
    where: { id: doc.id },
    data: { deletedAt: new Date() },
  });
  return ok(null, "Document deleted");
});
