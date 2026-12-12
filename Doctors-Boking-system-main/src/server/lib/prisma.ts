import { PrismaClient } from "@prisma/client";
import { logger } from "./logger";

/** Singleton Prisma client — avoids exhausting the connection pool under HMR. */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: envLog(),
  });

function envLog() {
  if (process.env.NODE_ENV === "test") return undefined;
  return [
    { level: "warn" as const, emit: "event" as const },
  ];
}

prisma.$on("warn" as never, (e: unknown) => {
  logger.warn({ prisma: e }, "prisma warning");
});

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
