import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { authenticate, requireRole } from "@/server/middleware/auth";
import { prisma } from "@/server/lib/prisma";
import { dateToIsoDate } from "@/server/lib/time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/admin/analytics — chart series (§54). */
export const GET = api(async (req) => {
  requireRole("ADMIN")(await authenticate(req));

  const now = new Date();
  const days = 14;
  const from = new Date(now.getTime() - days * 24 * 60 * 60_000);

  const [appointments, payments, newPatients, newDoctors, statusGroups, specialtyGroups] =
    await Promise.all([
      prisma.appointment.findMany({
        where: { createdAt: { gte: from } },
        select: { createdAt: true },
      }),
      prisma.payment.findMany({
        where: { status: "PAID", createdAt: { gte: from } },
        select: { amount: true, createdAt: true },
      }),
      prisma.patient.findMany({ where: { createdAt: { gte: from } }, select: { createdAt: true } }),
      prisma.doctor.findMany({ where: { createdAt: { gte: from } }, select: { createdAt: true } }),
      prisma.appointment.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.doctor.groupBy({ by: ["specializationId"], _count: { _all: true } }),
    ]);

  // Bucket by calendar day.
  const bucket = <T extends { createdAt: Date }>(rows: T[], key: (row: T) => number) => {
    const map = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      map.set(dateToIsoDate(new Date(now.getTime() - i * 24 * 60 * 60_000)), 0);
    }
    for (const row of rows) {
      const iso = dateToIsoDate(new Date(key(row)));
      map.set(iso, (map.get(iso) ?? 0) + 1);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));
  };

  const paymentTotals = new Map<string, number>();
  for (const p of payments) {
    const iso = dateToIsoDate(new Date(p.createdAt));
    paymentTotals.set(iso, (paymentTotals.get(iso) ?? 0) + p.amount);
  }

  const specializations = await prisma.specialization.findMany({
    select: { id: true, name: true },
  });

  const totalStatus = statusGroups.reduce((sum, s) => sum + s._count._all, 0) || 1;
  const cancelled = statusGroups.find((s) => s.status === "CANCELLED")?._count._all ?? 0;

  return ok({
    appointmentsByDay: bucket(appointments, (a) => a.createdAt.getTime()),
    revenueByDay: [...paymentTotals.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({ date, amount })),
    newPatientsByDay: bucket(newPatients, (p) => p.createdAt.getTime()),
    newDoctorsByDay: bucket(newDoctors, (d) => d.createdAt.getTime()),
    appointmentStatus: statusGroups.map((s) => ({
      status: s.status,
      count: s._count._all,
      share: Number((s._count._all / totalStatus).toFixed(3)),
    })),
    cancellationRate: Number((cancelled / totalStatus).toFixed(3)),
    specialtyDistribution: specialtyGroups
      .map((s) => ({
        specialization:
          specializations.find((sp) => sp.id === s.specializationId)?.name ?? "Unknown",
        count: s._count._all,
      }))
      .sort((a, b) => b.count - a.count),
  });
});
