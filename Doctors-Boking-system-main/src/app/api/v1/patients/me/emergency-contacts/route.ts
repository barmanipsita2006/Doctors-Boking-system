import { z } from "zod";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/patients/me/emergency-contacts (§10) */
export const GET = api(async (req) => {
  const user = requireRole("PATIENT")(await authenticate(req));
  const patient = await prisma.patient.findUnique({ where: { userId: user.id } });
  if (!patient) throw AppError.notFound("Patient profile not found");
  return ok(await prisma.emergencyContact.findMany({ where: { patientId: patient.id } }));
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^(\+91[- ]?)?[6-9]\d{9}$/, "Enter a valid Indian mobile number"),
  relation: z.string().trim().max(50).optional(),
});

/** POST /api/v1/patients/me/emergency-contacts */
export const POST = api(async (req) => {
  const user = requireRole("PATIENT")(await authenticate(req));
  const input = validate(contactSchema, await readJson(req));
  const patient = await prisma.patient.findUnique({ where: { userId: user.id } });
  if (!patient) throw AppError.notFound("Patient profile not found");
  const count = await prisma.emergencyContact.count({ where: { patientId: patient.id } });
  if (count >= 5) throw AppError.conflict("You can save up to 5 emergency contacts");

  const contact = await prisma.emergencyContact.create({
    data: { patientId: patient.id, ...input },
  });
  return ok(contact, "Contact added", 201);
});
