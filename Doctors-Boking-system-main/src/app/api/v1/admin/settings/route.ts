import { z } from "zod";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { readJson } from "@/server/lib/http";
import { audit } from "@/server/services/audit.service";
import {
  getSetting,
  setSetting,
  invalidateSettingCache,
} from "@/server/services/setting.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SETTING_KEYS = [
  "platform_name",
  "emergency_number",
  "currency",
  "timezone",
  "cancellation_policy",
  "refund_policy",
  "maintenance_mode",
  "demo_mode",
  "reminder_offsets_minutes",
  "cancellation_free_hours",
] as const;

const settingsSchema = z.object({
  platform_name: z.string().max(80).optional(),
  emergency_number: z.string().max(15).optional(),
  currency: z.string().max(8).optional(),
  timezone: z.string().max(40).optional(),
  cancellation_policy: z.string().max(1000).optional(),
  refund_policy: z.string().max(1000).optional(),
  maintenance_mode: z.boolean().optional(),
  demo_mode: z.boolean().optional(),
  reminder_offsets_minutes: z.array(z.number().int().min(1)).max(6).optional(),
  cancellation_free_hours: z.number().int().min(0).max(168).optional(),
});

/** GET /api/v1/admin/settings */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));
  const values = await Promise.all(
    SETTING_KEYS.map(async (k) => [k, await getSetting<unknown>(k, null)] as const)
  );
  return ok(Object.fromEntries(values));
});

/** PUT /api/v1/admin/settings — including `maintenance_mode` (§92/§93). */
export const PUT = api(async (req) => {
  const user = requireRole("ADMIN")(await authenticate(req));
  const body = validate(settingsSchema, await readJson(req));

  for (const [key, value] of Object.entries(body)) {
    if (value !== undefined) {
      await setSetting(key, value as never, user.id);
    }
  }
  invalidateSettingCache();

  await audit({
    actorId: user.id,
    action: "SETTING_CHANGED",
    resource: "system_setting",
    resourceId: null,
    req,
    metadata: { keys: Object.keys(body) },
  });
  return ok(null, "Settings updated");
});
