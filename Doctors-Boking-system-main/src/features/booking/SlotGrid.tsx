"use client";

import { useCallback, useRef, type KeyboardEvent } from "react";
import { gsap, prefersReducedMotion, useMotionContext } from "@/lib/motion";
import { formatTime } from "@/lib/format";
import { SlotGridSkeleton } from "@/components/ui/Skeleton";
import type { SlotDto } from "@/lib/types";

export interface SlotGridProps {
  slots: SlotDto[];
  selected: string | null;
  onSelect: (start: string) => void;
  loading: boolean;
  date: string;
}

/**
 * ── Signature interaction: the kinetic slot picker ───────────────────────
 *
 * Selecting a slot fires a GSAP timeline (two expanding pulse rings + a
 * springy scale pop on the cell) while the booking CTA separately morphs its
 * label to the chosen time (see `BookingPanel`). Both are one-shot
 * timelines inside `gsap.context`, guarded by `prefersReducedMotion()` —
 * reduced-motion users simply get the selected state with no tween.
 *
 * The grid is a real `radiogroup`: roving tabindex, arrow/Home/End
 * navigation, and arrow keys move the selection like every other radio
 * control in the platform.
 */
export function SlotGrid({ slots, selected, onSelect, loading, date }: SlotGridProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);

  // (5) Slot-grid stagger — re-runs whenever the date/mode changes the data.
  useMotionContext(() => {
    const cells = gsap.utils.toArray<HTMLElement>("[data-slot-cell]");
    if (cells.length === 0) return;
    const tween = gsap.fromTo(
      cells,
      { autoAlpha: 0, y: 16, scale: 0.94 },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.45,
        stagger: 0.035,
        ease: "back.out(1.7)",
        clearProps: "opacity,visibility,transform",
      }
    );
    return () => tween.kill();
  }, [date, slots.length, loading]);

  const firePulse = useCallback((cell: HTMLElement) => {
    if (prefersReducedMotion()) return;
    const context = gsap.context(() => {
      const rings = cell.querySelectorAll("[data-slot-ring]");
      const timeline = gsap.timeline({ defaults: { ease: "power2.out" } });
      timeline
        .fromTo(
          rings,
          { scale: 0.68, opacity: 0.95 },
          { scale: 1.65, opacity: 0, duration: 0.85, stagger: 0.13 },
          0
        )
        .fromTo(
          cell,
          { scale: 1 },
          { scale: 1.07, duration: 0.16, yoyo: true, repeat: 1, ease: "power2.inOut" },
          0
        );
      timeline.eventCallback("onComplete", () => context.revert());
    }, cell);
  }, []);

  const select = useCallback(
    (start: string, cell?: HTMLElement | null) => {
      onSelect(start);
      if (cell) firePulse(cell);
    },
    [onSelect, firePulse]
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const navigationKeys = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"];
    if (!navigationKeys.includes(event.key)) return;
    const grid = gridRef.current;
    if (!grid) return;
    const cells = Array.from(
      grid.querySelectorAll<HTMLButtonElement>('[role="radio"]:not([aria-disabled="true"])')
    );
    if (cells.length === 0) return;
    const currentIndex = cells.findIndex(
      (cell) => cell === document.activeElement || cell.contains(document.activeElement)
    );
    if (currentIndex < 0) return;
    event.preventDefault();

    let nextIndex = currentIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % cells.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + cells.length) % cells.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = cells.length - 1;
    }

    const target = cells[nextIndex];
    if (!target) return;
    target.focus();
    const start = target.dataset.slotStart;
    if (start) select(start, target);
  };

  if (loading) {
    return (
      <div>
        <p id="booking-slots-label" className="label-eyebrow">
          Available times
        </p>
        <div className="mt-2">
          <SlotGridSkeleton count={8} />
        </div>
        <p className="mt-2 text-xs text-muted" aria-live="polite">
          Loading open slots…
        </p>
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div>
        <p id="booking-slots-label" className="label-eyebrow">
          Available times
        </p>
        <p
          role="status"
          className="mt-2 rounded-card border border-dashed border-line bg-surface-2 px-4 py-6 text-center text-sm text-muted"
        >
          No open slots on this date. Try another day — doctors release new times weekly.
        </p>
      </div>
    );
  }

  const selectable = slots.filter((slot) => slot.available);
  const hasSelection = selected !== null;
  const rovingStart = selectable[0]?.start;

  return (
    <div>
      <p id="booking-slots-label" className="label-eyebrow">
        Available times
      </p>
      <div
        ref={gridRef}
        role="radiogroup"
        aria-labelledby="booking-slots-label"
        aria-describedby="slot-grid-help"
        onKeyDown={handleKeyDown}
        className="mt-2 grid grid-cols-3 gap-2.5 sm:grid-cols-4"
      >
        {slots.map((slot) => {
          const active = selected === slot.start;
          const enabled = slot.available;

          return (
            <button
              key={`${slot.start}-${slot.mode}`}
              type="button"
              role="radio"
              data-slot-cell
              data-slot-start={slot.start}
              data-selected={active}
              aria-checked={active}
              aria-disabled={!enabled || undefined}
              aria-label={`${formatTime(slot.start)} to ${formatTime(slot.end)}${
                enabled ? "" : ", unavailable"
              }`}
              tabIndex={active || (!hasSelection && rovingStart === slot.start) ? 0 : -1}
              disabled={!enabled}
              onClick={(event) => {
                const cell = event.currentTarget;
                select(slot.start, cell);
              }}
              className="slot"
            >
              <span data-slot-ring className="slot-ring" aria-hidden="true" />
              <span data-slot-ring className="slot-ring" aria-hidden="true" />
              <span className="relative z-[1]">{formatTime(slot.start)}</span>
            </button>
          );
        })}
      </div>
      <p id="slot-grid-help" className="mt-2 text-xs text-muted">
        Struck-through times are already booked. Use the arrow keys to move through free slots.
      </p>
      <span className="sr-only" aria-live="polite">
        {selected ? `Selected time ${formatTime(selected)}` : "No time selected"}
      </span>
    </div>
  );
}
