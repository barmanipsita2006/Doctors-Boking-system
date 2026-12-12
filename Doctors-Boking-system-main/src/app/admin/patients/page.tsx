import type { Metadata } from "next";
import { PatientsView } from "./view";

export const metadata: Metadata = {
  title: "Patients",
  description: "Patient accounts — search, inspect and change account status.",
};

export default function AdminPatientsPage() {
  return <PatientsView />;
}
