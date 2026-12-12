"use client";

import { useRef } from "react";
import { gsap, revealOnScroll, useMotionContext } from "@/lib/motion";
import type { StatusHistoryEntry } from "@/lib/types";
import { STATUS_LABEL, STATUS_TONE, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";

/**
 * Appointment status history. The vertical rule draws itself and each node
 * pops in sequence (GSAP, `matchMedia`-guarded, once, on reveal).
 */
export function StatusTimeline({ history }: { history: StatusHistoryEntry[] }) {
  const listRef = useRef<HTMLOListElement | null>(null);

  const entries = [...history].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  useMotionContext(() => {
    const node = listRef.current;
    if (!node) return;
    const line = node.querySelector<HTMLElement>("[data-timeline-line]");
    const dots = node.querySelectorAll<HTMLElement>("[data-timeline-node]");

    const tweens: gsap.core.Tween[] = [];
    if (line) {
      tweens.push(
        gsap.fromTo(
          line,
          { scaleY: 0 },
          {
            scaleY: 1,
            duration: 0.8,
            ease: "power2.inOut",
            scrollTrigger: { trigger: node, start: "top 85%", once: true },
          }
        )
      );
    }
    if (dots.length > 0) {
      tweens.push(
        gsap.fromTo(
          dots,
          { scale: 0 },
          {
            scale: 1,
            duration: 0.42,
            stagger: 0.1,
            ease: "back.out(2.2)",
            scrollTrigger: { trigger: node, start: "top 85%", once: true },
          }
        )
      );
    }
    const reveal = revealOnScroll("[data-timeline-item]");
    return () => {
      tweens.forEach((tween) => tween.kill());
      reveal.forEach((tween) => tween.kill());
    };
  }, [entries.length]);

  if (entries.length === 0) {
    return (
      <p className="rounded-card border border-dashed border-line bg-surface-2 px-4 py-6 text-center text-sm text-muted">
        No status changes recorded yet — history appears as soon as the doctor responds.
      </p>
    );
  }

  return (
    <ol ref={listRef} className="relative mt-1 space-y-4 pl-7">
      <span data-timeline-line className="timeline-line" aria-hidden="true" />
      {entries.map((entry) => (
        <li key={entry.id} data-timeline-item className="relative">
          <span
            data-timeline-node
            className={cn("timeline-node absolute -left-7 top-1")}
            data-tone={STATUS_TONE[entry.toStatus]}
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-ink">
            {entry.fromStatus
              ? `${STATUS_LABEL[entry.fromStatus]} → ${STATUS_LABEL[entry.toStatus]}`
              : STATUS_LABEL[entry.toStatus]}
          </p>
          {entry.note ? <p className="mt-0.5 text-sm text-muted">{entry.note}</p> : null}
          <p className="mt-0.5 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
            {formatDateTime(entry.createdAt)}
          </p>
        </li>
      ))}
    </ol>
  );
}
