import { prisma } from "../lib/prisma";

export const ANALYTICS_OPERATIONS = [
  "cancelled_count",
  "specialty_volume",
  "revenue_total",
  "appointment_volume",
  "no_show_analysis",
  "cancellation_rate",
] as const;

export type AnalyticsOperation = (typeof ANALYTICS_OPERATIONS)[number];
export type AnalyticsPeriod = "this_month" | "last_month" | "last_7_days" | "last_30_days";

export function isAnalyticsOperation(value: string): value is AnalyticsOperation {
  return (ANALYTICS_OPERATIONS as readonly string[]).includes(value);
}

export function periodRange(period: AnalyticsPeriod, now = new Date()): { from: Date; to: Date; label: string } {
  const to = now;
  if (period === "last_7_days") {
    return { from: new Date(now.getTime() - 7 * 24 * 60 * 60_000), to, label: "last 7 days" };
  }
  if (period === "last_30_days") {
    return { from: new Date(now.getTime() - 30 * 24 * 60 * 60_000), to, label: "last 30 days" };
  }
  if (period === "last_month") {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    return { from: start, to: end, label: "last calendar month (UTC)" };
  }
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return { from: start, to, label: "this calendar month (UTC)" };
}

function asPeriod(value: unknown): AnalyticsPeriod {
  if (value === "last_month" || value === "last_7_days" || value === "last_30_days" || value === "this_month") {
    return value;
  }
  return "last_30_days";
}

/**
 * Predefined analytics operations only — never executes model-generated SQL.
 */
export async function runAnalyticsOperation(
  operation: AnalyticsOperation,
  period: AnalyticsPeriod
): Promise<{ operation: AnalyticsOperation; period: string; facts: Record<string, unknown> }> {
  const range = periodRange(period);

  switch (operation) {
    case "cancelled_count": {
      const count = await prisma.appointment.count({
        where: { status: "CANCELLED", updatedAt: { gte: range.from, lt: range.to } },
      });
      return { operation, period: range.label, facts: { cancelledAppointments: count } };
    }
    case "appointment_volume": {
      const count = await prisma.appointment.count({
        where: { createdAt: { gte: range.from, lt: range.to } },
      });
      return { operation, period: range.label, facts: { appointmentsCreated: count } };
    }
    case "revenue_total": {
      const agg = await prisma.payment.aggregate({
        where: { status: "PAID", paidAt: { gte: range.from, lt: range.to } },
        _sum: { amount: true },
        _count: { _all: true },
      });
      return {
        operation,
        period: range.label,
        facts: { totalRevenueInr: agg._sum.amount ?? 0, paidPayments: agg._count._all },
      };
    }
    case "cancellation_rate": {
      const [total, cancelled] = await Promise.all([
        prisma.appointment.count({ where: { createdAt: { gte: range.from, lt: range.to } } }),
        prisma.appointment.count({
          where: { status: "CANCELLED", createdAt: { gte: range.from, lt: range.to } },
        }),
      ]);
      const rate = total === 0 ? 0 : Number((cancelled / total).toFixed(3));
      return { operation, period: range.label, facts: { appointments: total, cancelled, cancellationRate: rate } };
    }
    case "no_show_analysis": {
      const [noShow, completed, confirmed] = await Promise.all([
        prisma.appointment.count({
          where: { status: "NO_SHOW", date: { gte: range.from, lt: range.to } },
        }),
        prisma.appointment.count({
          where: { status: "COMPLETED", date: { gte: range.from, lt: range.to } },
        }),
        prisma.appointment.count({
          where: { status: "CONFIRMED", date: { gte: range.from, lt: range.to } },
        }),
      ]);
      const attendedOrMissed = noShow + completed;
      const rate = attendedOrMissed === 0 ? 0 : Number((noShow / attendedOrMissed).toFixed(3));
      return {
        operation,
        period: range.label,
        facts: {
          noShow,
          completed,
          stillConfirmed: confirmed,
          noShowRateAmongClosedVisits: rate,
          note: "Rate uses COMPLETED vs NO_SHOW only. No demographic inferences are made.",
        },
      };
    }
    case "specialty_volume": {
      const groups = await prisma.appointment.groupBy({
        by: ["doctorId"],
        where: { createdAt: { gte: range.from, lt: range.to } },
        _count: { _all: true },
      });
      const doctors = await prisma.doctor.findMany({
        where: { id: { in: groups.map((g) => g.doctorId) } },
        select: { id: true, specialization: { select: { name: true } } },
      });
      const bySpec = new Map<string, number>();
      for (const group of groups) {
        const spec = doctors.find((d) => d.id === group.doctorId)?.specialization.name ?? "Unknown";
        bySpec.set(spec, (bySpec.get(spec) ?? 0) + group._count._all);
      }
      const ranked = [...bySpec.entries()]
        .map(([specialty, count]) => ({ specialty, count }))
        .sort((a, b) => b.count - a.count);
      return {
        operation,
        period: range.label,
        facts: { specialties: ranked, highest: ranked[0] ?? null },
      };
    }
  }
}

export { asPeriod };
