import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { aiUsageStats } from "@/server/services/ai/ai.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/admin/ai/usage — AI observability (§53). */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));
  return ok(await aiUsageStats());
});
