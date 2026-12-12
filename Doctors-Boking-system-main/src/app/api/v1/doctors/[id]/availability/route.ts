import type { ConsultationMode } from "@prisma/client";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { param } from "@/server/lib/http";
import { getSlotsForDate } from "@/server/services/availability.service";
import { todayIst } from "@/server/lib/time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/doctors/:id/availability?date=YYYY-MM-DD — real DB slots. */
export const GET = api(async (req, ctx) => {
  const id = await param(ctx, "id");
  const date = req.nextUrl.searchParams.get("date") ?? todayIst();
  const modeParam = req.nextUrl.searchParams.get("mode");
  const mode = modeParam ? (modeParam as ConsultationMode) : undefined;
  const slots = await getSlotsForDate(id, date, { mode, onlyAvailable: true });
  return ok({ date, slots });
});
