import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import * as authService from "@/server/services/auth.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = api(async (req) => {
  const user = await requireAuth(req);
  return ok(await authService.getMe(user.id));
});
