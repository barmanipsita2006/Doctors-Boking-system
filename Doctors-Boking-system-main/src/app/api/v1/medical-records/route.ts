import { z } from "zod";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";
import { assertRecordAccess } from "@/server/services/record-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const recordSchema = z.object({
  patientId: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(200),
  category: z.enum(["HISTORY", "LAB_REPORT", "DOCTOR_NOTE", "SUMMARY"]),
  content: z.string().trim().max(5000).optional(),
});

/** Resolves the patient whose records this request targets (patients: their own). */
async function resolvePatientId(
  user: { id: string; role: string },
  requested: string | null
): Promise<string> {
  let patientId = requested;
  if (user.role === "PATIENT") {
    const patient = await prisma.patient.findUnique({ where: { userId: user.id } });
    patientId = patient?.id ?? null;
  }
  if (!patientId) throw AppError.validation("patientId is required");
  if (!(await assertRecordAccess(patientId, user))) throw AppError.forbidden();
  return patientId;
}

/** GET /api/v1/medical-records?patientId= — structured records (§29). */
export const GET = api(async (req) => {
  const user = await requireAuth(req);
  const patientId = await resolvePatientId(user, req.nextUrl.searchParams.get("patientId"));

  const rows = await prisma.medicalRecord.findMany({
    where: { patientId },
    orderBy: { recordedAt: "desc" },
    take: 100,
  });
  return ok(rows);
});

/** POST /api/v1/medical-records — add a structured record. */
export const POST = api(async (req) => {
  const user = await requireAuth(req);
  const body = validate(recordSchema, await readJson(req));

  const patientId = await resolvePatientId(user, body.patientId ?? null);
  const record = await prisma.medicalRecord.create({
    data: {
      patientId,
      title: body.title,
      category: body.category,
      content: body.content,
    },
  });
  return ok(record, "Record added", 201);
});
