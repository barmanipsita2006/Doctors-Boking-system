import { Badge } from "@/components/ui/Badge";
import type { PaymentStatus } from "@/lib/types";

const COPY: Record<PaymentStatus, { label: string; variant: "primary" | "accent" | "marigold" | "neutral" }> = {
  CREATED: { label: "Payment pending", variant: "marigold" },
  PAID: { label: "Paid", variant: "primary" },
  FAILED: { label: "Payment failed", variant: "accent" },
  REFUNDED: { label: "Refunded", variant: "neutral" },
  REFUND_PROCESSING: { label: "Refund processing", variant: "marigold" },
  REFUND_FAILED: { label: "Refund failed", variant: "accent" },
};

/** Payment state, always read from the API — never inferred in the UI. */
export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const copy = COPY[status] ?? { label: status, variant: "neutral" as const };
  return (
    <Badge variant={copy.variant} className="tabular">
      {copy.label}
    </Badge>
  );
}
