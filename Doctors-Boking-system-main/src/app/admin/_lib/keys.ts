/**
 * Query keys owned by the admin portal. Auth/settings/notifications reuse the
 * shared factory in `src/lib/queryKeys.ts` so invalidation stays global.
 */
import { qk } from "@/lib/queryKeys";

export { qk };

export const ak = {
  dashboard: ["admin", "dashboard"] as const,
  analytics: ["admin", "analytics"] as const,
  doctors: (params: Record<string, unknown>) => ["admin", "doctors", params] as const,
  doctor: (id: string) => ["admin", "doctor", id] as const,
  patients: (params: Record<string, unknown>) => ["admin", "patients", params] as const,
  appointments: (params: Record<string, unknown>) => ["admin", "appointments", params] as const,
  appointment: (id: string) => ["admin", "appointment", id] as const,
  payments: (params: Record<string, unknown>) => ["admin", "payments", params] as const,
  refunds: (params: Record<string, unknown>) => ["admin", "refunds", params] as const,
  reviews: (params: Record<string, unknown>) => ["admin", "reviews", params] as const,
  specializations: (params: Record<string, unknown>) => ["admin", "specializations", params] as const,
  clinics: (params: Record<string, unknown>) => ["admin", "clinics", params] as const,
  settings: ["admin", "settings"] as const,
  audit: (params: Record<string, unknown>) => ["admin", "audit", params] as const,
  aiUsage: ["admin", "ai-usage"] as const,
} as const;
