"use client";

import { useEffect, useState } from "react";
import { SlidersHorizontal, X, Search } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DateInput } from "@/components/ui/DateInput";
import {
  EXPERIENCE_OPTIONS,
  FEE_OPTIONS,
  GENDER_OPTIONS,
  MODE_OPTIONS,
  RATING_OPTIONS,
  SORT_OPTIONS,
  EMPTY_FILTERS,
  activeFilterCount,
  specializationOptions,
  type SearchFilters,
} from "./searchFilters";
import type { SpecializationDto } from "@/lib/types";
import { cn } from "@/lib/cn";

export interface FilterPanelProps {
  filters: SearchFilters;
  specializations: SpecializationDto[];
  onChange: (patch: Partial<SearchFilters>) => void;
  onReset: () => void;
}

/**
 * Search controls. The URL is the single source of truth — this panel only
 * patches it, so results, back/forward and shareable links always agree.
 */
export function FilterPanel({ filters, specializations, onChange, onReset }: FilterPanelProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(filters.q);
  const activeCount = activeFilterCount(filters);

  // Keep the local input in step with the URL (back/forward, reset).
  useEffect(() => setText(filters.q), [filters.q]);

  // Debounce typing so the address bar (and the query key) stays calm.
  useEffect(() => {
    if (text === filters.q) return;
    const timer = window.setTimeout(() => onChange({ q: text }), 400);
    return () => window.clearTimeout(timer);
  }, [text, filters.q, onChange]);

  return (
    <section aria-label="Search filters" className="card p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input
            label="Search doctors"
            labelHidden
            iconLeft={<Search className="h-4 w-4" aria-hidden="true" />}
            placeholder="Name, speciality, symptom or city"
            value={text}
            onChange={(event) => setText(event.target.value)}
            type="search"
            enterKeyHint="search"
          />
        </div>

        <Select
          aria-label="Sort by"
          options={SORT_OPTIONS}
          value={filters.sort}
          onChange={(event) => onChange({ sort: event.target.value })}
          className="sm:w-52"
        />

        <button
          type="button"
          className={cn(buttonClasses("secondary", "md"), "justify-between sm:w-44")}
          aria-expanded={open}
          aria-controls="search-filters-extra"
          onClick={() => setOpen((value) => !value)}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Filters
          {activeCount > 0 ? (
            <span className="tabular rounded-pill bg-primary px-2 py-0.5 text-[0.68rem] font-semibold text-white">
              {activeCount}
            </span>
          ) : null}
        </button>
      </div>

      <div id="search-filters-extra" hidden={!open} className="mt-4 animate-slide-up">
        <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <Select
            label="Speciality"
            options={specializationOptions(specializations)}
            value={filters.specialization}
            onChange={(event) => onChange({ specialization: event.target.value })}
          />
          <Select
            label="Consultation mode"
            options={MODE_OPTIONS}
            value={filters.consultationType}
            onChange={(event) => onChange({ consultationType: event.target.value })}
          />
          <Select
            label="Maximum fee"
            options={FEE_OPTIONS}
            value={filters.maxFee}
            onChange={(event) => onChange({ maxFee: event.target.value, minFee: "" })}
          />
          <Select
            label="Minimum rating"
            options={RATING_OPTIONS}
            value={filters.minRating}
            onChange={(event) => onChange({ minRating: event.target.value })}
          />
          <Select
            label="Experience"
            options={EXPERIENCE_OPTIONS}
            value={filters.experience}
            onChange={(event) => onChange({ experience: event.target.value })}
          />
          <Select
            label="Doctor gender"
            options={GENDER_OPTIONS}
            value={filters.gender}
            onChange={(event) => onChange({ gender: event.target.value })}
          />
          <Input
            label="Language"
            placeholder="Hindi, Bengali…"
            value={filters.language}
            onChange={(event) => onChange({ language: event.target.value })}
          />
          <DateInput
            label="Available on"
            hint="Filters to doctors with free slots that day"
            value={filters.date}
            onChange={(event) => onChange({ date: event.target.value })}
          />
        </div>

        <div className="mt-4 flex justify-end">
          <Button
            variant="quiet"
            size="sm"
            onClick={onReset}
            disabled={activeCount === 0 && filters.sort === EMPTY_FILTERS.sort}
            iconLeft={<X className="h-4 w-4" aria-hidden="true" />}
          >
            Clear filters
          </Button>
        </div>
      </div>
    </section>
  );
}
