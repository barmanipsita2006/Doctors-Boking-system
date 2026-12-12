import { api } from "@/server/middleware/handler";
import { ok, pagination } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";
import { dateToIsoDate } from "@/server/lib/time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/admin/payments?status=&page=&limit= */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));

  const sp = req.nextUrl.searchParams;
  const page = Number(sp.get("page") ?? 1);
  const limit = Math.min(Number(sp.get("limit") ?? 20), 50);
  const status = sp.get("status");

  const where = status ? { status: status as never } : {};

  const [total, rows] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        appointment: { select: { id: true, date: true, startTime: true } },
        refund: true,
      },
    }),
  ]);

  return ok({
    data: rows.map((p) => ({
      ...p,
      appointment: p.appointment
        ? { ...p.appointment, date: dateToIsoDate(p.appointment.date) }
        : null,
    })),
    pagination: pagination(page, limit, total),
  });
});
