import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger, NO_MOTION_QUERY } from "./motion";

/**
 * Lenis smooth scrolling for the patient surface.
 *
 * Runs only inside `gsap.matchMedia("(prefers-reduced-motion: no-preference)")`
 * so anyone asking for less motion keeps native scrolling with zero extra
 * frames. The ticker is driven by GSAP so ScrollTrigger stays in sync.
 */
export function useSmoothScroll(): void {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const mm = gsap.matchMedia();
    mm.add(NO_MOTION_QUERY, () => {
      const lenis = new Lenis({
        lerp: 0.11,
        wheelMultiplier: 0.95,
        touchMultiplier: 1.6,
      });

      const onScroll = () => ScrollTrigger.update();
      lenis.on("scroll", onScroll);

      const raf = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);

      return () => {
        gsap.ticker.remove(raf);
        lenis.off("scroll", onScroll);
        lenis.destroy();
      };
    });

    return () => mm.revert();
  }, []);
}
