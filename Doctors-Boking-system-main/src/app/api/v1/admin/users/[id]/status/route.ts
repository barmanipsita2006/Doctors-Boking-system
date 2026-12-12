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

const statusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
  reason: z.string().max(300).optional(),
});

/** PATCH /api/v1/admin/users/:id/status — suspend / reactivate an account. */
export const PATCH = api(async (req, ctx) => {
  const user = requireRole("ADMIN")(await authenticate(req));
  const { status, reason } = validate(statusSchema, await readJson(req));
  const id = await param(ctx, "id");

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw AppError.notFound("User not found");

  const updated = await prisma.user.update({
    where: { id: target.id },
    data: { status },
    select: { id: true, status: true },
  });

  await audit({
    actorId: user.id,
    action: `USER_${status}`,
    resource: "user",
    resourceId: target.id,
    req,
    metadata: { reason },
  });

  return ok(updated, `User marked as ${status}`);
});
