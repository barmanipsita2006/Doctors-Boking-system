"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck2, X } from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { revealOnScroll, useMotionContext } from "@/lib/motion";
import type { AppointmentListResponse } from "@/lib/types";
import { Select } from "@/components/ui/Select";
import { DateInput } from "@/components/ui/DateInput";
import { Button, buttonClasses } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { AppointmentCard, AppointmentsEmpty, Pagination } from "./AppointmentCard";

const STATUS_OPTIONS = [
  { value: "", label: "Any status" },
  { value: "PENDING", label: "Awaiting confirmation" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "COMPLETED", label: "Completed" },
  { value: "RESCHEDULED", label: "Rescheduled" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "REJECTED", label: "Declined" },
  { value: "NO_SHOW", label: "Missed" },
];

/** `/appointments` — filters live in the URL so links stay shareable. */
export function AppointmentsScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const filters = useMemo(
    () => ({
      status: params.get("status") ?? "",
      from: params.get("from") ?? "",
      to: params.get("to") ?? "",
      page: params.get("page") ?? "1",
    }),
    [params]
  );

  const update = useCallback(
    (patch: Record<string, string>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (!value) next.delete(key);
        else next.set(key, value);
      }
      if (!("page" in patch)) next.delete("page");
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [params, pathname, router]
  );

  const apiParams: Record<string, string | number> = { limit: 8 };
  if (filters.status) apiParams.status = filters.status;
  if (filters.from) apiParams.from = filters.from;
  if (filters.to) apiParams.to = filters.to;
  if (Number(filters.page) > 1) apiParams.page = Number(filters.page);

  const query = useQuery({
    queryKey: qk.appointments.list(apiParams),
    queryFn: () => http.get<AppointmentListResponse>("/appointments", { params: apiParams }),
    placeholderData: (previous) => previous,
  });

  useMotionContext(() => {
    const tweens = revealOnScroll("[data-appt-reveal]");
    return () => tweens.forEach((tween) => tween.kill());
  }, [query.data]);

  const appointments = query.data?.data ?? [];
  const pagination = query.data?.pagination;
  const filtered = Boolean(filters.status || filters.from || filters.to);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <div data-appt-reveal className="max-w-2xl">
        <p className="label-eyebrow">Your care timeline</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Appointments
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Every booking you have made — pending, confirmed, completed or cancelled. Open one to
          reschedule, join the video room or read its prescription.
        </p>
      </div>

      <section data-appt-reveal aria-label="Filter appointments" className="card mt-6 p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            label="Status"
            options={STATUS_OPTIONS}
            value={filters.status}
            onChange={(event) => update({ status: event.target.value })}
          />
          <DateInput
            label="From"
            value={filters.from}
            onChange={(event) => update({ from: event.target.value })}
          />
          <DateInput
            label="To"
            value={filters.to}
            onChange={(event) => update({ to: event.target.value })}
          />
        </div>
        {filtered ? (
          <div className="mt-4 flex justify-end">
            <Button
              variant="quiet"
              size="sm"
              onClick={() => update({ status: "", from: "", to: "" })}
              iconLeft={<X className="h-4 w-4" aria-hidden="true" />}
            >
              Clear filters
            </Button>
          </div>
        ) : null}
      </section>

      <div className="mt-5 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-ink">Results</h2>
        <p aria-live="polite" className="tabular text-sm text-muted">
          {query.isPending
            ? "Loading…"
            : pagination
              ? `${pagination.total} appointment${pagination.total === 1 ? "" : "s"}`
              : "—"}
        </p>
      </div>

      <div className="mt-4">
        {query.isPending ? (
          <div aria-hidden="true">
            <ListSkeleton rows={4} />
          </div>
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : appointments.length === 0 ? (
          <AppointmentsEmpty filtered={filtered} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {appointments.map((appointment) => (
              <AppointmentCard key={appointment.id} appointment={appointment} />
            ))}
          </div>
        )}
      </div>

      {pagination ? (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          onChange={(page) => update({ page: String(page) })}
        />
      ) : null}

      <p className="mt-10 text-center">
        <Link href="/doctors" className={buttonClasses("ghost", "sm")}>
          <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
          Book something new
        </Link>
      </p>
    </div>
  );
}
