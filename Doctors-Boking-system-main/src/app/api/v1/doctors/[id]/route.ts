import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { param } from "@/server/lib/http";
import * as doctorService from "@/server/services/doctor.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/doctors/:id — public profile. */
export const GET = api(async (_req, ctx) => {
  return ok(await doctorService.getDoctorProfile(await param(ctx, "id")));
});
