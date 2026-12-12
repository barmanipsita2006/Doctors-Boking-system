"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, CalendarX2, ChevronLeft, ChevronRight, Inbox, Video, MapPin } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { http } from "@/lib/api";
import type { AppointmentStatus } from "@mediai/shared-types";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Tabs } from "@/components/ui/Tabs";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { formatDate, formatTime, MODE_SHORT, STATUS_LABEL } from "@/lib/format";
import type { AppointmentListResponse } from "@/lib/types";
import { dk } from "../lib/keys";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { TableHead, TableSkeleton } from "../components/TableStates";

const PAGE_SIZE = 20;

const TABS: Array<{ id: string; label: string; status?: AppointmentStatus }> = [
  { id: "ALL", label: "All" },
  { id: "PENDING", label: "Pending" },
  { id: "CONFIRMED", label: "Confirmed" },
  { id: "COMPLETED", label: "Completed" },
  { id: "RESCHEDULED", label: "Rescheduled" },
  { id: "CANCELLED", label: "Cancelled" },
  { id: "REJECTED", label: "Declined" },
  { id: "NO_SHOW", label: "No-show" },
];

const PAYMENT_TONE: Record<string, "primary" | "marigold" | "accent" | "neutral"> = {
  PAID: "primary",
  CREATED: "marigold",
  FAILED: "accent",
  REFUND_PROCESSING: "marigold",
  REFUND_FAILED: "accent",
  REFUNDED: "neutral",
};

export default function DoctorAppointmentsPage() {
  const [tab, setTab] = useState("ALL");
  const [page, setPage] = useState(1);

  const status = TABS.find((item) => item.id === tab)?.status;

  const params = useMemo(
    () => ({ ...(status ? { status } : {}), page, limit: PAGE_SIZE }),
    [status, page]
  );

  const query = useQuery({
    queryKey: dk.appointments(params),
    queryFn: () =>
      http.get<AppointmentListResponse>("/appointments", { params }),
    placeholderData: (previous) => previous,
    staleTime: 10_000,
  });

  const rows = query.data?.data ?? [];
  const pagination = query.data?.pagination;

  const selectTab = (next: string) => {
    setTab(next);
    setPage(1);
  };

  const panel = (
    <div className="doc-panel overflow-hidden">
      {query.isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : query.isError ? (
        <div className="p-4">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : rows.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={<CalendarX2 className="h-6 w-6" aria-hidden="true" />}
            title={
              status
                ? `No ${STATUS_LABEL[status as AppointmentStatus]?.toLowerCase()} appointments`
                : "No appointments yet"
            }
            description={
              status
                ? "Nothing matches this filter right now."
                : "As soon as a patient books, the request shows up here for you to confirm."
            }
          />
        </div>
      ) : (
        <div className="doc-scroll">
          <table className="doc-table">
            <TableHead columns={["When", "Patient", "Visit", "Status", "Payment", ""]} />
            <tbody>
              {rows.map((appointment, index) => (
                <tr
                  key={appointment.id}
                  className="doc-rise"
                  style={{ "--i": index } as CSSProperties}
                >
                  <td className="whitespace-nowrap">
                    <span className="doc-num block text-sm font-medium text-ink">
                      {formatDate(appointment.date)}
                    </span>
                    <span className="doc-num text-xs text-muted">
                      {formatTime(appointment.startTime)} – {formatTime(appointment.endTime)}
                    </span>
                    {appointment.rescheduleRequestDate ? (
                      <span className="mt-1 inline-block font-mono text-[0.62rem] uppercase tracking-[0.12em] text-marigold-ink">
                        reschedule requested
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={appointment.patient.fullName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">
                          {appointment.patient.fullName}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {appointment.patient.phone ?? appointment.patient.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="max-w-[16rem]">
                    <span className="inline-flex items-center gap-1.5 text-sm text-ink">
                      {appointment.mode === "VIDEO" ? (
                        <Video className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      ) : (
                        <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      )}
                      {MODE_SHORT[appointment.mode]}
                    </span>
                    <p className="clamp-2 mt-0.5 text-xs text-muted">
                      {appointment.reason ?? "No reason provided"}
                    </p>
                  </td>
                  <td>
                    <StatusBadge status={appointment.status} />
                  </td>
                  <td>
                    {appointment.payment ? (
                      <Badge variant={PAYMENT_TONE[appointment.payment.status] ?? "neutral"}>
                        {appointment.payment.status} · ₹
                        <span className="doc-num">{appointment.payment.amount}</span>
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
                  </td>
                  <td className="text-right">
                    <Link
                      href={`/doctor/appointments/${appointment.id}`}
                      className="inline-flex items-center gap-1 text-sm font-medium text-primary-ink hover:underline"
                      aria-label={`Open appointment with ${appointment.patient.fullName} on ${formatDate(appointment.date)}`}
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

      {pagination && pagination.totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <p className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-muted">
            Page {pagination.page} / {pagination.totalPages} · {pagination.total} total
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={page <= 1 || query.isFetching}
              iconLeft={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((value) => value + 1)}
              disabled={page >= pagination.totalPages || query.isFetching}
              iconRight={<ChevronRight className="h-4 w-4" aria-hidden="true" />}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Appointment desk"
        description="Every request the platform has routed to you. Confirm, decline, complete or record a no-show — each change is written to the status history."
        actions={
          <Link
            href="/doctor/schedule"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink transition hover:border-primary/50 hover:text-primary-ink"
          >
            <Inbox className="h-4 w-4 text-primary" aria-hidden="true" />
            Manage availability
          </Link>
        }
      />

      <Tabs
        label="Filter appointments by status"
        value={tab}
        onChange={selectTab}
        items={TABS.map((item) => ({
          id: item.id,
          label: item.label,
          content: panel,
        }))}
      />
    </>
  );
}
