import { api } from "@/server/middleware/handler";
import { ok, pagination } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/notifications?unread=true&page=1 */
export const GET = api(async (req) => {
  const user = await requireAuth(req);
  const sp = req.nextUrl.searchParams;
  const page = Number(sp.get("page") ?? 1);
  const limit = Math.min(Number(sp.get("limit") ?? 20), 50);
  const where = {
    userId: user.id,
    ...(sp.get("unread") === "true" ? { readAt: null } : {}),
    ...(sp.get("type") ? { type: sp.get("type") as never } : {}),
  };

  const [total, unread, rows] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return ok({ data: rows, unreadCount: unread, pagination: pagination(page, limit, total) });
});
