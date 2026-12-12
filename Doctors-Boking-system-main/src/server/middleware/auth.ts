import type { NextRequest } from "next/server";
import type { UserRole } from "@mediai/shared-types";
import { AppError } from "../lib/errors";
import { verifyAccessToken, type AccessTokenPayload } from "../lib/jwt";

/** The authenticated principal attached to a request. */
export interface SessionUser {
  id: string;
  role: "PATIENT" | "DOCTOR" | "ADMIN";
  email: string;
  fullName: string;
}

/** Reads the access token from the HTTP-only cookie (`mediai_at`) or the
 * Authorization header. Secrets are never kept in localStorage (§13). */
export function readToken(req: NextRequest): string | null {
  const cookieToken = req.cookies.get("mediai_at")?.value;
  const header = req.headers.get("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : null;
  return cookieToken ?? bearer;
}

/**
 * Resolves the session user, or `null` when no valid token is present.
 * Never throws — callers decide how to react.
 */
export async function authenticate(req: NextRequest): Promise<SessionUser | null> {
  const token = readToken(req);
  if (!token) return null;
  try {
    const payload = verifyAccessToken(token) as AccessTokenPayload;
    return { id: payload.sub, role: payload.role, email: payload.email, fullName: "" };
  } catch {
    return null;
  }
}

/** Same as `authenticate`, but an invalid/expired token is indistinguishable
 * from "not signed in" for error-message purposes (§ auth middleware parity). */
export async function requireAuth(req: NextRequest): Promise<SessionUser> {
  const user = await authenticate(req);
  if (!user) {
    const token = readToken(req);
    if (token) throw AppError.unauthenticated("Session expired, please sign in again");
    throw AppError.unauthenticated();
  }
  return user;
}

/**
 * Role gate (§11). Usage:
 *   const user = requireRole("DOCTOR")(await authenticate(req));
 * Throws 401 when there is no session, 403 when the role does not match.
 */
export function requireRole(...roles: UserRole[]) {
  return (user: SessionUser | null): SessionUser => {
    if (!user) throw AppError.unauthenticated();
    if (!roles.includes(user.role)) {
      throw AppError.forbidden("Your account does not have access to this resource");
    }
    return user;
  };
}
