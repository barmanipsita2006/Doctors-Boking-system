import { cancelAppointmentSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { AppError } from "@/server/lib/errors";
import { validate } from "@/server/middleware/validate";
import { param, readJson } from "@/server/lib/http";
import * as appointmentService from "@/server/services/appointment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/appointments/:id — includes statusHistory, payment, prescription. */
export const GET = api(async (req, ctx) => {
  const user = await requireAuth(req);
  return ok(
    await appointmentService.getAppointmentForViewer(await param(ctx, "id"), {
      id: user.id,
      role: user.role,
    })
  );
});

/** DELETE /api/v1/appointments/:id — convenience alias for cancel (PATIENT). */
export const DELETE = api(async (req, ctx) => {
  const user = await requireAuth(req);
  if (user.role !== "PATIENT") throw AppError.forbidden("Your account does not have access to this resource");
  const body = validate(cancelAppointmentSchema, await readJson(req));
  const updated = await appointmentService.transitionAppointment({
    appointmentId: await param(ctx, "id"),
    actorUserId: user.id,
    actorRole: "PATIENT",
    to: "CANCELLED",
    note: body.reason,
  });
  return ok(updated, "Appointment cancelled");
});
