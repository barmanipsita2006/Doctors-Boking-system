import { forgotPasswordSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import * as authService from "@/server/services/auth.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = api(
  async (req) => {
    const { email } = validate(forgotPasswordSchema, await readJson(req));
    await authService.forgotPassword(email);
    return ok(null, "If that account exists, a reset code was sent");
  },
  { rateLimit: "passwordReset" }
);
