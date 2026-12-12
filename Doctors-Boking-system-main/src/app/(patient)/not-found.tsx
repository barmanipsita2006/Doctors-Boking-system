import Link from "next/link";
import type { Metadata } from "next";
import { Search, Home } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

/** 404 for every patient route (the group's own `not-found.tsx`). */
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <p className="font-display text-6xl font-extrabold leading-none text-primary-ink" aria-hidden="true">
        404
      </p>
      <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
        The link may be out of date, or the appointment, doctor or record it points to has been
        removed. Nothing on your account changed.
      </p>
      <div className="mt-7 flex flex-col gap-2 sm:flex-row">
        <Link href="/doctors" className={buttonClasses("primary", "md")}>
          <Search className="h-4 w-4" aria-hidden="true" />
          Find a doctor
        </Link>
        <Link href="/" className={buttonClasses("secondary", "md")}>
          <Home className="h-4 w-4" aria-hidden="true" />
          Back home
        </Link>
      </div>
    </div>
  );
}
