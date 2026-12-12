import { prisma } from "../lib/prisma";
import type { Prisma } from "@prisma/client";

/**
 * System settings (§92) with a small in-process cache.
 * When REDIS_URL is configured this is the place to add a shared cache layer.
 */
const CACHE_TTL_MS = 30_000;
const cache = new Map<string, { value: unknown; expires: number }>();

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;

  try {
    const row = await prisma.systemSetting.findUnique({ where: { key } });
    const value = row ? (row.value as T) : fallback;
    cache.set(key, { value, expires: Date.now() + CACHE_TTL_MS });
    return value;
  } catch {
    return fallback;
  }
}

export async function setSetting(
  key: string,
  value: Prisma.InputJsonValue,
  updatedBy?: string,
  description?: string
): Promise<void> {
  await prisma.systemSetting.upsert({
    where: { key },
    update: { value, updatedBy },
    create: { key, value, updatedBy, description },
  });
  cache.delete(key);
}

export function invalidateSettingCache(): void {
  cache.clear();
}
