import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { AppError } from "@/server/lib/errors";
import { requireAuth } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { summarizeDocument } from "@/server/services/ai/ai.service";
import { assertRecordAccess } from "@/server/services/record-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/medical-records/documents/:id/summarize — AI summary (§9). */
export const POST = api(
  async (req, ctx) => {
    const user = await requireAuth(req);
    const id = await param(ctx, "id");

    const doc = await prisma.medicalDocument.findUnique({ where: { id } });
    if (!doc || doc.deletedAt) throw AppError.notFound("Document not found");
    if (!(await assertRecordAccess(doc.patientId, user))) throw AppError.forbidden();

    if (doc.aiSummary) {
      return ok({ summary: doc.aiSummary, cached: true });
    }

    const summary = await summarizeDocument({
      documentId: doc.id,
      userId: user.id,
      fileName: doc.originalName,
      mimeType: doc.mimeType,
      // Text extraction for real PDFs/OCR is provider-specific; the adapter
      // returns the stored text content when present, otherwise explains what
      // it cannot read instead of inventing values.
      extractedText: null,
    });

    await prisma.medicalDocument.update({
      where: { id: doc.id },
      data: { aiSummary: summary },
    });

    return ok({ summary, cached: false });
  },
  { rateLimit: "ai" }
);
