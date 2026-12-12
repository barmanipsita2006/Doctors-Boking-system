"use client";

import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/cn";

/**
 * Doctor-portal theme switch.
 *
 * Deliberately only flips between light and dark (the console has no "system"
 * ambiguity) by toggling the `dark` class on `<html>` through the shared
 * `ThemeProvider` — same `mediai.theme` localStorage key, so the patient
 * surface stays in sync. Light is the portal default.
 */
export function PortalThemeToggle({ className }: { className?: string }) {
  const { resolved, setPreference } = useTheme();
  const [spin, setSpin] = useState(0);
  const dark = resolved === "dark";

  return (
    <button
      type="button"
      onClick={() => {
        setSpin((value) => value + 180);
        setPreference(dark ? "light" : "dark");
      }}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted",
        "transition-colors hover:border-primary/50 hover:text-ink",
        className
      )}
    >
      {dark ? (
        <Sun
          aria-hidden="true"
          className="h-4 w-4 transition-transform duration-500 ease-pulse"
          style={{ transform: `rotate(${spin}deg)` }}
        />
      ) : (
        <Moon
          aria-hidden="true"
          className="h-4 w-4 transition-transform duration-500 ease-pulse"
          style={{ transform: `rotate(${spin}deg)` }}
        />
      )}
    </button>
  );
}
