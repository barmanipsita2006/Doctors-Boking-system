import { aiRecommendSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import * as aiService from "@/server/services/ai/ai.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/ai/recommend — AI-assisted doctor recommendation (§6). */
export const POST = api(
  async (req) => {
    const user = await requireAuth(req);
    const input = validate(aiRecommendSchema, await readJson(req));
    return ok(await aiService.recommendDoctors({ userId: user.id, ...input }));
  },
  { rateLimit: "ai" }
);
