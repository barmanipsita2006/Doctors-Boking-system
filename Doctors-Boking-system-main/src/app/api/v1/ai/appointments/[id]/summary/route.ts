import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import * as aiService from "@/server/services/ai/ai.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/ai/appointments/:id/summary — visit summary (§8). */
export const GET = api(
  async (req, ctx) => {
    const user = await requireAuth(req);
    return ok(
      await aiService.summarizeAppointment(await param(ctx, "id"), user.id, user.role)
    );
  },
  { rateLimit: "ai" }
);
