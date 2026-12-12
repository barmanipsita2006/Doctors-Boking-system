import { z } from "zod";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { audit } from "@/server/services/audit.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const createSchema = z.object({
  name: z.string().trim().min(2).max(160),
  address: z.string().trim().min(3).max(300),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(20).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

/** GET /api/v1/admin/clinics */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));
  return ok(await prisma.clinic.findMany({ orderBy: { createdAt: "desc" }, take: 100 }));
});

/** POST /api/v1/admin/clinics */
export const POST = api(async (req) => {
  const user = requireRole("ADMIN")(await authenticate(req));
  const input = validate(createSchema, await readJson(req));

  const created = await prisma.clinic.create({ data: input });
  await audit({
    actorId: user.id,
    action: "CLINIC_CREATED",
    resource: "clinic",
    resourceId: created.id,
    req,
  });
  return ok(created, "Clinic created", 201);
});
