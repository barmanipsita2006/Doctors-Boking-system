import { Badge, type BadgeVariant } from "@/components/ui/Badge";

const TONE: Record<string, BadgeVariant> = {
  // doctors
  PENDING_VERIFICATION: "marigold",
  VERIFIED: "primary",
  REJECTED: "accent",
  SUSPENDED: "accent",
  // users
  ACTIVE: "primary",
  DELETED: "neutral",
  // appointments
  PENDING: "marigold",
  CONFIRMED: "primary",
  COMPLETED: "success",
  CANCELLED: "accent",
  NO_SHOW: "accent",
  RESCHEDULED: "marigold",
  // payments
  CREATED: "neutral",
  PAID: "primary",
  FAILED: "accent",
  REFUNDED: "neutral",
  REFUND_PROCESSING: "marigold",
  REFUND_FAILED: "accent",
  // refunds
  REQUESTED: "marigold",
  PROCESSING: "marigold",
  // reviews
  APPROVED: "primary",
  // moderation
  HIDDEN: "neutral",
};

const LABEL: Record<string, string> = {
  PENDING_VERIFICATION: "Pending verification",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
  ACTIVE: "Active",
  DELETED: "Deleted",
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No show",
  RESCHEDULED: "Rescheduled",
  CREATED: "Created",
  PAID: "Paid",
  FAILED: "Failed",
  REFUNDED: "Refunded",
  REFUND_PROCESSING: "Refund processing",
  REFUND_FAILED: "Refund failed",
  REQUESTED: "Requested",
  PROCESSING: "Processing",
  APPROVED: "Approved",
};

/**
 * Pill badge for any status string the API sends. Unknown values fall back to
 * the raw token (never an invented label), missing ones render "—".
 */
export function StatusBadge({ status, className }: { status?: string | null; className?: string }) {
  if (!status) {
    return (
      <span className={className}>
        <Badge variant="neutral" className="opacity-70">
          —
        </Badge>
      </span>
    );
  }
  return (
    <span className={className}>
      <Badge variant={TONE[status] ?? "outline"}>{LABEL[status] ?? status}</Badge>
    </span>
  );
}

export function statusLabel(status?: string | null): string {
  if (!status) return "—";
  return LABEL[status] ?? status;
}
