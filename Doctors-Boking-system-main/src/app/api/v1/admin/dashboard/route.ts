import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/admin/dashboard — admin dashboard cards (ADMIN only, §16). */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60_000);

  const [
    totalPatients,
    totalDoctors,
    verifiedDoctors,
    todayAppointments,
    completedAppointments,
    pendingAppointments,
    revenue,
    aiRequests,
  ] = await Promise.all([
    prisma.patient.count(),
    prisma.doctor.count(),
    prisma.doctor.count({ where: { status: "VERIFIED" } }),
    prisma.appointment.count({ where: { date: { gte: today, lt: tomorrow } } }),
    prisma.appointment.count({ where: { status: "COMPLETED" } }),
    prisma.appointment.count({ where: { status: "PENDING" } }),
    prisma.payment.aggregate({ where: { status: "PAID" }, _sum: { amount: true } }),
    prisma.aIRequestLog.count(),
  ]);

  return ok({
    totalPatients,
    totalDoctors,
    verifiedDoctors,
    todayAppointments,
    completedAppointments,
    pendingAppointments,
    revenue: revenue._sum.amount ?? 0,
    aiRequests,
  });
});
