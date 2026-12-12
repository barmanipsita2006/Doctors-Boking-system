import { doctorSearchSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { validateQuery } from "@/server/middleware/validate";
import * as doctorService from "@/server/services/doctor.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/doctors — public search (§33). */
export const GET = api(
  async (req) => {
    const query = validateQuery(doctorSearchSchema, Object.fromEntries(req.nextUrl.searchParams));
    return ok(await doctorService.searchDoctors(query));
  },
  { rateLimit: "search" }
);
