import { resetPasswordSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import * as authService from "@/server/services/auth.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = api(
  async (req) => {
    const { email, code, password } = validate(resetPasswordSchema, await readJson(req));
    await authService.resetPassword(email, code, password);
    return ok(null, "Password updated, please sign in again");
  },
  { rateLimit: "passwordReset" }
);
