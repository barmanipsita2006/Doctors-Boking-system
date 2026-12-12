"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { friendlyMessage } from "@/lib/errors";
import { formatDate, formatInr, formatTime, relativeTime } from "@/lib/format";
import { ak } from "../_lib/keys";
import { fetchPayments, fetchRefunds, processRefund } from "../_lib/api";
import { useTableParams } from "../_lib/hooks";
import type { AdminPaymentRow, AdminRefundRow } from "../_lib/types";
import { Page, Panel } from "../_components/Page";
import { DataTable, type Column } from "../_components/DataTable";
import { PaginationBar } from "../_components/PaginationBar";
import { StatusBadge, statusLabel } from "../_components/StatusBadge";
import { ConfirmDialog } from "../_components/ConfirmDialog";

const DEFAULTS = { tab: "payments", status: "", page: "1" };

const PAYMENT_STATUSES = [
  { value: "", label: "All" },
  { value: "CREATED", label: "Created" },
  { value: "PAID", label: "Paid" },
  { value: "FAILED", label: "Failed" },
  { value: "REFUNDED", label: "Refunded" },
  { value: "REFUND_PROCESSING", label: "Refund processing" },
  { value: "REFUND_FAILED", label: "Refund failed" },
];

const REFUND_STEPS = ["REQUESTED", "PROCESSING", "REFUNDED"];

/** REQUESTED → PROCESSING → REFUNDED stepper rendered from the row status. */
function RefundLifecycle({ status }: { status?: string | null }) {
  const index = status ? REFUND_STEPS.indexOf(status) : -1;
  return (
    <ol
      className="flex flex-wrap items-center gap-1.5"
      aria-label={`Refund lifecycle, current state ${statusLabel(status)}`}
    >
      {REFUND_STEPS.map((step, stepIndex) => {
        const state =
          index >= 0
            ? stepIndex < index
              ? "done"
              : stepIndex === index
                ? "current"
                : "todo"
            : stepIndex === 0
              ? "done"
              : "todo";
        return (
          <li key={step} className="ops-life-step" data-state={state}>
            <span aria-hidden="true">{state === "done" ? "✓" : state === "current" ? "●" : "○"}</span>
            {step}
          </li>
        );
      })}
      {status === "FAILED" || status === "REFUND_FAILED" ? (
        <li className="ops-life-step" data-state="failed">
          <span aria-hidden="true">✕</span>
          FAILED
        </li>
      ) : null}
    </ol>
  );
}

function StatusChips({
  options,
  value,
  onChange,
  label,
}: {
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value || "all"}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-pill border px-3.5 py-1.5 text-xs font-medium transition-colors",
              active
                ? "border-primary/40 bg-primary-soft text-primary-ink"
                : "border-line bg-surface text-muted hover:border-primary/30 hover:text-ink"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function PaymentsView() {
  const params = useTableParams(DEFAULTS);

  const items: TabItem[] = [
    { id: "payments", label: "Payments", content: <PaymentsPanel params={params} /> },
    { id: "refunds", label: "Refunds", content: <RefundsPanel params={params} /> },
  ];

  return (
    <Page
      eyebrow="Trust & money"
      title="Payments & refunds"
      description="Every charge recorded by the platform and the refund queue an admin has to clear."
    >
      <Tabs
        label="Payments sections"
        items={items}
        value={params.values.tab === "refunds" ? "refunds" : "payments"}
        onChange={(id) => params.set("tab", id)}
      />
    </Page>
  );
}

type Params = ReturnType<typeof useTableParams<typeof DEFAULTS>>;

function PaymentsPanel({ params }: { params: Params }) {
  const query = useMemo(
    () => ({ status: params.values.status, page: params.page, limit: 20 }),
    [params.values.status, params.page]
  );

  const payments = useQuery({
    queryKey: ak.payments(query),
    queryFn: () => fetchPayments(query),
  });

  const columns: Array<Column<AdminPaymentRow>> = [
    {
      key: "amount",
      header: "Amount",
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="ops-num text-sm font-semibold text-ink">
            {row.amount != null ? formatInr(row.amount) : "—"}
          </p>
          <p className="ops-mono text-[0.63rem] uppercase tracking-[0.12em] text-muted">
            {row.currency ?? "INR"} · {row.provider ?? "provider —"}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "order",
      header: "Order id",
      render: (row) => (
        <div className="min-w-[12rem]">
          <p className="ops-mono text-ink">{row.orderId ?? "—"}</p>
          <p className="ops-mono text-[0.63rem] text-muted">{row.gatewayId ?? ""}</p>
        </div>
      ),
    },
    {
      key: "payer",
      header: "Payer",
      hideBelow: "lg",
      render: (row) => <span className="text-sm text-muted">{row.payerName ?? "—"}</span>,
    },
    {
      key: "appointment",
      header: "Appointment",
      render: (row) =>
        row.appointmentId ? (
          <Link
            href={`/admin/appointments?open=${row.appointmentId}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-ink hover:underline"
          >
            View booking
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "when",
      header: "Paid / created",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <div className="whitespace-nowrap text-right">
          <p className="ops-mono text-xs text-ink">
            {row.paidAt ? `${formatDate(row.paidAt.slice(0, 10))} · ${formatTime(row.paidAt.slice(11, 16))}` : "—"}
          </p>
          <p className="text-[0.7rem] text-muted">
            {row.createdAt ? `created ${relativeTime(row.createdAt)}` : ""}
          </p>
        </div>
      ),
    },
  ];

  const rows = payments.data?.data ?? [];

  return (
    <Panel
      title="Payment ledger"
      description={
        payments.data
          ? `${payments.data.pagination.total} record${payments.data.pagination.total === 1 ? "" : "s"} match these filters`
          : "Loading payments…"
      }
      flush
    >
      <StatusChips
        options={PAYMENT_STATUSES}
        value={params.values.status}
        onChange={(value) => params.set("status", value)}
        label="Filter payments by status"
      />
      <div className="mt-4">
        <DataTable
          caption="Payment records"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          isLoading={payments.isPending}
          error={payments.isError ? payments.error : undefined}
          onRetry={() => payments.refetch()}
          minWidth={900}
          emptyTitle="No payments found"
          emptyDescription="Charges will appear here as patients pay for appointments."
        />
        {payments.data ? (
          <PaginationBar
            pagination={payments.data.pagination}
            page={params.page}
            onPageChange={params.setPage}
            label="payments"
          />
        ) : null}
      </div>
    </Panel>
  );
}

function RefundsPanel({ params }: { params: Params }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [processing, setProcessing] = useState<AdminRefundRow | null>(null);

  const query = useMemo(
    () => ({ status: params.values.status, page: params.page, limit: 20 }),
    [params.values.status, params.page]
  );

  const refunds = useQuery({
    queryKey: ak.refunds(query),
    queryFn: () => fetchRefunds(query),
  });

  const runProcess = useMutation({
    mutationFn: (refund: AdminRefundRow) => processRefund(refund.id),
    onSuccess: () => {
      toast.success("Refund processing started", "The lifecycle moves REQUESTED → PROCESSING → REFUNDED.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "refunds"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "payments"] });
      void queryClient.invalidateQueries({ queryKey: ak.dashboard });
      setProcessing(null);
    },
    onError: (error) => toast.error("Refund failed to start", friendlyMessage(error)),
  });

  const columns: Array<Column<AdminRefundRow>> = [
    {
      key: "amount",
      header: "Amount",
      render: (row) => (
        <p className="ops-num whitespace-nowrap text-sm font-semibold text-ink">
          {row.amount != null ? formatInr(row.amount) : "—"}
        </p>
      ),
    },
    {
      key: "lifecycle",
      header: "Lifecycle",
      render: (row) => <RefundLifecycle status={row.status} />,
    },
    {
      key: "reason",
      header: "Reason",
      hideBelow: "lg",
      render: (row) => <span className="text-sm text-muted">{row.reason ?? "—"}</span>,
    },
    {
      key: "link",
      header: "Booking",
      render: (row) =>
        row.appointmentId ? (
          <Link
            href={`/admin/appointments?open=${row.appointmentId}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-ink hover:underline"
          >
            Appointment
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        ) : row.orderId ? (
          <span className="ops-mono text-muted">{row.orderId}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "requested",
      header: "Requested",
      hideBelow: "md",
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="ops-mono text-xs text-ink">
            {row.requestedAt ? formatDate(row.requestedAt.slice(0, 10)) : "—"}
          </p>
          <p className="text-[0.7rem] text-muted">
            {row.processedAt ? `processed ${relativeTime(row.processedAt)}` : "not processed"}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Action",
      align: "right",
      render: (row) => {
        const canProcess = row.status === "REQUESTED" || row.status === "PROCESSING" || row.status === "FAILED";
        if (!canProcess) {
          return <span className="text-xs text-muted">Settled</span>;
        }
        return (
          <Button
            size="sm"
            onClick={() => setProcessing(row)}
            iconLeft={<RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Process
          </Button>
        );
      },
    },
  ];

  const rows = refunds.data?.data ?? [];

  return (
    <Panel
      title="Refund queue"
      description="POST /admin/refunds/:id/process advances REQUESTED → PROCESSING → REFUNDED."
      flush
    >
      <div className="mt-1">
        <StatusChips
          options={[
            { value: "", label: "All" },
            ...REFUND_STEPS.map((step) => ({ value: step, label: statusLabel(step) })),
            { value: "FAILED", label: "Failed" },
          ]}
          value={params.values.status}
          onChange={(value) => params.set("status", value)}
          label="Filter refunds by status"
        />
      </div>
      <div className="mt-4">
        <DataTable
          caption="Refund requests"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          isLoading={refunds.isPending}
          error={refunds.isError ? refunds.error : undefined}
          onRetry={() => refunds.refetch()}
          minWidth={940}
          emptyTitle="No refunds requested"
          emptyDescription="When a patient requests a refund it lands in this queue for processing."
        />
        {refunds.data ? (
          <PaginationBar
            pagination={refunds.data.pagination}
            page={params.page}
            onPageChange={params.setPage}
            label="refunds"
          />
        ) : null}
      </div>

      <ConfirmDialog
        open={processing !== null}
        title="Process this refund?"
        tone="danger"
        confirmLabel="Process refund"
        loading={runProcess.isPending}
        description={
          processing ? (
            <>
              <p>
                Release <strong>{processing.amount != null ? formatInr(processing.amount) : "—"}</strong>{" "}
                back to the patient?
              </p>
              <p className="mt-2 text-muted">
                The refund moves REQUESTED → PROCESSING and settles to REFUNDED once the payment
                provider confirms. This cannot be undone from the console.
              </p>
            </>
          ) : null
        }
        onConfirm={() => {
          if (processing) runProcess.mutate(processing);
        }}
        onClose={() => setProcessing(null)}
      />
    </Panel>
  );
}
