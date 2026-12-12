import { api } from "@/server/middleware/handler";
import { ok, pagination } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/admin/audit-logs?action=&page=&limit= — immutable trail (§65). */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));

  const sp = req.nextUrl.searchParams;
  const page = Number(sp.get("page") ?? 1);
  const limit = Math.min(Number(sp.get("limit") ?? 50), 100);
  const action = sp.get("action");

  const where = action ? { action } : {};

  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { actor: { select: { fullName: true, email: true } } },
    }),
  ]);

  return ok({ data: rows, pagination: pagination(page, limit, total) });
});
