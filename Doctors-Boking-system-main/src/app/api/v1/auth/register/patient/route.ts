import { registerPatientSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import * as authService from "@/server/services/auth.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = api(
  async (req) => {
    const input = validate(registerPatientSchema, await readJson(req));
    const result = await authService.registerPatient(input);
    const res = ok(result, "Account created successfully", 201);
    authService.setAuthCookies(res, result.accessToken, result.refreshToken);
    return res;
  },
  { rateLimit: "register" }
);
