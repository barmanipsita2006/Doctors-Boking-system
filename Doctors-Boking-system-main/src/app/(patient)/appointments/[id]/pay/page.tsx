import type { Metadata } from "next";
import { RequireAuth } from "@/features/auth/AuthProvider";
import { PayScreen } from "@/features/payments/PayScreen";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: "Pay for appointment", robots: { index: false } };

export default async function Page({ params }: Props) {
  const { id } = await params;
  return (
    <RequireAuth>
      <PayScreen appointmentId={id} />
    </RequireAuth>
  );
}
