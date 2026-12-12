import { loginSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import * as authService from "@/server/services/auth.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = api(
  async (req) => {
    const input = validate(loginSchema, await readJson(req));
    const result = await authService.login(input);
    const res = ok(result, "Signed in successfully");
    authService.setAuthCookies(res, result.accessToken, result.refreshToken);
    return res;
  },
  { rateLimit: "login" }
);
