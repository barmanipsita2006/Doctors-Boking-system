import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import { processRefund } from "@/server/services/payment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/admin/refunds/:id/process — REQUESTED → PROCESSING → REFUNDED. */
export const POST = api(async (req, ctx) => {
  const user = requireRole("ADMIN")(await authenticate(req));
  const refund = await processRefund(await param(ctx, "id"), user.id);
  return ok(refund, "Refund processed");
});
