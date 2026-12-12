import { useId } from "react";
import { Star } from "lucide-react";
import { cn } from "../../lib/cn";

export interface RatingProps {
  value: number;
  /** Screen-reader text; defaults to "4.6 out of 5". */
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  showValue?: boolean;
}

const STAR_SIZES = { sm: "h-3.5 w-3.5", md: "h-4 w-4", lg: "h-5 w-5" } as const;

/** Star row with fractional fill, announced as a single value. */
export function Rating({ value, label, size = "md", className, showValue = false }: RatingProps) {
  const rounded = Math.round(value);
  const title = label ?? `${value.toFixed(1)} out of 5`;

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span role="img" aria-label={title} className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            aria-hidden="true"
            className={cn(
              STAR_SIZES[size],
              star <= rounded ? "fill-marigold text-marigold" : "fill-line/70 text-line"
            )}
          />
        ))}
      </span>
      {showValue ? (
        <span className="tabular text-sm font-medium text-ink">{value.toFixed(1)}</span>
      ) : null}
    </span>
  );
}

/**
 * Interactive 1–5 rating control (radiogroup) used by the review modal.
 */
export function RatingInput({
  value,
  onChange,
  name,
}: {
  value: number;
  onChange: (next: number) => void;
  name?: string;
}) {
  const groupName = useId();
  const label = name ?? groupName;

  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= value;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={star === value}
            aria-label={`${star} star${star > 1 ? "s" : ""}`}
            onClick={() => onChange(star)}
            className={cn(
              "rounded-md p-1 transition-transform duration-150 hover:scale-110",
              active ? "text-marigold" : "text-line hover:text-marigold/60"
            )}
          >
            <Star
              aria-hidden="true"
              className={cn("h-6 w-6 transition-colors", active && "fill-marigold")}
            />
          </button>
        );
      })}
      <span className="tabular ml-2 text-sm text-muted" aria-live="polite">
        {value > 0 ? `${value}/5` : "—"}
      </span>
    </div>
  );
}
