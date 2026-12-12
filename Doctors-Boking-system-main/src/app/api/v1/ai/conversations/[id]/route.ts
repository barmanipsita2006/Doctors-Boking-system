import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import * as aiService from "@/server/services/ai/ai.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/ai/conversations/:id */
export const GET = api(async (req, ctx) => {
  const user = await requireAuth(req);
  return ok(await aiService.getAiConversation(user.id, await param(ctx, "id")));
});

/** DELETE /api/v1/ai/conversations/:id */
export const DELETE = api(async (req, ctx) => {
  const user = await requireAuth(req);
  await aiService.deleteAiConversation(user.id, await param(ctx, "id"));
  return ok(null, "Conversation cleared");
});
