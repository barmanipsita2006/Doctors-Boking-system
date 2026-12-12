import bcrypt from "bcryptjs";
import crypto from "crypto";
import type { NextResponse } from "next/server";
import { Prisma, type User, type UserRole } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../lib/errors";
import { env } from "../config/env";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../lib/jwt";
import { sendEmail } from "./email.service";
import { audit } from "./audit.service";

const ACCESS_COOKIE = "mediai_at";
const REFRESH_COOKIE = "mediai_rt";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** Cookies are HTTP-only; secrets never reach localStorage (§13). */
export function setAuthCookies(res: NextResponse, accessToken: string, refreshToken: string): void {
  const secure = env.isProd;
  res.cookies.set(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    maxAge: 15 * 60_000,
  });
  res.cookies.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: env.jwt.refreshTtlDays * 24 * 60 * 60_000,
  });
}

export function clearAuthCookies(res: NextResponse): void {
  res.cookies.set(ACCESS_COOKIE, "", { httpOnly: true, expires: new Date(0) });
  res.cookies.set(REFRESH_COOKIE, "", {
    httpOnly: true,
    path: "/api/v1/auth",
    expires: new Date(0),
  });
}

export interface SessionResult {
  accessToken: string;
  refreshToken: string;
}

async function issueSession(
  user: Pick<User, "id" | "role" | "email">
): Promise<SessionResult> {
  const payload = { sub: user.id, role: user.role as UserRole, email: user.email };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + env.jwt.refreshTtlDays * 24 * 60 * 60_000),
    },
  });

  return { accessToken, refreshToken };
}

// ── Registration ──

export interface RegisterPatientInput {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY";
  address?: string;
  city?: string;
  state?: string;
}

export async function registerPatient(input: RegisterPatientInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw AppError.conflict("An account with this email already exists");

  const passwordHash = await bcrypt.hash(input.password, env.jwt.bcryptRounds);

  let user: User;
  try {
    user = await prisma.user.create({
      data: {
        email: input.email,
        phone: input.phone,
        passwordHash,
        fullName: input.fullName,
        role: "PATIENT",
        emailVerified: true,
        patient: {
          create: {
            dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
            gender: input.gender ?? "PREFER_NOT_TO_SAY",
            address: input.address,
            city: input.city,
            state: input.state,
          },
        },
      },
    });
  } catch (err) {
    // Unique constraint on email/phone (§38) → 409, not a 500.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw AppError.conflict("An account with this email or phone number already exists");
    }
    throw err;
  }

  await sendEmail({
    to: user.email,
    template: "welcome",
    data: { name: user.fullName },
  });
  const session = await issueSession(user);
  return { user: publicUser(user), ...session };
}

export async function registerDoctor(
  input: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
    specializationId: string;
    medicalRegNo: string;
    issuingAuthority?: string;
    qualification: string;
    experienceYears: number;
    gender?: "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY";
    languages?: string[];
    consultationFee: number;
    onlineFee: number;
  }
) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw AppError.conflict("An account with this email already exists");

  const specialization = await prisma.specialization.findUnique({
    where: { id: input.specializationId },
  });
  if (!specialization) throw AppError.validation("Unknown specialization");

  const passwordHash = await bcrypt.hash(input.password, env.jwt.bcryptRounds);

  let user: User & { doctor: { id: string } | null };
  try {
    user = await prisma.user.create({
      data: {
        email: input.email,
        phone: input.phone,
        passwordHash,
        fullName: input.fullName,
        role: "DOCTOR",
        doctor: {
          create: {
            specializationId: input.specializationId,
            medicalRegNo: input.medicalRegNo,
            issuingAuthority: input.issuingAuthority,
            qualification: input.qualification,
            experienceYears: input.experienceYears,
            gender: input.gender ?? "PREFER_NOT_TO_SAY",
            languages: input.languages ?? [],
            consultationFee: input.consultationFee,
            onlineFee: input.onlineFee,
            status: "PENDING_VERIFICATION",
          },
        },
      },
      include: { doctor: true },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw AppError.conflict("An account with this email or phone number already exists");
    }
    throw err;
  }


  const session = await issueSession(user);
  return { user: publicUser(user), ...session };
}

// ── Login / refresh / logout ──

export async function login(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Constant-ish response to avoid user enumeration.
  if (!user || user.deletedAt) throw AppError.unauthenticated("Invalid email or password");

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) throw AppError.unauthenticated("Invalid email or password");

  if (user.status === "SUSPENDED") {
    throw AppError.forbidden("This account has been suspended. Contact support.");
  }

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const session = await issueSession(user);
  return { user: publicUser(user), ...session };
}

export async function refresh(refreshToken: string | undefined) {
  if (!refreshToken) throw AppError.unauthenticated("Missing refresh token");

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw AppError.unauthenticated("Invalid refresh token");
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(refreshToken) },
  });
  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    throw AppError.unauthenticated("Refresh token expired");
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || user.deletedAt || user.status !== "ACTIVE") {
    throw AppError.unauthenticated("Account unavailable");
  }

  // Rotation: revoke the used token, issue a new pair.
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });
  const session = await issueSession(user);
  return { user: publicUser(user), ...session };
}

/**
 * Revokes the refresh token (if present). The route clears the auth cookies
 * on the response itself (`clearAuthCookies`).
 */
export async function logout(refreshToken: string | undefined): Promise<void> {
  if (refreshToken) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

// ── Email verification / OTP / password reset ──

async function createOtp(userId: string, purpose: "RESET_PASSWORD"): Promise<string> {
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  await prisma.otpCode.create({
    data: {
      userId,
      purpose,
      codeHash: await bcrypt.hash(code, 8),
      expiresAt: new Date(Date.now() + 15 * 60_000),
    },
  });
  return code;
}

export async function forgotPassword(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return; // never reveal existence
  const code = await createOtp(user.id, "RESET_PASSWORD");
  await sendEmail({ to: user.email, template: "reset_password", data: { code, link: `${env.clientUrl}/reset-password?email=${encodeURIComponent(email)}&code=${code}` } });
}

export async function resetPassword(email: string, code: string, password: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw AppError.notFound("Account not found");

  const otp = await prisma.otpCode.findFirst({
    where: { userId: user.id, purpose: "RESET_PASSWORD", usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) throw AppError.validation("Code expired, request a new one");
  if (otp.attempts >= 5) throw AppError.validation("Too many attempts, request a new code");

  await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });

  const valid = await bcrypt.compare(code, otp.codeHash);
  if (!valid) throw AppError.validation("Incorrect code");

  await prisma.$transaction([
    prisma.otpCode.update({ where: { id: otp.id }, data: { usedAt: new Date() } }),
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(password, env.jwt.bcryptRounds) },
    }),
    // Invalidate all existing sessions after a password change.
    prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);

  await audit({ actorId: user.id, action: "PASSWORD_RESET", resource: "user", resourceId: user.id });
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { patient: true, doctor: { include: { specialization: true } } },
  });
  if (!user) throw AppError.notFound("Account not found");
  return publicUser(user, user.patient, user.doctor);
}

export function publicUser(
  user: User,
  patient?: Prisma.PatientGetPayload<Record<string, never>> | null,
  doctor?: (Prisma.DoctorGetPayload<{ include: { specialization: true } }> & { specialization?: unknown }) | null
) {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role,
    avatarUrl: user.avatarUrl,
    emailVerified: user.emailVerified,
    status: user.status,
    createdAt: user.createdAt,
    patient: patient
      ? {
          id: patient.id,
          gender: patient.gender,
          dateOfBirth: patient.dateOfBirth,
          address: patient.address,
          city: patient.city,
          state: patient.state,
          bloodGroup: patient.bloodGroup,
        }
      : undefined,
    doctor: doctor
      ? {
          id: doctor.id,
          status: doctor.status,
          specialization: doctor.specialization,
          qualification: doctor.qualification,
          experienceYears: doctor.experienceYears,
          consultationFee: doctor.consultationFee,
          onlineFee: doctor.onlineFee,
          medicalRegNo: doctor.medicalRegNo,
        }
      : undefined,
  };
}
