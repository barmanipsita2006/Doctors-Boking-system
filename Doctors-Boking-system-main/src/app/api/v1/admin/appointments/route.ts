import { api } from "@/server/middleware/handler";
import { ok, pagination } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";
import { dateToIsoDate } from "@/server/lib/time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/admin/appointments?status=&page=&limit= */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));

  const sp = req.nextUrl.searchParams;
  const page = Number(sp.get("page") ?? 1);
  const limit = Math.min(Number(sp.get("limit") ?? 20), 50);
  const status = sp.get("status");

  const where = status ? { status: status as never } : {};

  const [total, rows] = await Promise.all([
    prisma.appointment.count({ where }),
    prisma.appointment.findMany({
      where,
      orderBy: [{ date: "desc" }, { startTime: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        doctor: { include: { user: { select: { fullName: true } } } },
        patient: { include: { user: { select: { fullName: true, email: true } } } },
        payment: { select: { amount: true, status: true, provider: true } },
      },
    }),
  ]);

  return ok({
    data: rows.map((a) => ({
      ...a,
      date: dateToIsoDate(a.date),
      rescheduleRequestDate: a.rescheduleRequestDate
        ? dateToIsoDate(a.rescheduleRequestDate)
        : null,
      originalDate: a.originalDate ? dateToIsoDate(a.originalDate) : null,
    })),
    pagination: pagination(page, limit, total),
  });
});
