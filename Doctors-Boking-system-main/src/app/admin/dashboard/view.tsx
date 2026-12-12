"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarCheck,
  CalendarRange,
  IndianRupee,
  RefreshCw,
  Stethoscope,
  Undo2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatInr, relativeTime } from "@/lib/format";
import { ak } from "../_lib/keys";
import { fetchAnalytics, fetchDashboard } from "../_lib/api";
import { KpiCard } from "../_components/KpiCard";
import { Page, Panel } from "../_components/Page";
import { BarSeriesChart } from "../_components/charts/BarSeriesChart";
import { DonutChart } from "../_components/charts/DonutChart";

export function DashboardView() {
  const dashboard = useQuery({
    queryKey: ak.dashboard,
    queryFn: fetchDashboard,
  });
  const analytics = useQuery({
    queryKey: ak.analytics,
    queryFn: fetchAnalytics,
  });

  const stats = dashboard.data?.stats;
  const activity = dashboard.data?.activity ?? [];
  const series = analytics.data?.series ?? [];
  const specialties = analytics.data?.specialties ?? [];

  const refreshAll = () => {
    void dashboard.refetch();
    void analytics.refetch();
  };

  return (
    <Page
      eyebrow="Overview"
      title="Console overview"
      description="Live figures from GET /admin/dashboard and GET /admin/analytics — no cached demo numbers anywhere in this portal."
      actions={
        <>
          {dashboard.dataUpdatedAt > 0 ? (
            <span className="ops-mono hidden text-[0.65rem] uppercase tracking-[0.14em] text-muted sm:inline">
              updated {relativeTime(new Date(dashboard.dataUpdatedAt).toISOString())}
            </span>
          ) : null}
          <Button
            variant="secondary"
            onClick={refreshAll}
            loading={dashboard.isFetching || analytics.isFetching}
            iconLeft={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
          >
            Refresh
          </Button>
        </>
      }
    >
      {/* ── KPI row ─────────────────────────────────────────────────── */}
      <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          label="Total users"
          value={dashboard.isPending ? undefined : stats?.totalUsers ?? null}
          icon={<Users className="h-4 w-4" />}
          hint={
            stats?.newUsersToday != null
              ? `+${stats.newUsersToday} today`
              : "patients, doctors and admins"
          }
        />
        <KpiCard
          label="Doctors pending"
          value={dashboard.isPending ? undefined : stats?.pendingDoctors ?? null}
          accent="rgb(var(--c-marigold))"
          icon={<Stethoscope className="h-4 w-4" />}
          hint={
            <Link href="/admin/doctors?status=PENDING_VERIFICATION" className="font-medium text-primary-ink hover:underline">
              Open the verification queue →
            </Link>
          }
        />
        <KpiCard
          label="Appointments today"
          value={dashboard.isPending ? undefined : stats?.appointmentsToday ?? null}
          icon={<CalendarCheck className="h-4 w-4" />}
          hint="Asia/Kolkata wall-clock day"
        />
        <KpiCard
          label="Appointments total"
          value={dashboard.isPending ? undefined : stats?.appointmentsTotal ?? null}
          accent="rgb(var(--c-marigold))"
          icon={<CalendarRange className="h-4 w-4" />}
          hint={
            stats?.activeBookings != null ? `${stats.activeBookings} active now` : "all time"
          }
        />
        <KpiCard
          label="Revenue"
          value={dashboard.isPending ? undefined : stats?.revenueTotal ?? null}
          format={(value) => formatInr(value)}
          icon={<IndianRupee className="h-4 w-4" />}
          hint={
            stats?.revenueToday != null
              ? `${formatInr(stats.revenueToday)} today`
              : "captured payments, all time"
          }
        />
        <KpiCard
          label="Pending refunds"
          value={dashboard.isPending ? undefined : stats?.pendingRefunds ?? null}
          accent="rgb(var(--c-accent))"
          icon={<Undo2 className="h-4 w-4" />}
          hint={
            <Link href="/admin/payments?tab=refunds" className="font-medium text-primary-ink hover:underline">
              Review refunds →
            </Link>
          }
        />
      </section>

      {/* ── Charts ──────────────────────────────────────────────────── */}
      <section className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title="Appointments over time"
          description="Daily appointment volume reported by /admin/analytics."
        >
          {analytics.isPending ? (
            <Skeleton className="h-[264px] w-full" />
          ) : analytics.isError ? (
            <ErrorState error={analytics.error} onRetry={() => analytics.refetch()} />
          ) : series.length === 0 ? (
            <EmptyState
              title="No time-series yet"
              description="The analytics endpoint returned no daily appointment points."
            />
          ) : (
            <BarSeriesChart points={series} valueLabel="appointments" />
          )}
        </Panel>

        <Panel title="Specialty mix" description="Share of doctors per specialty.">
          {analytics.isPending ? (
            <div className="flex gap-5" aria-hidden="true">
              <Skeleton className="h-44 w-44 rounded-full" />
              <div className="flex-1 space-y-2">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-4 w-full" />
                ))}
              </div>
            </div>
          ) : analytics.isError ? (
            <ErrorState error={analytics.error} onRetry={() => analytics.refetch()} compact />
          ) : specialties.length === 0 ? (
            <EmptyState
              title="No specialty data"
              description="Nothing was returned for the distribution breakdown."
            />
          ) : (
            <DonutChart slices={specialties} />
          )}
        </Panel>
      </section>

      {/* ── Recent activity ─────────────────────────────────────────── */}
      <Panel
        title="Recent activity"
        description="Latest entries the dashboard endpoint surfaces."
        actions={
          <Link
            href="/admin/audit"
            className="text-xs font-medium text-primary-ink hover:underline"
          >
            Full audit log →
          </Link>
        }
      >
        {dashboard.isPending ? (
          <div className="space-y-3" aria-hidden="true">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-1.5">
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3 w-1/4" />
              </div>
            ))}
          </div>
        ) : dashboard.isError ? (
          <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />
        ) : activity.length === 0 ? (
          <EmptyState
            title="No recent activity"
            description="When admins verify doctors, issue refunds or change settings, the trail shows up here."
          />
        ) : (
          <ol className="ops-timeline">
            {activity.map((item) => (
              <li key={item.id}>
                <p className="text-sm leading-snug text-ink">{item.text}</p>
                <p className="ops-mono mt-1 text-[0.63rem] uppercase tracking-[0.14em] text-muted">
                  {item.kind ? `${item.kind} · ` : ""}
                  {item.at ? relativeTime(item.at) : "time not reported"}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </Page>
  );
}
