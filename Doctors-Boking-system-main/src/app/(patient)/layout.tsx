import type { Metadata } from "next";
import { PatientShell } from "./patient-shell";
import "./patient.css";

/**
 * Patient surface chrome. Route groups don't affect the URL, so everything
 * under `(patient)` — and only that — gets AuthProvider, realtime, the header
 * with the notification bell and the footer. `/doctor`, `/admin` and
 * `/api/v1` are untouched by this group.
 */
export const metadata: Metadata = {
  // The root layout already ships the "%s · MediAI" template; this group only
  // narrows the description for patient routes.
  description:
    "Book verified doctors across India — real-time slots, video consultations, prescriptions and secure medical records.",
};

export default function PatientLayout({ children }: { children: React.ReactNode }) {
  return <PatientShell>{children}</PatientShell>;
}
