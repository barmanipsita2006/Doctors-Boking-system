import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { STATUS_LABEL } from "@/lib/format";
import type { AppointmentStatus } from "@mediai/shared-types";

/**
 * Pill status badges for the console:
 * CONFIRMED = forest green · PENDING = marigold · CANCELLED/REJECTED/NO_SHOW
 * = muted coral · COMPLETED = ink · RESCHEDULED = marigold.
 */
const TONE: Record<AppointmentStatus, BadgeVariant> = {
  PENDING: "marigold",
  CONFIRMED: "primary",
  COMPLETED: "outline",
  CANCELLED: "accent",
  REJECTED: "accent",
  NO_SHOW: "accent",
  RESCHEDULED: "marigold",
};

const DOT: Record<AppointmentStatus, string> = {
  PENDING: "bg-marigold",
  CONFIRMED: "bg-primary",
  COMPLETED: "bg-ink",
  CANCELLED: "bg-accent",
  REJECTED: "bg-accent",
  NO_SHOW: "bg-accent",
  RESCHEDULED: "bg-marigold",
};

export function StatusBadge({
  status,
  className,
}: {
  status: AppointmentStatus;
  className?: string;
}) {
  return (
    <Badge variant={TONE[status]} className={className}>
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[status]}`}
        aria-hidden="true"
      />
      {STATUS_LABEL[status] ?? status}
    </Badge>
  );
}
