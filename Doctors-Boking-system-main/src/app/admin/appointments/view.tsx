"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ClipboardList, CreditCard, ExternalLink } from "lucide-react";
import type { AppointmentStatus } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { DateInput } from "@/components/ui/DateInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { friendlyMessage } from "@/lib/errors";
import {
  formatDate,
  formatInr,
  formatTime,
  relativeTime,
  STATUS_LABEL,
} from "@/lib/format";
import { ak } from "../_lib/keys";
import {
  fetchAppointmentDetail,
  fetchAppointments,
  setAppointmentStatus,
} from "../_lib/api";
import { useTableParams } from "../_lib/hooks";
import type { AdminAppointmentRow } from "../_lib/types";
import { Page, Panel } from "../_components/Page";
import { DataTable, type Column } from "../_components/DataTable";
import { PaginationBar } from "../_components/PaginationBar";
import { StatusBadge } from "../_components/StatusBadge";
import { ConfirmDialog } from "../_components/ConfirmDialog";
import { DetailDrawer } from "../_components/DetailDrawer";

const STATUSES: AppointmentStatus[] = [
  "PENDING",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "NO_SHOW",
  "RESCHEDULED",
];

const FILTERS = [{ value: "", label: "All" }, ...STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))];

const DEFAULTS = { status: "", from: "", to: "", page: "1", open: "" };

export function AppointmentsView() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const params = useTableParams(DEFAULTS);
  const [override, setOverride] = useState<{ status: AppointmentStatus; note: string } | null>(null);

  const query = useMemo(
    () => ({
      status: params.values.status,
      from: params.values.from,
      to: params.values.to,
      page: params.page,
      limit: 20,
    }),
    [params.values.status, params.values.from, params.values.to, params.page]
  );

  const appointments = useQuery({
    queryKey: ak.appointments(query),
    queryFn: () => fetchAppointments(query),
  });

  const selectedId = params.values.open;

  const detail = useQuery({
    queryKey: ak.appointment(selectedId),
    queryFn: () => fetchAppointmentDetail(selectedId),
    enabled: Boolean(selectedId),
  });

  // Deep link: /admin/appointments?open=<id> (used by the payments table).
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("open");
    if (fromUrl && !params.values.open) params.set("open", fromUrl);
  }, []);

  const applyStatus = useMutation({
    mutationFn: (input: { id: string; status: AppointmentStatus; note?: string }) =>
      setAppointmentStatus(input.id, input.status, input.note),
    onSuccess: () => {
      toast.success("Appointment updated", "Status change applied by admin override.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "appointments"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "appointment"] });
      void queryClient.invalidateQueries({ queryKey: ak.dashboard });
      setOverride(null);
    },
    onError: (error) => toast.error("Couldn't change status", friendlyMessage(error)),
  });

  const closeDrawer = () => params.set("open", "");

  const columns: Array<Column<AdminAppointmentRow>> = [
    {
      key: "when",
      header: "When",
      render: (row) => (
        <div className="min-w-[9rem] whitespace-nowrap">
          <p className="text-sm font-medium text-ink">{row.date ? formatDate(row.date) : "—"}</p>
          <p className="ops-mono text-[0.68rem] text-muted">
            {row.startTime ? formatTime(row.startTime) : ""}
            {row.endTime ? ` – ${formatTime(row.endTime)}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "doctor",
      header: "Doctor",
      render: (row) => (
        <div className="min-w-[10rem]">
          <p className="text-sm text-ink">{row.doctorName ?? "—"}</p>
          <p className="text-xs text-muted">{row.doctorSpec ?? ""}</p>
        </div>
      ),
    },
    {
      key: "patient",
      header: "Patient",
      render: (row) => (
        <div className="min-w-[10rem]">
          <p className="text-sm text-ink">{row.patientName ?? "—"}</p>
          <p className="ops-mono text-[0.66rem] text-muted">{row.patientEmail ?? ""}</p>
        </div>
      ),
    },
    {
      key: "mode",
      header: "Mode",
      hideBelow: "md",
      render: (row) => <span className="text-sm text-muted">{row.mode ?? "—"}</span>,
    },
    {
      key: "clinic",
      header: "Clinic",
      hideBelow: "lg",
      render: (row) => <span className="text-sm text-muted">{row.clinicName ?? "—"}</span>,
    },
    {
      key: "payment",
      header: "Payment",
      hideBelow: "lg",
      render: (row) =>
        row.amount == null ? (
          <span className="text-muted">—</span>
        ) : (
          <div>
            <p className="ops-num text-sm text-ink">{formatInr(row.amount)}</p>
            <StatusBadge status={row.paymentStatus} />
          </div>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "Detail",
      align: "right",
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => params.set("open", row.id)}>
          Open
        </Button>
      ),
    },
  ];

  const rows = appointments.data?.data ?? [];
  const isFiltered = Boolean(params.values.status || params.values.from || params.values.to);
  const currentStatus = detail.data?.status;

  return (
    <Page
      eyebrow="Operations"
      title="Appointments"
      description="Every booking on the platform with status history and an admin status override."
    >
      <Panel
        title="Schedule"
        description={
          appointments.data
            ? `${appointments.data.pagination.total} appointment${appointments.data.pagination.total === 1 ? "" : "s"} match these filters`
            : "Loading appointments…"
        }
        flush
      >
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter appointments by status"
        >
          {FILTERS.map((filter) => {
            const active = params.values.status === filter.value;
            return (
              <button
                key={filter.value || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => params.set("status", filter.value)}
                className={cn(
                  "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary/40 bg-primary-soft text-primary-ink"
                    : "border-line bg-surface text-muted hover:border-primary/30 hover:text-ink"
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <DateInput
            label="From"
            value={params.values.from}
            max={params.values.to || undefined}
            onChange={(event) => params.set("from", event.target.value)}
            className="w-40"
          />
          <DateInput
            label="To"
            value={params.values.to}
            min={params.values.from || undefined}
            onChange={(event) => params.set("to", event.target.value)}
            className="w-40"
          />
          {isFiltered ? (
            <Button variant="quiet" size="sm" onClick={() => params.reset()}>
              Clear filters
            </Button>
          ) : null}
        </div>

        <div className="mt-4">
          <DataTable
            caption="Appointments across the platform"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            isLoading={appointments.isPending}
            error={appointments.isError ? appointments.error : undefined}
            onRetry={() => appointments.refetch()}
            minWidth={1080}
            emptyTitle={isFiltered ? "No appointments match these filters" : "No appointments yet"}
            emptyDescription={
              isFiltered ? "Widen the date range or clear the status filter." : "Bookings will appear here."
            }
            emptyAction={
              isFiltered ? (
                <Button variant="secondary" size="sm" onClick={() => params.reset()}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
          {appointments.data ? (
            <PaginationBar
              pagination={appointments.data.pagination}
              page={params.page}
              onPageChange={params.setPage}
              label="appointments"
            />
          ) : null}
        </div>
      </Panel>

      {/* ── detail drawer ─────────────────────────────────────────────── */}
      <DetailDrawer
        open={Boolean(selectedId)}
        onClose={closeDrawer}
        title="Appointment detail"
        subtitle={
          detail.data
            ? `${formatDate(detail.data.date)} · ${formatTime(detail.data.startTime)} · ${detail.data.mode}`
            : "Loading…"
        }
        footer={
          detail.data ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <StatusBadge status={detail.data.status} />
              <span className="ops-mono text-[0.63rem] uppercase tracking-[0.14em] text-muted">
                {detail.data.id}
              </span>
            </div>
          ) : null
        }
      >
        {detail.isPending ? (
          <div className="space-y-3" aria-hidden="true">
            <Skeleton className="h-5 w-40" />
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-4 w-full" />
            ))}
          </div>
        ) : detail.isError ? (
          <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
        ) : detail.data ? (
          <div className="space-y-5">
            <section>
              <h3 className="label-eyebrow">Parties</h3>
              <dl className="mt-2 grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted">Doctor</dt>
                  <dd className="text-sm font-medium text-ink">
                    {detail.data.doctor.fullName}
                    <span className="block text-xs font-normal text-muted">
                      {detail.data.doctor.specialization.name}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Patient</dt>
                  <dd className="text-sm font-medium text-ink">
                    {detail.data.patient.fullName}
                    <span className="ops-mono block text-[0.68rem] font-normal text-muted">
                      {detail.data.patient.email}
                      {detail.data.patient.phone ? ` · ${detail.data.patient.phone}` : ""}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Reason</dt>
                  <dd className="text-sm text-ink">{detail.data.reason ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Created</dt>
                  <dd className="text-sm text-ink">{relativeTime(detail.data.createdAt)}</dd>
                </div>
              </dl>
            </section>

            {detail.data.clinic ? (
              <section className="rounded-card border border-line bg-surface-2 px-4 py-3">
                <h3 className="label-eyebrow flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Clinic
                </h3>
                <p className="mt-1.5 text-sm text-ink">
                  {detail.data.clinic.name}
                  <span className="block text-xs text-muted">
                    {detail.data.clinic.address}, {detail.data.clinic.city}
                  </span>
                </p>
              </section>
            ) : null}

            {detail.data.payment ? (
              <section className="rounded-card border border-line bg-surface-2 px-4 py-3">
                <h3 className="label-eyebrow flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" /> Payment
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="ops-num text-sm font-medium text-ink">
                    {formatInr(detail.data.payment.amount)}
                  </span>
                  <StatusBadge status={detail.data.payment.status} />
                </div>
                <p className="ops-mono mt-1 text-[0.65rem] text-muted">
                  {detail.data.payment.orderId ?? detail.data.payment.id}
                </p>
                <a
                  href={`/admin/appointments?open=${detail.data.id}`}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline"
                >
                  Appointment link <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </section>
            ) : null}

            <section>
              <h3 className="label-eyebrow flex items-center gap-1.5">
                <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" /> Status history
              </h3>
              {detail.data.statusHistory.length === 0 ? (
                <EmptyState
                  className="mt-2 border-0 px-4 py-8 shadow-none"
                  title="No history recorded"
                  description="This appointment has not changed state yet."
                />
              ) : (
                <ol className="ops-timeline mt-3">
                  {[...detail.data.statusHistory].reverse().map((entry) => (
                    <li key={entry.id} data-tone={entry.toStatus === "CANCELLED" ? "accent" : undefined}>
                      <p className="text-sm font-medium text-ink">
                        {entry.fromStatus ? `${entry.fromStatus} → ` : ""}
                        {entry.toStatus}
                      </p>
                      <p className="ops-mono mt-0.5 text-[0.63rem] uppercase tracking-[0.12em] text-muted">
                        {formatDate(entry.createdAt.slice(0, 10))} ·{" "}
                        {relativeTime(entry.createdAt)} · actor {entry.actorUserId.slice(0, 8)}
                      </p>
                      {entry.note ? <p className="mt-0.5 text-xs text-muted">{entry.note}</p> : null}
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {detail.data.prescription ? (
              <section className="rounded-card border border-line bg-surface-2 px-4 py-3">
                <h3 className="label-eyebrow">Prescription</h3>
                <p className="mt-1.5 text-sm text-ink">
                  {detail.data.prescription.diagnosis ?? "No diagnosis recorded"}
                </p>
                <p className="text-xs text-muted">
                  {detail.data.prescription.medicines.length} medicine
                  {detail.data.prescription.medicines.length === 1 ? "" : "s"} prescribed
                </p>
              </section>
            ) : null}

            {/* ── admin override ─────────────────────────────────────── */}
            <section className="rounded-card border border-marigold/40 bg-marigold-soft/60 p-4">
              <h3 className="font-display text-sm font-semibold text-ink">
                Admin status override
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                ADMIN may set any status; the server still validates the state machine and answers
                409 <span className="font-mono">INVALID_TRANSITION</span> for moves it won&apos;t
                allow.
              </p>
              <div className="mt-3 space-y-3">
                <Select
                  label="New status"
                  value={override?.status ?? ""}
                  options={[
                    { value: "", label: "Choose a status…" },
                    ...STATUSES.filter((status) => status !== currentStatus).map((status) => ({
                      value: status,
                      label: STATUS_LABEL[status],
                    })),
                  ]}
                  onChange={(event) =>
                    setOverride({
                      status: (event.target.value || currentStatus) as AppointmentStatus,
                      note: override?.note ?? "",
                    })
                  }
                />
                <Textarea
                  label="Note for the audit trail"
                  value={override?.note ?? ""}
                  onChange={(event) =>
                    setOverride({
                      status: override?.status ?? (currentStatus as AppointmentStatus),
                      note: event.target.value,
                    })
                  }
                  placeholder="Why is an admin changing this booking?"
                />
                <Button
                  disabled={!override?.status || override.status === currentStatus}
                  onClick={() => {
                    if (override && detail.data) {
                      applyStatus.mutate({
                        id: detail.data.id,
                        status: override.status,
                        note: override.note.trim() || undefined,
                      });
                    }
                  }}
                  loading={applyStatus.isPending}
                >
                  Apply status
                </Button>
              </div>
            </section>
          </div>
        ) : null}
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(override?.status && override.status !== currentStatus)}
        title="Apply admin status override?"
        tone={
          override?.status === "CANCELLED" || override?.status === "REJECTED" ? "danger" : "default"
        }
        confirmLabel="Apply status"
        loading={applyStatus.isPending}
        description={
          override ? (
            <>
              <p>
                Set this appointment to <strong>{STATUS_LABEL[override.status]}</strong>
                {override.note ? " with your note attached." : "?"}
              </p>
              {override.note ? <p className="mt-2 text-muted">Note: “{override.note}”</p> : null}
            </>
          ) : null
        }
        onConfirm={() => {
          if (override && detail.data) {
            applyStatus.mutate({
              id: detail.data.id,
              status: override.status,
              note: override.note.trim() || undefined,
            });
          }
        }}
        onClose={() => setOverride(null)}
      />
    </Page>
  );
}
