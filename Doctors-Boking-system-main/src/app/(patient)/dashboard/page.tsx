import type { Metadata } from "next";
import { RequireAuth } from "@/features/auth/AuthProvider";
import { DashboardScreen } from "@/features/dashboard/DashboardScreen";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your upcoming appointments, records, prescriptions and reviews.",
};

export default function Page() {
  return (
    <RequireAuth>
      <DashboardScreen />
    </RequireAuth>
  );
}
