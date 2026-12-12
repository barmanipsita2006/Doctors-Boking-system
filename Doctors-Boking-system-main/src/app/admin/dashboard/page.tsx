import type { Metadata } from "next";
import { DashboardView } from "./view";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "MediAI ops dashboard — users, verification queue, bookings and revenue.",
};

export default function AdminDashboardPage() {
  return <DashboardView />;
}
