import { rescheduleRequestSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { param, readJson } from "@/server/lib/http";
import * as appointmentService from "@/server/services/appointment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/appointments/:id/reschedule — patient requests a new slot. */
export const POST = api(async (req, ctx) => {
  const user = requireRole("PATIENT")(await authenticate(req));
  const input = validate(rescheduleRequestSchema, await readJson(req));
  const updated = await appointmentService.requestReschedule(
    user.id,
    await param(ctx, "id"),
    input
  );
  return ok(updated, "Reschedule request sent to the doctor");
});
