import type { NextRequest } from "next/server";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";

/** Best-effort client IP for the audit trail (§65). */
export function ipOf(req?: NextRequest): string | null {
  if (!req) return null;
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    null
  );
}

/** Immutable audit trail for sensitive actions (§65). */
export async function audit(params: {
  actorId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  req?: NextRequest;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        action: params.action,
        resource: params.resource,
        resourceId: params.resourceId ?? null,
        ip: ipOf(params.req),
        metadata: params.metadata ? (params.metadata as never) : undefined,
      },
    });
  } catch (err) {
    // Audit failures must never break the business flow, but must be visible.
    logger.error({ err, action: params.action }, "failed to write audit log");
  }
}
