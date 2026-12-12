/**
 * Centralized, validated environment configuration.
 * Fails fast when required configuration is missing (§32).
 */
import dotenv from "dotenv";
import path from "path";
import fs from "fs";

// Load root .env first, then local overrides. cwd is the Next.js app root in
// every runtime (dev server, `next start`, vitest), so no __dirname guessing.
const rootEnv = path.resolve(process.cwd(), ".env");
if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });
dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") {
    if (process.env.NODE_ENV === "production") {
      throw new Error(`Missing required environment variable: ${name}`);
    }
    return "";
  }
  return value;
}

function bool(name: string, fallback: boolean): boolean {
  const v = process.env[name];
  if (v === undefined || v === "") return fallback;
  return v === "true" || v === "1";
}

function int(name: string, fallback: number): number {
  const v = process.env[name];
  const parsed = Number.parseInt(v ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProd: process.env.NODE_ENV === "production",
  isTest: process.env.NODE_ENV === "test",

  port: int("API_PORT", 4000),
  clientUrl: process.env.CLIENT_URL ?? "http://localhost:5173",
  doctorPortalUrl: process.env.DOCTOR_PORTAL_URL ?? "http://localhost:4200",
  adminPortalUrl: process.env.ADMIN_PORTAL_URL ?? "http://localhost:4201",

  databaseUrl: required("DATABASE_URL", "postgresql://postgres:mediai_dev@127.0.0.1:5432/mediai?schema=public"),

  jwt: {
    secret: required("JWT_SECRET", "dev-only-jwt-secret"),
    refreshSecret: required("JWT_REFRESH_SECRET", "dev-only-refresh-secret"),
    accessTtl: process.env.JWT_ACCESS_TTL ?? "15m",
    refreshTtlDays: int("JWT_REFRESH_TTL_DAYS", 30),
    bcryptRounds: int("BCRYPT_ROUNDS", 10),
  },

  redisUrl: process.env.REDIS_URL || null,

  ai: {
    provider: (process.env.AI_PROVIDER ?? "mock") as
      | "openai"
      | "openrouter"
      | "gemini"
      | "ollama"
      | "mock",
    apiKey: process.env.AI_API_KEY ?? "",
    geminiApiKey: process.env.GEMINI_API_KEY ?? "",
    baseUrl: process.env.AI_BASE_URL ?? "",
    model: process.env.AI_MODEL ?? "",
    rateLimit: int("AI_RATE_LIMIT", 20),
  },

  payment: {
    provider: (process.env.PAYMENT_PROVIDER ?? "mock") as "razorpay" | "mock",
    razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? "",
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? "",
  },

  email: {
    provider: (process.env.EMAIL_PROVIDER ?? "console") as "smtp" | "console",
    host: process.env.SMTP_HOST ?? "",
    port: int("SMTP_PORT", 587),
    user: process.env.SMTP_USER ?? "",
    password: process.env.SMTP_PASSWORD ?? "",
    from: process.env.SMTP_FROM ?? "MediAI <no-reply@mediai.local>",
  },

  map: {
    provider: (process.env.MAP_PROVIDER ?? "osm") as "google" | "osm",
    googleKey: process.env.GOOGLE_MAPS_API_KEY ?? "",
  },

  storage: {
    provider: (process.env.STORAGE_PROVIDER ?? "local") as "local" | "s3",
    dir: path.resolve(process.cwd(), "storage", "private"),
    maxFileBytes: 10 * 1024 * 1024,
  },

  video: {
    provider: (process.env.VIDEO_PROVIDER ?? "jitsi") as
      | "jitsi"
      | "twilio"
      | "agora"
      | "daily",
    jitsiDomain: process.env.JITSI_DOMAIN ?? "meet.jit.si",
  },

  demoMode: bool("DEMO_MODE", true),
  maintenanceMode: bool("MAINTENANCE_MODE", false),
} as const;

export type Env = typeof env;
