import { aiChatSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import * as aiService from "@/server/services/ai/ai.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/ai/chat — MediAI Assistant (§5.1), rate-limited 20/15 min. */
export const POST = api(
  async (req) => {
    const user = await requireAuth(req);
    const input = validate(aiChatSchema, await readJson(req));
    const result = await aiService.assistantChat({
      userId: user.id,
      role: user.role,
      conversationId: input.conversationId,
      message: input.message,
    });
    return ok(result);
  },
  { rateLimit: "ai" }
);
