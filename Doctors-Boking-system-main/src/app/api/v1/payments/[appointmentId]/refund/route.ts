import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { param, readJson } from "@/server/lib/http";
import * as paymentService from "@/server/services/payment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/payments/:appointmentId/refund — patient requests a refund. */
export const POST = api(async (req, ctx) => {
  const user = requireRole("PATIENT")(await authenticate(req));
  const body = await readJson<{ reason?: string }>(req);
  const refund = await paymentService.requestRefund(
    await param(ctx, "appointmentId"),
    user.id,
    body.reason
  );
  return ok(refund, "Refund requested", 201);
});
