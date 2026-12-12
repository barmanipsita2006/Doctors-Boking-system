"use client";

import { useEffect, useRef, useState } from "react";

function reducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface CountUpProps {
  value: number;
  /** Formats the in-flight number (₹ grouping, decimals…). */
  format: (value: number) => string;
  duration?: number;
  /** Announced as a whole to assistive tech instead of every frame. */
  label?: string;
}

/**
 * KPI count-up: eases from the previous value to the new one over ~0.9 s.
 * Reduced-motion users get the final number on the first frame — the value
 * never animates.
 */
export function CountUp({ value, format, duration = 900, label }: CountUpProps) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const frameRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    if (from === value) return;

    if (reducedMotion()) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }

    const started = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = t === 1 ? value : from + (value - from) * eased;
      fromRef.current = next;
      setDisplay(next);
      if (t < 1) frameRef.current = requestAnimationFrame(step);
    };

    frameRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameRef.current);
  }, [value, duration]);

  return <span aria-label={label}>{format(display)}</span>;
}
