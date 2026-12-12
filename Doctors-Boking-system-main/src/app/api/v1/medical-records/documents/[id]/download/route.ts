import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { api } from "@/server/middleware/handler";
import { AppError } from "@/server/lib/errors";
import { requireAuth } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { env } from "@/server/config/env";
import { audit } from "@/server/services/audit.service";
import { assertRecordAccess } from "@/server/services/record-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/medical-records/documents/:id/download — private, authorized. */
export const GET = api(async (req, ctx) => {
  const user = await requireAuth(req);
  const id = await param(ctx, "id");

  const doc = await prisma.medicalDocument.findUnique({ where: { id } });
  if (!doc || doc.deletedAt) throw AppError.notFound("Document not found");
  if (!(await assertRecordAccess(doc.patientId, user))) throw AppError.forbidden();

  const filePath = path.join(env.storage.dir, doc.storedName);
  if (!fs.existsSync(filePath)) throw AppError.notFound("File missing from storage");

  await audit({
    actorId: user.id,
    action: "MEDICAL_DOCUMENT_ACCESSED",
    resource: "medical_document",
    resourceId: doc.id,
    req,
  });

  const bytes = await fs.promises.readFile(filePath);
  const res = new NextResponse(new Uint8Array(bytes), { status: 200 });
  res.headers.set("content-type", doc.mimeType);
  res.headers.set("content-length", String(bytes.byteLength));
  res.headers.set(
    "content-disposition",
    `attachment; filename="${encodeURIComponent(doc.originalName)}"`
  );
  res.headers.set("cache-control", "private, no-store");
  return res;
});
