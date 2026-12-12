import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

export interface LinkButtonProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  fullWidth?: boolean;
  children: ReactNode;
}

/**
 * Navigation that looks like a Button but renders a real `<a>` — never a
 * `<button>` nested inside a link (invalid HTML, broken keyboard order).
 */
export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  iconLeft,
  iconRight,
  fullWidth,
  className,
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <Link
      href={href}
      className={cn(buttonClasses(variant, size, cn(fullWidth && "w-full", className)))}
      {...rest}
    >
      {iconLeft}
      {children}
      {iconRight}
    </Link>
  );
}
