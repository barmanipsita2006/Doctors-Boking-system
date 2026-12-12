"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import type { UserStatus } from "@mediai/shared-types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { friendlyMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ak } from "../_lib/keys";
import { fetchPatients, setUserStatus } from "../_lib/api";
import { useSearchInput, useTableParams } from "../_lib/hooks";
import type { AdminPatientRow } from "../_lib/types";
import { Page, Panel } from "../_components/Page";
import { DataTable, type Column } from "../_components/DataTable";
import { PaginationBar } from "../_components/PaginationBar";
import { StatusBadge, statusLabel } from "../_components/StatusBadge";
import { ConfirmDialog } from "../_components/ConfirmDialog";

/**
 * Account statuses mirror `UserStatus` in the API's shared types
 * (ACTIVE | SUSPENDED | DELETED) — docs/API.md names the endpoint but does
 * not enumerate the values.
 */
const STATUSES: UserStatus[] = ["ACTIVE", "SUSPENDED", "DELETED"];

const FILTERS = [
  { value: "", label: "All" },
  { value: "ACTIVE", label: "Active" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "DELETED", label: "Deleted" },
] as const;

const DEFAULTS = { q: "", status: "", page: "1" };

const CONSEQUENCE: Record<UserStatus, string> = {
  ACTIVE: "The account can sign in and book appointments again.",
  SUSPENDED: "Sign-in and booking are blocked until an admin restores them.",
  DELETED:
    "Soft-deleted: the account is disabled immediately. Treat this as irreversible for the user.",
};

interface Pending {
  patient: AdminPatientRow;
  status: UserStatus;
}

export function PatientsView() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const params = useTableParams(DEFAULTS);
  const [search, setSearch] = useSearchInput(params);
  const [pending, setPending] = useState<Pending | null>(null);

  const query = useMemo(
    () => ({ q: params.values.q, status: params.values.status, page: params.page, limit: 20 }),
    [params.values.q, params.values.status, params.page]
  );

  const patients = useQuery({
    queryKey: ak.patients(query),
    queryFn: () => fetchPatients(query),
  });

  const updateStatus = useMutation({
    mutationFn: (input: Pending) => setUserStatus(input.patient.userId ?? input.patient.email, input.status),
    onSuccess: (_data, input) => {
      toast.success(
        `${input.patient.fullName} → ${statusLabel(input.status)}`,
        "Account status updated."
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "patients"] });
      void queryClient.invalidateQueries({ queryKey: ak.dashboard });
      setPending(null);
    },
    onError: (error) => toast.error("Status change failed", friendlyMessage(error)),
  });

  const columns: Array<Column<AdminPatientRow>> = [
    {
      key: "patient",
      header: "Patient",
      render: (row) => (
        <div className="min-w-[14rem]">
          <p className="font-medium text-ink">{row.fullName}</p>
          <p className="ops-mono text-[0.68rem] text-muted">{row.email}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      hideBelow: "md",
      render: (row) => <span className="ops-mono">{row.phone ?? "—"}</span>,
    },
    {
      key: "profile",
      header: "Profile",
      hideBelow: "lg",
      render: (row) => (
        <div className="text-sm">
          <p className="text-ink">
            {row.age != null ? `${row.age} yrs` : "—"}
            {row.gender ? <span className="text-muted"> · {row.gender.toLowerCase()}</span> : null}
          </p>
          <p className="text-xs text-muted">{row.city ?? "city not set"}</p>
        </div>
      ),
    },
    {
      key: "appointments",
      header: "Appts.",
      align: "right",
      hideBelow: "lg",
      render: (row) => <span className="ops-num">{row.appointmentCount ?? "—"}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <div>
          <StatusBadge status={row.status} />
          <p className="ops-mono mt-1 text-[0.62rem] uppercase tracking-[0.12em] text-muted">
            {row.role ?? ""} {row.emailVerified === false ? "· email unverified" : ""}
          </p>
        </div>
      ),
    },
    {
      key: "joined",
      header: "Joined",
      hideBelow: "md",
      render: (row) => (
        <span className="ops-mono whitespace-nowrap">
          {row.createdAt ? formatDate(row.createdAt) : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Set status",
      align: "right",
      render: (row) => (
        <Select
          aria-label={`Account status for ${row.fullName}`}
          className="w-40"
          value={row.status ?? ""}
          options={STATUSES.map((status) => ({ value: status, label: statusLabel(status) }))}
          onChange={(event) => {
            const next = event.target.value as UserStatus;
            if (next && next !== row.status) setPending({ patient: row, status: next });
          }}
        />
      ),
    },
  ];

  const rows = patients.data?.data ?? [];
  const isFiltered = Boolean(params.values.q || params.values.status);

  return (
    <Page
      eyebrow="Operations"
      title="Patients"
      description="Patient accounts across the platform. Status changes are confirmed first — DELETED is effectively permanent."
    >
      <Panel
        title="Directory"
        description={
          patients.data
            ? `${patients.data.pagination.total} account${patients.data.pagination.total === 1 ? "" : "s"} match these filters`
            : "Loading accounts…"
        }
        actions={
          <Input
            label="Search patients"
            labelHidden
            type="search"
            placeholder="Name or email…"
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
          aria-label="Filter patients by status"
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
            caption="Patient accounts and statuses"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.userId ?? row.email}
            isLoading={patients.isPending}
            error={patients.isError ? patients.error : undefined}
            onRetry={() => patients.refetch()}
            minWidth={940}
            emptyTitle={isFiltered ? "No patients match these filters" : "No patients yet"}
            emptyDescription={
              isFiltered
                ? "Try another status or clear the search."
                : "Registered patients will show up here."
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
          {patients.data ? (
            <PaginationBar
              pagination={patients.data.pagination}
              page={params.page}
              onPageChange={params.setPage}
              label="patients"
            />
          ) : null}
        </div>
      </Panel>

      <ConfirmDialog
        open={pending !== null}
        title={pending ? `Set account to ${statusLabel(pending.status)}` : ""}
        tone={pending?.status === "DELETED" ? "danger" : "default"}
        confirmLabel={pending ? statusLabel(pending.status) : "Confirm"}
        requireText={pending?.status === "DELETED" ? "DELETE" : undefined}
        loading={updateStatus.isPending}
        description={
          pending ? (
            <>
              <p>
                Change <strong>{pending.patient.fullName}</strong> from{" "}
                <strong>{statusLabel(pending.patient.status)}</strong> to{" "}
                <strong>{statusLabel(pending.status)}</strong>?
              </p>
              <p className="mt-2 text-muted">{CONSEQUENCE[pending.status]}</p>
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
