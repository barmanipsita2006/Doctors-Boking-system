"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Search, XCircle, Ban } from "lucide-react";
import type { DoctorStatus } from "@mediai/shared-types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Avatar } from "@/components/ui/Avatar";
import { Rating } from "@/components/ui/Rating";
import { useToast } from "@/components/ui/Toast";
import { friendlyMessage } from "@/lib/errors";
import { formatDate, formatInr } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ak } from "../_lib/keys";
import { fetchDoctors, setDoctorStatus } from "../_lib/api";
import { useSearchInput, useTableParams } from "../_lib/hooks";
import type { AdminDoctorRow } from "../_lib/types";
import { Page, Panel } from "../_components/Page";
import { DataTable, type Column } from "../_components/DataTable";
import { PaginationBar } from "../_components/PaginationBar";
import { StatusBadge, statusLabel } from "../_components/StatusBadge";
import { ConfirmDialog } from "../_components/ConfirmDialog";

const FILTERS = [
  { value: "", label: "All" },
  { value: "PENDING_VERIFICATION", label: "Pending" },
  { value: "VERIFIED", label: "Verified" },
  { value: "REJECTED", label: "Rejected" },
  { value: "SUSPENDED", label: "Suspended" },
] as const;

const DEFAULTS = { q: "", status: "", page: "1" };

type DoctorAction = Extract<DoctorStatus, "VERIFIED" | "REJECTED" | "SUSPENDED">;

const ACTION_COPY: Record<DoctorAction, { label: string; consequence: string }> = {
  VERIFIED: {
    label: "Verify doctor",
    consequence:
      "They become visible in patient search and can accept bookings straight away.",
  },
  REJECTED: {
    label: "Reject application",
    consequence:
      "The application is refused — they stay hidden from patients and can contact support to re-apply.",
  },
  SUSPENDED: {
    label: "Suspend doctor",
    consequence:
      "They are pulled out of search results immediately. Existing appointments remain visible to admins.",
  },
};

interface PendingAction {
  doctor: AdminDoctorRow;
  action: DoctorAction;
}

export function DoctorsView() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const params = useTableParams(DEFAULTS);
  const [search, setSearch] = useSearchInput(params);
  const [pending, setPending] = useState<PendingAction | null>(null);

  const query = useMemo(
    () => ({ q: params.values.q, status: params.values.status, page: params.page, limit: 20 }),
    [params.values.q, params.values.status, params.page]
  );

  const doctors = useQuery({
    queryKey: ak.doctors(query),
    queryFn: () => fetchDoctors(query),
  });

  const updateStatus = useMutation({
    mutationFn: (input: PendingAction) => setDoctorStatus(input.doctor.id, input.action),
    onSuccess: (_data, input) => {
      toast.success(
        `${input.doctor.fullName} → ${statusLabel(input.action)}`,
        "The verification queue has been updated."
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "doctors"] });
      void queryClient.invalidateQueries({ queryKey: ak.dashboard });
      setPending(null);
    },
    onError: (error) => {
      toast.error("Status change failed", friendlyMessage(error));
    },
  });

  const columns: Array<Column<AdminDoctorRow>> = [
    {
      key: "doctor",
      header: "Doctor",
      render: (row) => (
        <div className="flex min-w-[14rem] items-center gap-3">
          <Avatar name={row.fullName} src={row.avatarUrl} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{row.fullName}</p>
            <p className="ops-mono truncate text-[0.68rem] text-muted">{row.email ?? "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "specialization",
      header: "Specialty",
      render: (row) => (
        <div className="min-w-[9rem]">
          <p className="text-sm text-ink">{row.specializationName ?? "—"}</p>
          <p className="text-xs text-muted">{row.city ?? ""}</p>
        </div>
      ),
    },
    {
      key: "reg",
      header: "Reg. no.",
      render: (row) => <span className="ops-mono">{row.medicalRegNo ?? "—"}</span>,
    },
    {
      key: "qualification",
      header: "Qualification",
      hideBelow: "lg",
      render: (row) => (
        <div className="min-w-[10rem]">
          <p className="text-sm text-ink">{row.qualification ?? "—"}</p>
          <p className="text-xs text-muted">
            {row.experienceYears != null ? `${row.experienceYears} yrs exp.` : "—"}
          </p>
        </div>
      ),
    },
    {
      key: "fees",
      header: "Fees",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="ops-num text-sm text-ink">
            {row.consultationFee != null ? formatInr(row.consultationFee) : "—"}
          </p>
          <p className="ops-num text-xs text-muted">
            online {row.onlineFee != null ? formatInr(row.onlineFee) : "—"}
          </p>
        </div>
      ),
    },
    {
      key: "rating",
      header: "Rating",
      hideBelow: "md",
      render: (row) =>
        row.rating == null ? (
          <span className="text-muted">—</span>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <Rating value={row.rating} size="sm" showValue />
            <span className="text-xs text-muted">({row.reviewCount ?? 0})</span>
          </span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <div className="min-w-[9rem]">
          <StatusBadge status={row.status} />
          <p className="ops-mono mt-1 text-[0.62rem] uppercase tracking-[0.12em] text-muted">
            {row.createdAt ? formatDate(row.createdAt) : ""}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {row.status !== "VERIFIED" ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setPending({ doctor: row, action: "VERIFIED" })}
              iconLeft={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Verify
            </Button>
          ) : null}
          {row.status !== "REJECTED" ? (
            <Button
              size="sm"
              variant="quiet"
              onClick={() => setPending({ doctor: row, action: "REJECTED" })}
              iconLeft={<XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Reject
            </Button>
          ) : null}
          {row.status !== "SUSPENDED" ? (
            <Button
              size="sm"
              variant="quiet"
              onClick={() => setPending({ doctor: row, action: "SUSPENDED" })}
              iconLeft={<Ban className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Suspend
            </Button>
          ) : null}
          <Link
            href={`/admin/doctors/${row.id}`}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition hover:border-primary/50"
            aria-label={`Open the profile of ${row.fullName}`}
          >
            Details
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ),
    },
  ];

  const rows = doctors.data?.data ?? [];
  const isFiltered = Boolean(params.values.q || params.values.status);

  return (
    <Page
      eyebrow="Operations"
      title="Doctor verification"
      description="Every practitioner account and its verification state. Status changes are confirmed and audited."
    >
      <Panel
        title="Queue"
        description={
          doctors.data
            ? `${doctors.data.pagination.total} doctor${doctors.data.pagination.total === 1 ? "" : "s"} match these filters`
            : "Loading the roster…"
        }
        actions={
          <Input
            label="Search doctors"
            labelHidden
            type="search"
            placeholder="Name, email, reg. no…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            iconLeft={<Search className="h-4 w-4" aria-hidden="true" />}
            className="w-64"
          />
        }
        flush
      >
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter doctors by status"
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
          {isFiltered ? (
            <button
              type="button"
              onClick={() => {
                params.reset();
                setSearch("");
              }}
              className="ml-1 rounded-pill px-2 py-1.5 text-xs font-medium text-accent-ink hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </div>

        <div className="mt-4">
          <DataTable
            caption="Doctors and verification status"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            isLoading={doctors.isPending}
            error={doctors.isError ? doctors.error : undefined}
            onRetry={() => doctors.refetch()}
            minWidth={1040}
            emptyTitle={isFiltered ? "No doctors match these filters" : "No doctors registered"}
            emptyDescription={
              isFiltered
                ? "Try a different status or clear the search."
                : "Practitioner accounts will appear here once doctors register."
            }
            emptyAction={
              isFiltered ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    params.reset();
                    setSearch("");
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
          {doctors.data ? (
            <PaginationBar
              pagination={doctors.data.pagination}
              page={params.page}
              onPageChange={params.setPage}
              label="doctors"
            />
          ) : null}
        </div>
      </Panel>

      <ConfirmDialog
        open={pending !== null}
        title={pending ? `${ACTION_COPY[pending.action].label}` : ""}
        tone={pending?.action === "VERIFIED" ? "default" : "danger"}
        confirmLabel={pending ? ACTION_COPY[pending.action].label : "Confirm"}
        loading={updateStatus.isPending}
        description={
          pending ? (
            <>
              <p>
                Change <strong>{pending.doctor.fullName}</strong> to{" "}
                <strong>{statusLabel(pending.action)}</strong>?
              </p>
              <p className="mt-2 text-muted">{ACTION_COPY[pending.action].consequence}</p>
            </>
          ) : null
        }
        onConfirm={() => {
          if (pending) updateStatus.mutate(pending);
        }}
        onClose={() => setPending(null)}
      />
    </Page>
  );
}
