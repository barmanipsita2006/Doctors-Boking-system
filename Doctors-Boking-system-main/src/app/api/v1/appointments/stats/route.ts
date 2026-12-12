import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate } from "@/server/middleware/auth";
import { AppError } from "@/server/lib/errors";
import * as appointmentService from "@/server/services/appointment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/appointments/stats — DOCTOR dashboard numbers. */
export const GET = api(async (req) => {
  const user = await authenticate(req);
  if (!user) throw AppError.unauthenticated();
  if (user.role !== "DOCTOR") throw AppError.forbidden();
  return ok(await appointmentService.doctorTodayStats(user.id));
});
