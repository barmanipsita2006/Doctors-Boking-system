import { aiToolExecuteSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import { AppError } from "@/server/lib/errors";
import { tools } from "@/server/services/ai/tools";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Execute a registered assistant tool; confirmation-gated tools never run implicitly. */
export const POST = api(
  async (req) => {
    const user = await requireAuth(req);
    const input = validate(aiToolExecuteSchema, await readJson(req));
    const args = input.args ?? {};
    const tool = tools[input.name];
    if (!tool) throw AppError.notFound("Assistant tool not found");

    if (tool.requiresConfirmation && input.confirmed !== true) {
      return ok({
        requiresConfirmation: true,
        tool: tool.name,
        args,
        message: "This action needs your explicit confirmation before it can run.",
      });
    }

    const result = await tool.execute(args, { userId: user.id, role: user.role });
    return ok({ requiresConfirmation: false, tool: tool.name, result });
  },
  { rateLimit: "ai" }
);
