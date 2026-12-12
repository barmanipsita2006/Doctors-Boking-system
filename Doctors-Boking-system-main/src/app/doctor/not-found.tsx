import Link from "next/link";
import { Compass, LayoutDashboard } from "lucide-react";
import { LinkButton } from "./components/LinkButton";

export default function DoctorNotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 text-muted">
        <Compass className="h-7 w-7" aria-hidden="true" />
      </span>
      <p className="label-eyebrow mt-5">404 · not in the console</p>
      <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
        That page isn’t here
      </h2>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
        The link may be from an older appointment, or the record was removed. The dashboard is
        always a safe place to start again.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <LinkButton href="/doctor/dashboard" iconLeft={<LayoutDashboard className="h-4 w-4" aria-hidden="true" />}>
          Back to dashboard
        </LinkButton>
        <LinkButton href="/doctor/appointments" variant="secondary">
          Appointment desk
        </LinkButton>
      </div>
      <p className="mt-6 text-xs text-muted">
        Looking for the patient app?{" "}
        <Link href="/" className="font-medium text-primary-ink underline-offset-4 hover:underline">
          Go to MediAI
        </Link>
      </p>
    </div>
  );
}
