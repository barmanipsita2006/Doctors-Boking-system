import { z } from "zod";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { param, readJson } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { audit } from "@/server/services/audit.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const statusSchema = z.object({ status: z.enum(["APPROVED", "REJECTED", "PENDING"]) });

/** PATCH /api/v1/admin/reviews/:id/status — moderate a review. */
export const PATCH = api(async (req, ctx) => {
  const user = requireRole("ADMIN")(await authenticate(req));
  const { status } = validate(statusSchema, await readJson(req));

  const review = await prisma.review.update({
    where: { id: await param(ctx, "id") },
    data: { status },
  });

  await audit({
    actorId: user.id,
    action: "REVIEW_MODERATED",
    resource: "review",
    resourceId: review.id,
    req,
    metadata: { status },
  });
  return ok(review, "Review updated");
});
