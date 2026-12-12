"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Stethoscope } from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { gsap, revealOnScroll, useMotionContext } from "@/lib/motion";
import type { DoctorListResponse, SpecializationDto } from "@/lib/types";
import { DoctorCard } from "./DoctorCard";
import { FilterPanel } from "./FilterPanel";
import { EMPTY_FILTERS, apiParamsFromFilters, filtersFromParams } from "./searchFilters";
import { DoctorCardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { buttonClasses } from "@/components/ui/Button";

/**
 * `/doctors` — URL-driven search. Filters live in the query string, the list
 * comes from `GET /doctors`, and every state (loading / error / empty) is
 * rendered explicitly.
 */
export function DoctorSearchScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const filters = useMemo(() => filtersFromParams(params), [params]);

  const update = useCallback(
    (patch: Partial<typeof EMPTY_FILTERS>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(patch)) {
        const current = EMPTY_FILTERS[key as keyof typeof EMPTY_FILTERS];
        if (!value || value === current) next.delete(key);
        else next.set(key, String(value));
      }
      if (!("page" in patch)) next.delete("page");
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [params, pathname, router]
  );

  const reset = useCallback(() => {
    router.replace(pathname, { scroll: false });
  }, [pathname, router]);

  const apiParams = apiParamsFromFilters(filters);

  const specializationsQuery = useQuery({
    queryKey: qk.specializations,
    queryFn: () => http.get<SpecializationDto[]>("/specializations"),
    staleTime: 5 * 60_000,
  });

  const doctorsQuery = useQuery({
    queryKey: qk.doctors.search(apiParams),
    queryFn: () => http.get<DoctorListResponse>("/doctors", { params: apiParams }),
    placeholderData: (previous) => previous,
  });

  const doctors = doctorsQuery.data?.data ?? [];
  const pagination = doctorsQuery.data?.pagination;

  // Section reveal + card stagger for the results grid.
  useMotionContext(() => {
    const reveals = revealOnScroll("[data-search-reveal]");
    const cards = gsap.utils.toArray<HTMLElement>("[data-doctor-card]");
    const stagger =
      cards.length > 0
        ? gsap.fromTo(
            cards,
            { autoAlpha: 0, y: 20 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.55,
              stagger: 0.06,
              ease: "power3.out",
              clearProps: "opacity,visibility,transform",
            }
          )
        : null;
    return () => {
      reveals.forEach((tween) => tween.kill());
      stagger?.kill();
    };
  }, [doctorsQuery.data]);

  const page = Number(filters.page) || 1;
  const totalPages = pagination?.totalPages ?? 1;

  const goToPage = (nextPage: number) => {
    update({ page: String(nextPage) });
    document.getElementById("results-heading")?.scrollIntoView({ block: "start" });
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <div data-search-reveal className="max-w-2xl">
        <p className="label-eyebrow">Doctor search</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Find a specialist
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Live availability, published fees and verified credentials for every doctor on MediAI.
        </p>
      </div>

      <div data-search-reveal className="mt-6">
        <FilterPanel
          filters={filters}
          specializations={specializationsQuery.data ?? []}
          onChange={update}
          onReset={reset}
        />
      </div>

      <div data-search-reveal className="mt-6 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="results-heading" className="font-display text-lg font-semibold text-ink">
          Results
        </h2>
        <p aria-live="polite" className="tabular text-sm text-muted">
          {doctorsQuery.isPending
            ? "Searching…"
            : pagination
              ? `${pagination.total.toLocaleString("en-IN")} doctor${pagination.total === 1 ? "" : "s"} found`
              : "—"}
        </p>
      </div>

      <div className="mt-4">
        {doctorsQuery.isPending ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
            {Array.from({ length: 6 }).map((_, index) => (
              <DoctorCardSkeleton key={index} />
            ))}
          </div>
        ) : doctorsQuery.isError ? (
          <ErrorState
            error={doctorsQuery.error}
            onRetry={() => void doctorsQuery.refetch()}
            title="We couldn't run that search"
          />
        ) : doctors.length === 0 ? (
          <EmptyState
            icon={<Stethoscope className="h-6 w-6" aria-hidden="true" />}
            title="No doctors match these filters"
            description="Try widening the fee range, clearing the speciality, or searching a different city."
            action={
              <button type="button" onClick={reset} className={buttonClasses("secondary", "sm")}>
                Clear all filters
              </button>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doctor, index) => (
              <div key={doctor.id} data-doctor-card>
                <DoctorCard doctor={doctor} index={index} />
              </div>
            ))}
          </div>
        )}
      </div>

      {pagination && totalPages > 1 ? (
        <nav aria-label="Search results pages" className="mt-8 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => goToPage(page - 1)}
            disabled={page <= 1}
            className={buttonClasses("secondary", "sm")}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </button>
          <p className="tabular text-sm text-muted" aria-live="polite">
            Page {page} of {totalPages}
          </p>
          <button
            type="button"
            onClick={() => goToPage(page + 1)}
            disabled={page >= totalPages}
            className={buttonClasses("secondary", "sm")}
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      ) : null}

      <p className="mt-10 text-center text-sm text-muted">
        Prefer a human?{" "}
        <Link href="/assistant" className="font-medium text-primary-ink hover:underline">
          Ask the AI assistant
        </Link>{" "}
        to shortlist doctors for you.
      </p>
    </div>
  );
}
