import { ShieldAlert, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Honest account-state banner.
 *
 * A doctor whose row is still `PENDING_VERIFICATION` is told exactly that —
 * we never render an empty dashboard that pretends everything is fine.
 */
export function VerificationBanner({ status }: { status: string | null }) {
  if (status === "VERIFIED") {
    return (
      <div className="mb-5 flex items-start gap-3 rounded-card border border-primary/25 bg-primary-soft px-4 py-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-ink" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-primary-ink">Practice verified</p>
          <p className="mt-0.5 text-sm leading-relaxed text-muted">
            Your registration has been approved by the MediAI clinical team — patients can book
            you right now.
          </p>
        </div>
      </div>
    );
  }

  const copy =
    status === "REJECTED"
      ? {
          title: "Verification was declined",
          body: "The clinical team could not approve this registration. Review your profile details and contact support to re-submit.",
        }
      : status === "SUSPENDED"
        ? {
            title: "Account suspended",
            body: "This practice account is currently suspended — new bookings are disabled. Reach out to support for details.",
          }
        : {
            title: "Awaiting admin approval",
            body: "Your registration is queued for review by the MediAI admin team. Until it is verified you can complete your profile, but patients cannot book you yet.",
          };

  return (
    <div
      role="status"
      className={cn(
        "mb-5 flex items-start gap-3 rounded-card border px-4 py-3.5",
        status === "REJECTED" || status === "SUSPENDED"
          ? "border-accent/35 bg-accent-soft"
          : "border-marigold/40 bg-marigold-soft"
      )}
    >
      <ShieldAlert
        className={cn(
          "mt-0.5 h-5 w-5 shrink-0",
          status === "REJECTED" || status === "SUSPENDED" ? "text-accent-ink" : "text-marigold-ink"
        )}
        aria-hidden="true"
      />
      <div>
        <p
          className={cn(
            "text-sm font-semibold",
            status === "REJECTED" || status === "SUSPENDED" ? "text-accent-ink" : "text-marigold-ink"
          )}
        >
          {copy.title}
        </p>
        <p className="mt-0.5 text-sm leading-relaxed text-muted">{copy.body}</p>
        <p className="mt-1.5 font-mono text-[0.62rem] uppercase tracking-[0.16em] text-muted">
          status · {status ?? "unknown"}
        </p>
      </div>
    </div>
  );
}
