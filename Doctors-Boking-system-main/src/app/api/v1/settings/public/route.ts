import { ok } from "@/server/lib/response";
import { api } from "@/server/middleware/handler";
import { getSetting } from "@/server/services/setting.service";
import { env } from "@/server/config/env";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Public platform settings the frontends need (emergency number, branding). */
export const GET = api(async () => {
  const [emergencyNumber, platformName, demoMode] = await Promise.all([
    getSetting<string>("emergency_number", "112"),
    getSetting<string>("platform_name", "MediAI"),
    getSetting<boolean>("demo_mode", env.demoMode),
  ]);
  return ok({
    emergencyNumber,
    platformName,
    demoMode,
    currency: await getSetting<string>("currency", "INR"),
    timezone: await getSetting<string>("timezone", "Asia/Kolkata"),
    mapProvider: env.map.provider,
    videoProvider: env.video.provider,
    paymentProvider: env.payment.provider,
    aiProvider: env.ai.provider,
  });
});
