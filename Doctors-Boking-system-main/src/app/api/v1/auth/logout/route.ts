import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import * as authService from "@/server/services/auth.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = api(async (req) => {
  const token = req.cookies.get("mediai_rt")?.value;
  await authService.logout(token);
  const res = ok(null, "Signed out");
  authService.clearAuthCookies(res);
  return res;
});
