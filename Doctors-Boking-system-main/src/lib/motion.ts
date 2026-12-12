import { useEffect, useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Motion utilities — "Sanjeevani Pulse".
 *
 * Every animation in the app runs inside `gsap.matchMedia()` with
 * `(prefers-reduced-motion: no-preference)`, so people who ask for less
 * motion get the final, non-transforming state immediately (initial hidden
 * states are always applied by GSAP, never by CSS).
 */
export const NO_MOTION_QUERY = "(prefers-reduced-motion: no-preference)";
export const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export { gsap, ScrollTrigger };

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia(MOTION_QUERY).matches;
}

export const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Runs `setup` only for users who accept motion; reverts cleanly on unmount.
 * Anything returned from `setup` is treated as a cleanup callback by GSAP.
 */
export function useMotionContext(
  setup: () => void | (() => void),
  deps: readonly unknown[] = []
): void {
  useIsoLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(NO_MOTION_QUERY, () => {
      const result = setup();
      return typeof result === "function" ? result : undefined;
    });
    return () => mm.revert();
    // `setup` re-runs only when the caller's own deps change, by design.
  }, deps);
}

/** Standard scroll-triggered fade/slide-up used across landing sections. */
export function revealOnScroll(
  targets: gsap.TweenTarget,
  options: { y?: number; stagger?: number; delay?: number; start?: string } = {}
): gsap.core.Tween[] {
  const { y = 28, stagger = 0.08, delay = 0, start = "top 86%" } = options;
  const elements = gsap.utils.toArray<HTMLElement>(
    typeof targets === "string" ? targets : (targets as HTMLElement[])
  );
  return elements.map((el) =>
    gsap.fromTo(
      el,
      { autoAlpha: 0, y },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.75,
        delay,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start, once: true },
        stagger,
      }
    )
  );
}
