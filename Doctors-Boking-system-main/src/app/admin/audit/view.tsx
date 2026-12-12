"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { formatDate, formatDateTime, relativeTime } from "@/lib/format";
import { ak } from "../_lib/keys";
import { fetchAuditLogs } from "../_lib/api";
import { useSearchInput, useTableParams } from "../_lib/hooks";
import type { AdminAuditRow } from "../_lib/types";
import { Page, Panel } from "../_components/Page";
import { DataTable, type Column } from "../_components/DataTable";
import { PaginationBar } from "../_components/PaginationBar";

const DEFAULTS = { actor: "", action: "", page: "1" };

/**
 * docs/API.md lists `GET /admin/audit-logs` but does not document its query
 * parameters — `actor` and `action` are sent as best-effort filters and the
 * table still renders correctly if the backend ignores them.
 */
const COMMON_ACTIONS = [
  "",
  "LOGIN",
  "LOGOUT",
  "DOCTOR_VERIFIED",
  "DOCTOR_REJECTED",
  "USER_STATUS_CHANGED",
  "APPOINTMENT_STATUS_CHANGED",
  "REFUND_PROCESSED",
  "REVIEW_MODERATED",
  "SETTINGS_UPDATED",
];

export function AuditView() {
  const params = useTableParams(DEFAULTS);
  const [inspecting, setInspecting] = useState<AdminAuditRow | null>(null);
  const [actor, setActor] = useSearchInput(params, "actor");

  const query = useMemo(
    () => ({
      actor: params.values.actor,
      action: params.values.action,
      page: params.page,
      limit: 25,
    }),
    [params.values.actor, params.values.action, params.page]
  );

  const logs = useQuery({
    queryKey: ak.audit(query),
    queryFn: () => fetchAuditLogs(query),
    placeholderData: (previous) => previous,
  });

  const columns: Array<Column<AdminAuditRow>> = [
    {
      key: "when",
      header: "When",
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="ops-mono text-xs text-ink">{row.createdAt ? formatDateTime(row.createdAt) : "—"}</p>
          <p className="text-[0.7rem] text-muted">{row.createdAt ? relativeTime(row.createdAt) : ""}</p>
        </div>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      render: (row) => (
        <div className="min-w-[10rem]">
          <p className="text-sm font-medium text-ink">{row.actorName ?? "System"}</p>
          <p className="ops-mono text-[0.64rem] text-muted">{row.actorId ?? "—"}</p>
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      render: (row) => (
        <div className="min-w-[11rem]">
          <span className="ops-mono text-xs font-medium uppercase tracking-[0.1em] text-ink">
            {row.action}
          </span>
          <p className="text-[0.7rem] text-muted">{row.resource ?? "—"}</p>
        </div>
      ),
    },
    {
      key: "target",
      header: "Target",
      hideBelow: "md",
      render: (row) => <span className="ops-mono text-xs text-muted">{row.resourceId ?? "—"}</span>,
    },
    {
      key: "ip",
      header: "Source IP",
      hideBelow: "lg",
      render: (row) => <span className="ops-mono text-xs text-muted">{row.ip ?? "—"}</span>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <Button size="sm" variant="ghost" onClick={() => setInspecting(row)}>
          Details
        </Button>
      ),
    },
  ];

  const rows = logs.data?.data ?? [];
  const isFiltered = Boolean(params.values.actor || params.values.action);

  return (
    <Page
      eyebrow="Security"
      title="Audit log"
      description="Append-only record of privileged actions. IDs and timestamps are monospaced so they can be copied into an incident ticket."
    >
      <Panel
        title="Activity"
        description={
          logs.data
            ? `${logs.data.pagination.total} event${logs.data.pagination.total === 1 ? "" : "s"} match these filters`
            : "Loading audit events…"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              label="Filter by actor"
              type="search"
              placeholder="Actor name or id…"
              value={actor}
              onChange={(event) => setActor(event.target.value)}
              iconLeft={<Search className="h-4 w-4" aria-hidden="true" />}
              className="w-56"
            />
            <label className="sr-only" htmlFor="audit-action">
              Filter by action
            </label>
            <select
              id="audit-action"
              value={params.values.action}
              onChange={(event) => params.set("action", event.target.value)}
              className="h-11 rounded-lg border border-line bg-surface px-3.5 text-sm text-ink transition-colors hover:border-primary/40 focus:border-primary focus:outline-none"
            >
              {COMMON_ACTIONS.map((action) => (
                <option key={action || "all"} value={action}>
                  {action || "All actions"}
                </option>
              ))}
            </select>
          </div>
        }
        flush
      >
        <div className="mt-4">
          <DataTable
            caption="Privileged action history"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            isLoading={logs.isPending}
            error={logs.isError ? logs.error : undefined}
            onRetry={() => logs.refetch()}
            minWidth={820}
            emptyTitle={isFiltered ? "No events match these filters" : "No audit events yet"}
            emptyDescription={
              isFiltered
                ? "Try a different actor or action."
                : "Admin actions will be recorded here as they happen."
            }
            emptyAction={
              isFiltered ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    params.reset();
                    setActor("");
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
          {logs.data ? (
            <PaginationBar
              pagination={logs.data.pagination}
              page={params.page}
              onPageChange={params.setPage}
              label="events"
            />
          ) : null}
        </div>
      </Panel>

      <Modal
        open={inspecting !== null}
        onClose={() => setInspecting(null)}
        title="Audit event"
        size="md"
        description="Raw record as returned by the API."
      >
        {inspecting ? (
          <dl className="space-y-3 text-sm">
            <Row label="Event id">
              <code className="ops-mono">{inspecting.id}</code>
            </Row>
            <Row label="Timestamp">
              <code className="ops-mono">
                {inspecting.createdAt ? formatDateTime(inspecting.createdAt) : "—"}
              </code>
              {inspecting.createdAt ? (
                <span className="ml-2 text-muted">{formatDate(inspecting.createdAt)}</span>
              ) : null}
            </Row>
            <Row label="Actor">
              {inspecting.actorName ?? "System"}
              <code className="ops-mono ml-2 text-xs text-muted">{inspecting.actorId ?? "—"}</code>
            </Row>
            <Row label="Action">
              <span className="ops-mono uppercase">{inspecting.action}</span>
            </Row>
            <Row label="Resource">
              {inspecting.resource ?? "—"}
              <code className="ops-mono ml-2 text-xs text-muted">{inspecting.resourceId ?? "—"}</code>
            </Row>
            <Row label="Source IP">
              <code className="ops-mono">{inspecting.ip ?? "—"}</code>
            </Row>
            <div>
              <dt className="label-eyebrow">Metadata</dt>
              <dd className="mt-1.5">
                {inspecting.metadata ? (
                  <pre className="ops-mono max-h-56 overflow-auto rounded-card border border-line bg-surface-2 p-3 text-xs leading-relaxed">
                    {JSON.stringify(inspecting.metadata, null, 2)}
                  </pre>
                ) : (
                  <p className="text-muted">No metadata attached to this event.</p>
                )}
              </dd>
            </div>
          </dl>
        ) : null}
      </Modal>
    </Page>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="label-eyebrow">{label}</dt>
      <dd className="mt-1 text-ink">{children}</dd>
    </div>
  );
}
