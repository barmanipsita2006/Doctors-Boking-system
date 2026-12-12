import type { AppointmentStatus } from "@mediai/shared-types";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { AppError } from "@/server/lib/errors";
import { param, readJson } from "@/server/lib/http";
import * as appointmentService from "@/server/services/appointment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * PATCH /api/v1/appointments/:id/status — state machine transitions (§78).
 * Patient: cancel. Doctor: confirm/reject/complete/no-show. Admin: anything.
 * Invalid transitions → 409 INVALID_TRANSITION (from the shared state machine).
 */
export const PATCH = api(async (req, ctx) => {
  const user = await requireAuth(req);
  const { status, note } = await readJson<{ status?: AppointmentStatus; note?: string }>(req);
  if (!status) throw AppError.validation("status is required");

  const allowed: Record<string, AppointmentStatus[]> = {
    PATIENT: ["CANCELLED"],
    DOCTOR: ["CONFIRMED", "REJECTED", "COMPLETED", "NO_SHOW"],
    ADMIN: ["CONFIRMED", "REJECTED", "COMPLETED", "NO_SHOW", "CANCELLED"],
  };
  if (!allowed[user.role]?.includes(status)) {
    throw AppError.forbidden(`Your role cannot set status ${status}`);
  }

  const updated = await appointmentService.transitionAppointment({
    appointmentId: await param(ctx, "id"),
    actorUserId: user.id,
    actorRole: user.role,
    to: status,
    note,
  });
  return ok(updated, "Appointment updated");
});
