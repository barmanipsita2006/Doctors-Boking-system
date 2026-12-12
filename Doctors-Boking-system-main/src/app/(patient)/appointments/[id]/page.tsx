import type { Metadata } from "next";
import { RequireAuth } from "@/features/auth/AuthProvider";
import { AppointmentDetailScreen } from "@/features/appointments/AppointmentDetailScreen";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: "Appointment", robots: { index: false } };

export default async function Page({ params }: Props) {
  const { id } = await params;
  return (
    <RequireAuth>
      <AppointmentDetailScreen appointmentId={id} />
    </RequireAuth>
  );
}
