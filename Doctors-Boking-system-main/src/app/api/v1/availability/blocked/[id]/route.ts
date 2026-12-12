import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { param } from "@/server/lib/http";
import { AppError } from "@/server/lib/errors";
import * as availabilityService from "@/server/services/availability.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** DELETE /api/v1/availability/blocked/:id */
export const DELETE = api(async (req, ctx) => {
  const user = requireRole("DOCTOR")(await authenticate(req));
  const doctorId = await availabilityService.requireDoctorId(user.id);
  const removed = await availabilityService.removeBlockedSlot(doctorId, await param(ctx, "id"));
  if (!removed) throw AppError.notFound("Blocked slot not found");
  return ok(null, "Block removed");
});
