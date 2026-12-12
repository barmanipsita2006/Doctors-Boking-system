import { z } from "zod";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";
import { dateToIsoDate } from "@/server/lib/time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/patients/me — profile + emergency contacts (PATIENT only). */
export const GET = api(async (req) => {
  const user = requireRole("PATIENT")(await authenticate(req));
  const patient = await prisma.patient.findUnique({
    where: { userId: user.id },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          avatarUrl: true,
          emailVerified: true,
          createdAt: true,
        },
      },
      emergencyContacts: true,
    },
  });
  if (!patient) throw AppError.notFound("Patient profile not found");
  return ok({
    ...patient,
    dateOfBirth: patient.dateOfBirth ? dateToIsoDate(patient.dateOfBirth) : null,
  });
});

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  gender: z.enum(["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"]).optional(),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  postalCode: z.string().trim().max(12).optional(),
  bloodGroup: z.string().trim().max(8).optional(),
  allergies: z.string().trim().max(1000).optional(),
});

/** PATCH /api/v1/patients/me */
export const PATCH = api(async (req) => {
  const user = requireRole("PATIENT")(await authenticate(req));
  const input = validate(profileSchema, await readJson(req));
  const { fullName, phone, ...patientFields } = input;
  const patient = await prisma.patient.findUnique({ where: { userId: user.id } });
  if (!patient) throw AppError.notFound("Patient profile not found");

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        ...(fullName ? { fullName } : {}),
        ...(phone ? { phone } : {}),
      },
    }),
    prisma.patient.update({
      where: { id: patient.id },
      data: {
        ...patientFields,
        ...(patientFields.dateOfBirth
          ? { dateOfBirth: new Date(patientFields.dateOfBirth) }
          : {}),
      },
    }),
  ]);

  return ok(null, "Profile updated");
});
