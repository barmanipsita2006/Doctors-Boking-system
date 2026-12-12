import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/features/auth/AuthProvider";
import { AppointmentsScreen } from "@/features/appointments/AppointmentsScreen";
import { ListSkeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = {
  title: "Appointments",
  description: "All your MediAI bookings with filters, status history and join links.",
};

export default function Page() {
  return (
    <RequireAuth>
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6" aria-hidden="true">
            <ListSkeleton rows={4} />
          </div>
        }
      >
        <AppointmentsScreen />
      </Suspense>
    </RequireAuth>
  );
}
