import { ok } from "@/server/lib/response";
import { api } from "@/server/middleware/handler";
import { prisma } from "@/server/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/specializations — catalog for filters/registration. */
export const GET = api(async () => {
  const items = await prisma.specialization.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { doctors: true } } },
  });
  return ok(
    items.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      description: s.description,
      icon: s.icon,
      doctorCount: s._count.doctors,
    }))
  );
});
