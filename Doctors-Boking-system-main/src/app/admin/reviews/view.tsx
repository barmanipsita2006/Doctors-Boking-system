"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Rating } from "@/components/ui/Rating";
import { useToast } from "@/components/ui/Toast";
import { friendlyMessage } from "@/lib/errors";
import { formatDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ak } from "../_lib/keys";
import { fetchReviews, setReviewStatus } from "../_lib/api";
import { useSearchInput, useTableParams } from "../_lib/hooks";
import type { AdminReviewRow } from "../_lib/types";
import { Page, Panel } from "../_components/Page";
import { DataTable, type Column } from "../_components/DataTable";
import { PaginationBar } from "../_components/PaginationBar";
import { StatusBadge, statusLabel } from "../_components/StatusBadge";

type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED";

const DEFAULTS = { q: "", status: "", page: "1" };

/** Prisma's `Review.status` — docs/API.md names the endpoint, not the values. */
const FILTERS: Array<{ value: string; label: string }> = [
  { value: "", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

const NEXT_STATUS: Record<ReviewStatus, ReviewStatus> = {
  PENDING: "APPROVED",
  APPROVED: "REJECTED",
  REJECTED: "APPROVED",
};

export function ReviewsView() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const params = useTableParams(DEFAULTS);
  const [search, setSearch] = useSearchInput(params);
  const [busyId, setBusyId] = useState<string | null>(null);

  const query = useMemo(
    () => ({ q: params.values.q, status: params.values.status, page: params.page, limit: 20 }),
    [params.values.q, params.values.status, params.page]
  );

  const reviews = useQuery({
    queryKey: ak.reviews(query),
    queryFn: () => fetchReviews(query),
  });

  const moderate = useMutation({
    mutationFn: (input: { review: AdminReviewRow; status: ReviewStatus }) =>
      setReviewStatus(input.review.id, input.status),
    onMutate: (input) => setBusyId(input.review.id),
    onSuccess: (_data, input) => {
      toast.success(
        `Review ${statusLabel(input.status).toLowerCase()}`,
        "Moderation state updated."
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] });
      void queryClient.invalidateQueries({ queryKey: ak.dashboard });
    },
    onError: (error) => toast.error("Moderation failed", friendlyMessage(error)),
    onSettled: () => setBusyId(null),
  });

  const columns: Array<Column<AdminReviewRow>> = [
    {
      key: "rating",
      header: "Rating",
      render: (row) => (
        <div className="min-w-[6.5rem]">
          <Rating value={row.rating ?? 0} size="sm" showValue />
          <p className="ops-mono mt-1 text-[0.62rem] uppercase tracking-[0.12em] text-muted">
            {row.rating != null ? `${row.rating}/5` : "no rating"}
          </p>
        </div>
      ),
    },
    {
      key: "comment",
      header: "Review",
      render: (row) => (
        <div className="min-w-[16rem] max-w-[26rem]">
          <p className="text-sm leading-relaxed text-ink">{row.comment ?? <span className="text-muted">No comment left.</span>}</p>
          <p className="ops-mono mt-1 text-[0.66rem] text-muted">
            {row.patientName ?? "Unknown patient"} →{" "}
            {row.doctorId ? row.doctorName ?? "Unknown doctor" : row.doctorName ?? "Unknown doctor"}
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
      key: "when",
      header: "Submitted",
      hideBelow: "md",
      render: (row) => (
        <span className="ops-mono whitespace-nowrap">
          {row.createdAt ? `${formatDate(row.createdAt)} ${formatTime(row.createdAt.slice(11, 16))}` : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Moderate",
      align: "right",
      render: (row) => {
        const current = (row.status ?? "PENDING") as ReviewStatus;
        const next = NEXT_STATUS[current] ?? "APPROVED";
        const approve = next === "APPROVED";
        return (
          <Button
            size="sm"
            variant={approve ? "primary" : "ghost"}
            disabled={busyId === row.id || moderate.isPending}
            onClick={() => moderate.mutate({ review: row, status: next })}
          >
            {approve ? "Approve" : "Restore"}
            {row.status === "PENDING" || row.status === "REJECTED" ? " → Approved" : " → Rejected"}
          </Button>
        );
      },
    },
  ];

  const rows = reviews.data?.data ?? [];
  const isFiltered = Boolean(params.values.q || params.values.status);

  return (
    <Page
      eyebrow="Trust & safety"
      title="Reviews"
      description="Patient feedback on doctors. Nothing goes public until an admin approves it."
    >
      <Panel
        title="Moderation queue"
        description={
          reviews.data
            ? `${reviews.data.pagination.total} review${reviews.data.pagination.total === 1 ? "" : "s"} match these filters`
            : "Loading reviews…"
        }
        actions={
          <Input
            label="Search reviews"
            labelHidden
            type="search"
            placeholder="Comment or patient…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            iconLeft={<Search className="h-4 w-4" aria-hidden="true" />}
            className="w-64"
          />
        }
        flush
      >
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter reviews by status">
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
            caption="Patient reviews and moderation state"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            isLoading={reviews.isPending}
            error={reviews.isError ? reviews.error : undefined}
            onRetry={() => reviews.refetch()}
            minWidth={860}
            emptyTitle={isFiltered ? "No reviews match these filters" : "No reviews yet"}
            emptyDescription={
              isFiltered
                ? "Try another status or clear the search."
                : "Reviews land here after a completed appointment."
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
          {reviews.data ? (
            <PaginationBar
              pagination={reviews.data.pagination}
              page={params.page}
              onPageChange={params.setPage}
              label="reviews"
            />
          ) : null}
        </div>
      </Panel>
    </Page>
  );
}
