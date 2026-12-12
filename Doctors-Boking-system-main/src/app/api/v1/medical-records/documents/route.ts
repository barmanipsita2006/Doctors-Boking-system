import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";
import { readMultipart, storeUpload, removeStored } from "@/server/lib/upload";
import { assertRecordAccess } from "@/server/services/record-access";
import { audit } from "@/server/services/audit.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/v1/medical-records/documents — private multipart upload (§39).
 * `file` plus `patientId?` (doctors/admin) and `category?`.
 */
export const POST = api(
  async (req) => {
    const user = await requireAuth(req);
    const { file, fields } = await readMultipart(req);

    let patientId = fields.patientId;
    if (user.role === "PATIENT") {
      const patient = await prisma.patient.findUnique({ where: { userId: user.id } });
      if (!patient) throw AppError.forbidden();
      patientId = patient.id;
    }
    if (!patientId) throw AppError.validation("patientId is required");

    // Authorization runs before any bytes are written to disk.
    if (!(await assertRecordAccess(patientId, user))) throw AppError.forbidden();

    const stored = await storeUpload(file);
    try {
      const doc = await prisma.medicalDocument.create({
        data: {
          patientId,
          uploadedById: user.id,
          category: (fields.category as never) ?? "OTHER",
          originalName: stored.originalName,
          storedName: stored.filename,
          mimeType: stored.mimeType,
          size: stored.size,
        },
      });

      await audit({
        actorId: user.id,
        action: "MEDICAL_DOCUMENT_UPLOADED",
        resource: "medical_document",
        resourceId: doc.id,
        req,
      });

      return ok(doc, "Document uploaded", 201);
    } catch (err) {
      removeStored(stored.filename);
      throw err;
    }
  },
  { rateLimit: "default" }
);

/** GET /api/v1/medical-records/documents?patientId= */
export const GET = api(async (req) => {
  const user = await requireAuth(req);
  let patientId = req.nextUrl.searchParams.get("patientId");

  if (user.role === "PATIENT") {
    const patient = await prisma.patient.findUnique({ where: { userId: user.id } });
    patientId = patient?.id ?? null;
  }
  if (!patientId) throw AppError.validation("patientId is required");
  if (!(await assertRecordAccess(patientId, user))) throw AppError.forbidden();

  const rows = await prisma.medicalDocument.findMany({
    where: { patientId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      category: true,
      originalName: true,
      mimeType: true,
      size: true,
      aiSummary: true,
      createdAt: true,
    },
  });
  return ok(rows);
});
