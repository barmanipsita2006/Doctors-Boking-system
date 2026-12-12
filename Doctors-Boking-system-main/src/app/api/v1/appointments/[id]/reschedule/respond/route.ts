import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { param, readJson } from "@/server/lib/http";
import * as appointmentService from "@/server/services/appointment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/appointments/:id/reschedule/respond — doctor approves/declines. */
export const POST = api(async (req, ctx) => {
  const user = requireRole("DOCTOR")(await authenticate(req));
  const body = await readJson<{ approve?: boolean }>(req);
  const approve = Boolean(body.approve);
  const updated = await appointmentService.respondToReschedule(
    user.id,
    await param(ctx, "id"),
    approve
  );
  return ok(updated, approve ? "Reschedule approved" : "Reschedule declined");
});
