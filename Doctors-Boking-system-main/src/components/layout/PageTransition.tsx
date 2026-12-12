"use client";

import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { gsap, useMotionContext } from "../../lib/motion";

/**
 * Route-change transition: a quick editorial page turn (fade + 10px rise).
 * Re-runs on every pathname change; reduced-motion users get the final state
 * immediately — no transform runs.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const containerRef = useRef<HTMLDivElement | null>(null);

  useMotionContext(() => {
    const node = containerRef.current;
    if (!node) return;
    const tween = gsap.fromTo(
      node,
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.38, ease: "power3.out", clearProps: "opacity,visibility,transform" }
    );
    return () => {
      tween.kill();
    };
  }, [pathname]);

  return (
    <div ref={containerRef} className="min-h-[60vh]">
      {children}
    </div>
  );
}
