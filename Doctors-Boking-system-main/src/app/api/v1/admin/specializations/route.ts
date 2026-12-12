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
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional(),
  icon: z.string().trim().max(40).optional(),
});

/** GET /api/v1/admin/specializations */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));
  return ok(await prisma.specialization.findMany({ orderBy: { name: "asc" } }));
});

/** POST /api/v1/admin/specializations — catalog management (§80). */
export const POST = api(async (req) => {
  const user = requireRole("ADMIN")(await authenticate(req));
  const input = validate(createSchema, await readJson(req));

  const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const created = await prisma.specialization.create({
    data: { name: input.name, slug, description: input.description, icon: input.icon },
  });

  await audit({
    actorId: user.id,
    action: "SPECIALIZATION_CREATED",
    resource: "specialization",
    resourceId: created.id,
    req,
  });
  return ok(created, "Specialization created", 201);
});
