import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  htmlFor: string;
  children: ReactNode;
  className?: string;
}

/** Shared label/hint/error scaffolding — real `<label>` for every control. */
export function FieldShell({
  label,
  hint,
  error,
  required,
  htmlFor,
  children,
  className,
}: FieldShellProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
        {label}
        {required ? (
          <span className="ml-1 text-accent" aria-hidden="true">
            *
          </span>
        ) : (
          <span className="ml-1 text-muted">(optional)</span>
        )}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-accent-ink">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const CONTROL =
  "w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[0.95rem] text-ink " +
  "placeholder:text-muted/70 transition-colors duration-150 " +
  "hover:border-primary/40 focus:border-primary focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus " +
  "disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted";

const invalidBorder = (invalid?: boolean) => (invalid ? "border-accent/70" : "");

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string | null;
  iconLeft?: ReactNode;
  /** Fields without a visible label must pass `aria-label`. */
  labelHidden?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, iconLeft, labelHidden, className, id, ...rest },
  ref
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = error ? `${inputId}-error` : undefined;

  const control = (
    <div className="relative">
      {iconLeft ? (
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
          {iconLeft}
        </span>
      ) : null}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          CONTROL,
          iconLeft && "pl-10",
          invalidBorder(Boolean(error)),
          className
        )}
        {...rest}
      />
    </div>
  );

  if (!label || labelHidden) {
    return (
      <div className="flex flex-col gap-1.5">
        {control}
        {error ? (
          <p id={describedBy} role="alert" className="text-xs font-medium text-accent-ink">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <FieldShell
      label={label}
      hint={hint}
      error={error}
      required={rest.required}
      htmlFor={inputId}
    >
      {control}
    </FieldShell>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string | null;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, className, id, ...rest },
  ref
) {
  const generatedId = useId();
  const areaId = id ?? generatedId;
  const describedBy = error ? `${areaId}-error` : undefined;

  const control = (
    <textarea
      ref={ref}
      id={areaId}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      className={cn(CONTROL, "min-h-[96px] resize-y leading-relaxed", invalidBorder(Boolean(error)), className)}
      {...rest}
    />
  );

  if (!label) {
    return (
      <div className="flex flex-col gap-1.5">
        {control}
        {error ? (
          <p id={describedBy} role="alert" className="text-xs font-medium text-accent-ink">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <FieldShell label={label} hint={hint} error={error} required={rest.required} htmlFor={areaId}>
      {control}
    </FieldShell>
  );
});
