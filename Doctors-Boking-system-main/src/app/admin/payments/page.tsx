import type { Metadata } from "next";
import { PaymentsView } from "./view";

export const metadata: Metadata = {
  title: "Payments",
  description: "Payment ledger and refund processing for the MediAI platform.",
};

export default function AdminPaymentsPage() {
  return <PaymentsView />;
}
