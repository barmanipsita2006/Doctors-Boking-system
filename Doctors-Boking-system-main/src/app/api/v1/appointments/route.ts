import { createAppointmentSchema } from "@mediai/validation";
import type { AppointmentStatus } from "@mediai/shared-types";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireAuth, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import * as appointmentService from "@/server/services/appointment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/v1/appointments — book a slot (double-booking protected). */
export const POST = api(
  async (req) => {
    const user = requireRole("PATIENT")(await authenticate(req));
    const input = validate(createAppointmentSchema, await readJson(req));
    const appointment = await appointmentService.bookAppointment(user.id, input);
    return ok(appointment, "Appointment booked successfully", 201);
  },
  { rateLimit: "booking" }
);

/** GET /api/v1/appointments — role-scoped list. */
export const GET = api(async (req) => {
  const user = await requireAuth(req);
  const sp = req.nextUrl.searchParams;
  const result = await appointmentService.listAppointments(
    { id: user.id, role: user.role },
    {
      status: sp.get("status") ? (sp.get("status") as AppointmentStatus) : undefined,
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
      page: sp.get("page") ? Number(sp.get("page")) : 1,
      limit: sp.get("limit") ? Number(sp.get("limit")) : 20,
    }
  );
  return ok(result);
});
