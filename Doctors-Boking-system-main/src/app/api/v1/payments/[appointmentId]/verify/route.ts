import { z } from "zod";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { param, readJson } from "@/server/lib/http";
import * as paymentService from "@/server/services/payment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const verifySchema = z.object({
  orderId: z.string().min(1),
  paymentId: z.string().optional(),
  signature: z.string().optional(),
});

/** POST /api/v1/payments/:appointmentId/verify — server-side verification (§24). */
export const POST = api(
  async (req, ctx) => {
    const user = requireRole("PATIENT")(await authenticate(req));
    const input = validate(verifySchema, await readJson(req));
    const result = await paymentService.verifyAndConfirm({
      appointmentId: await param(ctx, "appointmentId"),
      userId: user.id,
      ...input,
    });
    return ok(
      result,
      result.alreadyPaid ? "Already paid" : "Payment verified, appointment confirmed"
    );
  },
  { rateLimit: "payment" }
);
