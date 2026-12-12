"use client";

import { useMemo } from "react";
import { cn } from "@/lib/cn";
import { addDaysIso, formatDateShort, todayIso } from "@/lib/format";
import type { AvailabilityDay } from "@/lib/types";

export interface DateStripProps {
  value: string;
  days?: number;
  /** `GET /doctors/:id/availability/range` result — drives the free-slot dots. */
  range: AvailabilityDay[] | undefined;
  loading: boolean;
  onChange: (date: string) => void;
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * 14-day horizontal date picker. Days with no free slot are disabled once the
 * range query resolves; while it loads nothing is disabled (so the control is
 * never a dead end).
 */
export function DateStrip({ value, days = 14, range, loading, onChange }: DateStripProps) {
  const availability = useMemo(() => {
    const map = new Map<string, number>();
    for (const day of range ?? []) {
      map.set(day.date, day.slots.filter((slot) => slot.available).length);
    }
    return map;
  }, [range]);

  const dates = useMemo(() => {
    const today = todayIso();
    return Array.from({ length: days }, (_, index) => addDaysIso(today, index));
  }, [days]);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p id="booking-date-label" className="label-eyebrow">
          Choose a date
        </p>
        {!loading && range ? (
          <p className="tabular font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
            next {days} days
          </p>
        ) : null}
      </div>

      <div
        role="group"
        aria-labelledby="booking-date-label"
        className="no-scrollbar -mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1"
      >
        {dates.map((date) => {
          const free = availability.get(date);
          const disabled = free === 0;
          const selected = date === value;
          const day = new Date(`${date}T00:00:00`);

          return (
            <button
              key={date}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              aria-label={`${formatDateShort(date)}${
                free === undefined ? "" : free > 0 ? `, ${free} free slots` : ", no free slots"
              }`}
              onClick={() => onChange(date)}
              className={cn(
                "flex w-[4.4rem] shrink-0 flex-col items-center gap-0.5 rounded-xl border px-2 py-2.5 transition",
                selected
                  ? "border-primary bg-primary text-white shadow-card"
                  : "border-line bg-surface text-ink hover:border-primary/50",
                disabled && "cursor-not-allowed bg-surface-2 text-muted/60 line-through hover:border-line"
              )}
            >
              <span className="text-[0.68rem] uppercase tracking-[0.12em] opacity-80">
                {WEEKDAY[day.getDay()]}
              </span>
              <span className="tabular font-display text-lg font-bold leading-none">
                {day.getDate()}
              </span>
              <span className="text-[0.62rem] uppercase tracking-[0.1em] opacity-80">
                {day.toLocaleString("en-IN", { month: "short" })}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "mt-1 h-1.5 w-1.5 rounded-full",
                  free === undefined
                    ? "bg-transparent"
                    : free > 0
                      ? selected
                        ? "bg-white"
                        : "bg-primary"
                      : "bg-line"
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
