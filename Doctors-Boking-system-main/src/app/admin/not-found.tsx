import Link from "next/link";
import { Compass } from "lucide-react";

export default function AdminNotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="card w-full max-w-md px-7 py-10 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-muted">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="label-eyebrow mt-4">404 · not in the console</p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
          That admin route doesn&apos;t exist
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          The link may be from an older build. Head back to the dashboard and pick a section from
          the sidebar.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link
            href="/admin/dashboard"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-white transition hover:bg-primary-ink"
          >
            Back to dashboard
          </Link>
          <Link
            href="/admin/login"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-line px-5 text-sm font-medium text-ink transition hover:border-primary/50"
          >
            Sign in again
          </Link>
        </div>
      </div>
    </div>
  );
}
