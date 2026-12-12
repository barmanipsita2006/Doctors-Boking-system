import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { tools } from "@/server/services/ai/tools";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/ai/tools — machine-readable capability list (§50). */
export const GET = api(async (req) => {
  await requireAuth(req);
  return ok(
    Object.values(tools).map((t) => ({
      name: t.name,
      description: t.description,
      requiresConfirmation: t.requiresConfirmation,
    }))
  );
});
