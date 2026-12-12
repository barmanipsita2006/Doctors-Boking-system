import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/admin/refunds */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));

  const rows = await prisma.refund.findMany({
    orderBy: { requestedAt: "desc" },
    take: 50,
    include: { payment: { include: { appointment: { select: { id: true } } } } },
  });
  return ok(rows);
});
