import { blockedSlotSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import * as availabilityService from "@/server/services/availability.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/availability/blocked */
export const GET = api(async (req) => {
  const user = requireRole("DOCTOR")(await authenticate(req));
  const doctorId = await availabilityService.requireDoctorId(user.id);
  const from = req.nextUrl.searchParams.get("from") ?? undefined;
  return ok(await availabilityService.listBlockedSlots(doctorId, from));
});

/** POST /api/v1/availability/blocked — block a date or time range. */
export const POST = api(async (req) => {
  const user = requireRole("DOCTOR")(await authenticate(req));
  const doctorId = await availabilityService.requireDoctorId(user.id);
  const input = validate(blockedSlotSchema, await readJson(req));
  const row = await availabilityService.addBlockedSlot(doctorId, input);
  return ok(row, "Slot blocked", 201);
});
