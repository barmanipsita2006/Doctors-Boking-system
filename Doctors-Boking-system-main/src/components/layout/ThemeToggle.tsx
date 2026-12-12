import { useEffect, useState } from "react";
import { Moon, Sun, SunMoon } from "lucide-react";
import { useTheme, type ThemePreference } from "../../lib/theme";
import { cn } from "../../lib/cn";

const OPTIONS: Array<{ id: ThemePreference; label: string; icon: typeof Sun }> = [
  { id: "light", label: "Light theme", icon: Sun },
  { id: "dark", label: "Dark theme", icon: Moon },
  { id: "system", label: "Match system theme", icon: SunMoon },
];

/**
 * Light / dark / system. The icon nudges a half-turn whenever the choice
 * changes (skipped automatically for reduced-motion users via index.css).
 *
 * The stored preference only exists in the browser, so the first render —
 * the one the server produced — must always look like "system"; the real
 * selection is adopted in an effect. That keeps hydration mismatch-free.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { preference, setPreference } = useTheme();
  const [rotation, setRotation] = useState(0);
  const [adopted, setAdopted] = useState(false);

  useEffect(() => {
    setAdopted(true);
  }, []);

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className={cn("inline-flex items-center rounded-pill border border-line bg-surface p-0.5", className)}
    >
      {OPTIONS.map((option) => {
        const active = adopted && preference === option.id;
        const Icon = option.icon;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={option.label}
            title={option.label}
            onClick={() => {
              if (!active) setRotation((value) => value + 180);
              setPreference(option.id);
            }}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-pill transition-colors duration-200",
              active ? "bg-primary-soft text-primary-ink" : "text-muted hover:text-ink"
            )}
          >
            <Icon
              aria-hidden="true"
              className="h-3.5 w-3.5 transition-transform duration-500 ease-pulse"
              style={{ transform: `rotate(${rotation}deg)` }}
            />
          </button>
        );
      })}
    </div>
  );
}
