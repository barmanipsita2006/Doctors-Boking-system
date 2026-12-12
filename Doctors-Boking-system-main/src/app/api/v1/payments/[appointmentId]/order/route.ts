import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import * as paymentService from "@/server/services/payment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/payments/:appointmentId/order — create a payment order. */
export const POST = api(
  async (req, ctx) => {
    const user = requireRole("PATIENT")(await authenticate(req));
    const order = await paymentService.createPaymentOrder(
      await param(ctx, "appointmentId"),
      user.id
    );
    return ok(order, "Payment order created");
  },
  { rateLimit: "payment" }
);
