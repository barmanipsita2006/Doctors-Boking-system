import jwt from "jsonwebtoken";
import crypto from "crypto";
import type { UserRole } from "@mediai/shared-types";
import { env } from "../config/env";

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.jwt.secret, {
    expiresIn: env.jwt.accessTtl,
    issuer: "mediai",
  } as jwt.SignOptions);
}

export function signRefreshToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.jwt.refreshSecret, {
    expiresIn: `${env.jwt.refreshTtlDays}d`,
    issuer: "mediai",
    jwtid: cryptoRandom(),
  } as jwt.SignOptions);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.jwt.secret, { issuer: "mediai" }) as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): AccessTokenPayload & { jti: string } {
  return jwt.verify(token, env.jwt.refreshSecret, {
    issuer: "mediai",
  }) as AccessTokenPayload & { jti: string };
}

function cryptoRandom(): string {
  return crypto.randomBytes(16).toString("hex");
}
