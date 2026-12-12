import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** PATCH /api/v1/notifications/:id/read */
export const PATCH = api(async (req, ctx) => {
  const user = await requireAuth(req);
  const result = await prisma.notification.updateMany({
    where: { id: await param(ctx, "id"), userId: user.id },
    data: { readAt: new Date() },
  });
  if (result.count === 0) throw AppError.notFound("Notification not found");
  return ok(null, "Marked as read");
});
