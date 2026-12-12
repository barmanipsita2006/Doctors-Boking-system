"use client";

import type { CSSProperties, ReactNode } from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  align?: "left" | "right" | "center";
  width?: string;
  /** Hidden below this breakpoint (keeps narrow screens readable). */
  hideBelow?: "sm" | "md" | "lg";
}

export interface DataTableProps<T> {
  columns: Array<Column<T>>;
  rows: T[];
  rowKey: (row: T, index: number) => string;
  /** Accessible name for the table + scroll region. */
  caption: string;
  minWidth?: number;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  skeletonRows?: number;
}

const HIDE_CLASS: Record<NonNullable<Column<never>["hideBelow"]>, string> = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
};

/**
 * Dense ops table: hairline borders, sticky header, staggered row entrance
 * (`--ops-i`, disabled under reduced motion), horizontal scroll with a
 * visible affordance, and full loading/error/empty coverage.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  minWidth = 760,
  isLoading = false,
  error,
  onRetry,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  emptyAction,
  skeletonRows = 6,
}: DataTableProps<T>) {
  if (error) {
    return <ErrorState error={error} onRetry={onRetry} />;
  }

  if (!isLoading && rows.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
        icon={<Inbox className="h-6 w-6" aria-hidden="true" />}
      />
    );
  }

  const alignClass = (align?: Column<T>["align"]) =>
    align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";

  return (
    <div>
      <div className="ops-table-frame rounded-card border border-line bg-surface shadow-card">
        <div
          className="ops-scroll"
          role="region"
          aria-label={`${caption} (scrollable)`}
          aria-busy={isLoading || undefined}
          tabIndex={0}
        >
          <table className="ops-table ops-stagger" style={{ minWidth }}>
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    style={column.width ? { width: column.width } : undefined}
                    className={cn(alignClass(column.align), column.hideBelow && HIDE_CLASS[column.hideBelow])}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: skeletonRows }).map((_, rowIndex) => (
                    <tr key={`skeleton-${rowIndex}`} aria-hidden="true">
                      {columns.map((column) => (
                        <td key={column.key}>
                          <Skeleton className="h-4 w-24" />
                        </td>
                      ))}
                    </tr>
                  ))
                : rows.map((row, index) => (
                    <tr key={rowKey(row, index)} style={{ "--ops-i": index } as CSSProperties}>
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className={cn(
                            alignClass(column.align),
                            column.hideBelow && HIDE_CLASS[column.hideBelow]
                          )}
                        >
                          {column.render(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        <div className="ops-edge" aria-hidden="true" />
      </div>
      <p className="ops-scroll-hint" aria-hidden="true">
        ← scroll sideways for more columns →
      </p>
    </div>
  );
}
