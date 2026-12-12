import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { readJson } from "@/server/lib/http";
import * as doctorService from "@/server/services/doctor.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/doctors/me/profile — doctor's own profile (DOCTOR only). */
export const GET = api(async (req) => {
  const user = requireRole("DOCTOR")(await authenticate(req));
  return ok(await doctorService.getDoctorOwnProfile(user.id));
});

/** PATCH /api/v1/doctors/me/profile */
export const PATCH = api(async (req) => {
  const user = requireRole("DOCTOR")(await authenticate(req));
  const body = await readJson(req);
  return ok(await doctorService.updateDoctorOwnProfile(user.id, body), "Profile updated");
});
