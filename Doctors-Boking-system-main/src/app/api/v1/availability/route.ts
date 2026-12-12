import { availabilitySlotSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import { AppError } from "@/server/lib/errors";
import * as availabilityService from "@/server/services/availability.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/availability — the doctor's weekly schedule (DOCTOR only). */
export const GET = api(async (req) => {
  const user = requireRole("DOCTOR")(await authenticate(req));
  const doctorId = await availabilityService.requireDoctorId(user.id);
  return ok(await availabilityService.listAvailability(doctorId));
});

/** PUT /api/v1/availability — replace the weekly schedule (DOCTOR only). */
export const PUT = api(async (req) => {
  const user = requireRole("DOCTOR")(await authenticate(req));
  const doctorId = await availabilityService.requireDoctorId(user.id);
  const body = await readJson<{ windows?: unknown[] }>(req);
  const windows = Array.isArray(body.windows) ? body.windows : null;
  if (!windows) throw AppError.validation("windows array is required");
  for (const w of windows) {
    validate(availabilitySlotSchema, w);
  }
  await availabilityService.replaceAvailability(doctorId, windows as never);
  return ok(await availabilityService.listAvailability(doctorId), "Availability updated");
});
