import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/admin/reviews — moderation queue. */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));

  const rows = await prisma.review.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      doctor: { include: { user: { select: { fullName: true } } } },
      patient: { include: { user: { select: { fullName: true } } } },
    },
  });
  return ok(rows);
});
