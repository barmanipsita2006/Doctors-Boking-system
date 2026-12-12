import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { readJson } from "@/server/lib/http";
import { AppError } from "@/server/lib/errors";
import * as aiService from "@/server/services/ai/ai.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/ai/appointment-search — free text → real search (§7). */
export const POST = api(
  async (req) => {
    await requireAuth(req);
    const body = await readJson<{ message?: unknown; text?: unknown }>(req);
    const text = String(body.message ?? body.text ?? "").trim();
    if (!text) throw AppError.validation("message is required");
    return ok(await aiService.appointmentSearch(text));
  },
  { rateLimit: "ai" }
);
