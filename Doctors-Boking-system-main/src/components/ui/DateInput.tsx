import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "../../lib/cn";

export interface DateInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  hint?: string;
  error?: string | null;
  /** Hide the visible label but keep it for assistive tech. */
  labelHidden?: boolean;
}

/** Native `YYYY-MM-DD` date control with an editorial label + calendar icon. */
export const DateInput = forwardRef<HTMLInputElement, DateInputProps>(function DateInput(
  { label, hint, error, labelHidden, className, id, ...rest },
  ref
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  const control = (
    <div className="relative">
      <input
        ref={ref}
        id={inputId}
        type="date"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={cn(
          "w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 pr-10 text-[0.95rem] text-ink",
          "transition-colors duration-150 hover:border-primary/40 focus:border-primary focus:outline-none",
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
          "disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted",
          error && "border-accent/70",
          className
        )}
        {...rest}
      />
      <CalendarDays
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
      />
    </div>
  );

  if (labelHidden) {
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>
        {control}
        {error ? (
          <p id={`${inputId}-error`} role="alert" className="text-xs font-medium text-accent-ink">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-ink">
        {label}
        {rest.required ? (
          <span className="ml-1 text-accent" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {control}
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="text-xs font-medium text-accent-ink">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
});
