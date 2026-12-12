"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Pagination } from "@/lib/types";

export interface PaginationBarProps {
  pagination: Pagination;
  page: number;
  onPageChange: (page: number) => void;
  /** Total rows across all pages, when the API reports it. */
  label?: string;
}

/** Accessible pager: explicit buttons, live "showing X–Y of Z" status. */
export function PaginationBar({ pagination, page, onPageChange, label = "results" }: PaginationBarProps) {
  const { total, totalPages, limit } = pagination;
  const safePages = Math.max(totalPages, page);
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);

  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 pt-4" aria-label="Pagination">
      <p className="ops-mono text-[0.68rem] uppercase tracking-[0.14em] text-muted" aria-live="polite">
        {from}–{to} of {total} {label} · page {page} / {Math.max(safePages, 1)}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Prev
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= safePages}
          aria-label="Next page"
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
