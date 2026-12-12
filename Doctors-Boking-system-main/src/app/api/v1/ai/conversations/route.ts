import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import * as aiService from "@/server/services/ai/ai.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/ai/conversations */
export const GET = api(async (req) => {
  const user = await requireAuth(req);
  return ok(await aiService.listAiConversations(user.id));
});
