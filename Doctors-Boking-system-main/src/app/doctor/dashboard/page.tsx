"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  IndianRupee,
  MapPin,
  TrendingUp,
  Users,
  Video,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDate, formatInr, formatTime, MODE_SHORT } from "@/lib/format";
import type { AppointmentListResponse } from "@/lib/types";
import type { DoctorStats } from "../types";
import { dk } from "../lib/keys";
import { istToday } from "../lib/utils";
import { useDoctorSession, doctorVerificationStatus } from "../lib/session";
import { PageHeader } from "../components/PageHeader";
import { StatCard, StatCardSkeleton } from "../components/StatCard";
import { StatusBadge } from "../components/StatusBadge";
import { TableHead } from "../components/TableStates";
import { VerificationBanner } from "../components/VerificationBanner";
import { LinkButton } from "../components/LinkButton";

function greeting(): string {
  const hour = Number(
    new Date(Date.now() + 330 * 60_000).toISOString().slice(11, 13)
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DoctorDashboardPage() {
  const session = useDoctorSession();
  const today = istToday();

  const stats = useQuery({
    queryKey: dk.stats,
    queryFn: () => http.get<DoctorStats>("/appointments/stats"),
    staleTime: 20_000,
  });

  const schedule = useQuery({
    queryKey: dk.appointments({ from: today, limit: 25 }),
    queryFn: () =>
      http.get<AppointmentListResponse>("/appointments", {
        params: { from: today, limit: 25 },
      }),
    staleTime: 15_000,
  });

  const data = stats.data;
  const appointments = schedule.data?.data ?? [];
  const verification = doctorVerificationStatus(session.data);

  return (
    <>
      <PageHeader
        eyebrow={`${formatDate(today)} · ${greeting()}`}
        title={`Dr. ${session.data?.fullName ?? ""}`.trim()}
        description="Everything that needs a decision today, in one board."
        actions={
          <Link
            href="/doctor/schedule"
            className="hidden h-11 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink transition hover:border-primary/50 hover:text-primary-ink sm:inline-flex"
          >
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
            Edit availability
          </Link>
        }
      />

      <VerificationBanner status={verification} />

      {stats.isError ? (
        <div className="mb-5">
          <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
        </div>
      ) : null}

      <section aria-label="Key numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
        {stats.isLoading
          ? Array.from({ length: 5 }).map((_, index) => <StatCardSkeleton key={index} index={index} />)
          : [
              <StatCard
                key="today"
                index={0}
                label="Today's appointments"
                value={data?.todayAppointments ?? 0}
                format={(n) => String(Math.round(n))}
                icon={<CalendarCheck className="h-4 w-4" />}
                hint="Confirmed or completed visits on the books"
              />,
              <StatCard
                key="pending"
                index={1}
                label="Pending requests"
                value={data?.pendingRequests ?? 0}
                format={(n) => String(Math.round(n))}
                icon={<CalendarClock className="h-4 w-4" />}
                urgent
                hint={
                  (data?.pendingRequests ?? 0) > 0
                    ? "Waiting on your confirmation"
                    : "Nothing waiting on you"
                }
              />,
              <StatCard
                key="patients"
                index={2}
                label="Total patients"
                value={data?.totalPatients ?? 0}
                format={(n) => String(Math.round(n))}
                icon={<Users className="h-4 w-4" />}
                hint="Distinct people you have seen"
              />,
              <StatCard
                key="today-earnings"
                index={3}
                label="Today's earnings"
                value={data?.todayEarnings ?? 0}
                format={(n) => formatInr(n)}
                icon={<IndianRupee className="h-4 w-4" />}
                hint="From visits completed today"
              />,
              <StatCard
                key="month-earnings"
                index={4}
                className="col-span-2 sm:col-span-1"
                label="Monthly earnings"
                value={data?.monthlyEarnings ?? 0}
                format={(n) => formatInr(n)}
                icon={<TrendingUp className="h-4 w-4" />}
                hint="Paid consultations this calendar month"
              />,
            ]}
      </section>

      <section className="doc-panel mt-6 overflow-hidden" aria-labelledby="schedule-heading">
        <div className="doc-panel-head">
          <div>
            <h3 id="schedule-heading" className="font-display text-base font-semibold text-ink">
              Today's schedule
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {schedule.data
                ? `${appointments.length} of ${schedule.data.pagination.total} shown · ${formatDate(today)}`
                : "Loading the day's list"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => schedule.refetch()} disabled={!schedule.isError && !schedule.isFetching}>
              {schedule.isFetching ? "Refreshing…" : "Refresh"}
            </Button>
            <Link
              href="/doctor/appointments"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-sm font-medium text-ink transition hover:border-primary/50 hover:text-primary-ink"
            >
              All appointments
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {schedule.isLoading ? (
          <div className="divide-y divide-line" aria-hidden="true">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 px-4 py-4">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-9 w-9 rounded-full" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="ml-auto h-5 w-24 rounded-pill" />
              </div>
            ))}
          </div>
        ) : schedule.isError ? (
          <div className="p-4">
            <ErrorState error={schedule.error} onRetry={() => schedule.refetch()} compact />
          </div>
        ) : appointments.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No appointments today"
              description="Nothing is booked for today yet. Keep your availability current so patients can find you."
              action={
                <LinkButton href="/doctor/schedule" variant="secondary" size="sm">
                  Open schedule
                </LinkButton>
              }
            />
          </div>
        ) : (
          <div className="doc-scroll">
            <table className="doc-table">
              <TableHead columns={["Time", "Patient", "Visit", "Status", ""]} />
              <tbody>
                {appointments.map((appointment, index) => (
                  <tr
                    key={appointment.id}
                    className="doc-rise"
                    style={{ "--i": index } as CSSProperties}
                  >
                    <td className="whitespace-nowrap">
                      <span className="doc-num text-sm font-medium text-ink">
                        {formatTime(appointment.startTime)}
                      </span>
                      <span className="doc-num mt-0.5 block text-[0.7rem] text-muted">
                        → {formatTime(appointment.endTime)}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={appointment.patient.fullName} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">
                            {appointment.patient.fullName}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {appointment.reason ?? "No reason given"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-sm text-ink">
                        {appointment.mode === "VIDEO" ? (
                          <Video className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        ) : (
                          <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        )}
                        {MODE_SHORT[appointment.mode]}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {appointment.clinic?.name ?? "—"}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={appointment.status} />
                    </td>
                    <td className="text-right">
                      <Link
                        href={`/doctor/appointments/${appointment.id}`}
                        className="inline-flex items-center gap-1 text-sm font-medium text-primary-ink hover:underline"
                        aria-label={`Open appointment for ${appointment.patient.fullName} at ${formatTime(appointment.startTime)}`}
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
