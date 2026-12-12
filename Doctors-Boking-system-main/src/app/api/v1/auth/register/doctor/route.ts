import { registerDoctorSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import * as authService from "@/server/services/auth.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = api(
  async (req) => {
    const input = validate(registerDoctorSchema, await readJson(req));
    const result = await authService.registerDoctor(input);
    const res = ok(result, "Doctor registration submitted for verification", 201);
    authService.setAuthCookies(res, result.accessToken, result.refreshToken);
    return res;
  },
  { rateLimit: "register" }
);
