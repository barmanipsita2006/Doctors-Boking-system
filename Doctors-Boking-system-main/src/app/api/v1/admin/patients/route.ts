import { api } from "@/server/middleware/handler";
import { ok, pagination } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/admin/patients?q=&page=&limit= */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));

  const sp = req.nextUrl.searchParams;
  const page = Number(sp.get("page") ?? 1);
  const limit = Math.min(Number(sp.get("limit") ?? 20), 50);
  const q = sp.get("q");

  const where = q
    ? { user: { fullName: { contains: q, mode: "insensitive" as const } } }
    : {};

  const [total, rows] = await Promise.all([
    prisma.patient.count({ where }),
    prisma.patient.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        user: { select: { fullName: true, email: true, phone: true, status: true, createdAt: true } },
      },
    }),
  ]);

  return ok({ data: rows, pagination: pagination(page, limit, total) });
});
