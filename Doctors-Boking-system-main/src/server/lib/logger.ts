import pino from "pino";
import { env } from "../config/env";

/**
 * Structured logging. Never logs passwords, tokens, payment secrets or
 * unnecessary medical information (§64).
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? (env.isTest ? "silent" : "info"),
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "password",
      "passwordHash",
      "token",
      "tokenHash",
      "code",
      "signature",
      "secret",
    ],
    censor: "[REDACTED]",
  },
  transport:
    !env.isProd && !env.isTest
      ? { target: "pino-pretty", options: { colorize: true, translateTime: "HH:MM:ss" } }
      : undefined,
});

export type Logger = typeof logger;
