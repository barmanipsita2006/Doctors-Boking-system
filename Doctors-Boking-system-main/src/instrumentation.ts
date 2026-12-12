/**
 * Next.js instrumentation hook — runs exactly once when the server boots
 * (nodejs runtime), replacing the old `server.ts` startup code:
 * environment validation + the appointment reminder scheduler.
 *
 * Guarded with `globalThis` because in dev Turbopack may evaluate this module
 * more than once (HMR), and each evaluated copy must not start a second timer.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Importing the env module validates required variables at boot.
  await import("@/server/config/env");

  const globalScope = globalThis as typeof globalThis & {
    __mediaiReminderJobsStarted?: boolean;
  };
  if (globalScope.__mediaiReminderJobsStarted) return;
  globalScope.__mediaiReminderJobsStarted = true;

  const { startReminderJobs } = await import("@/server/jobs/reminders");
  startReminderJobs();
}
