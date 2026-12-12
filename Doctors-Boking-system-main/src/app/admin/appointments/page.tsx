import type { Metadata } from "next";
import { AppointmentsView } from "./view";

export const metadata: Metadata = {
  title: "Appointments",
  description: "All platform appointments with filters, status history and admin overrides.",
};

export default function AdminAppointmentsPage() {
  return <AppointmentsView />;
}
