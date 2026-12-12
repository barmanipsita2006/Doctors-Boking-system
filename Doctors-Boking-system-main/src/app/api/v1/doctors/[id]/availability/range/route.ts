import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { param } from "@/server/lib/http";
import { getAvailabilityRange } from "@/server/services/availability.service";
import { todayIst } from "@/server/lib/time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/doctors/:id/availability/range?days=14 — calendar view. */
export const GET = api(async (req, ctx) => {
  const id = await param(ctx, "id");
  const from = req.nextUrl.searchParams.get("from") ?? todayIst();
  const days = Math.min(Number(req.nextUrl.searchParams.get("days") ?? 14), 31);
  return ok(await getAvailabilityRange(id, from, days));
});
