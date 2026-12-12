import type { Metadata } from "next";
import "./doctor.css";
import { DoctorShell } from "./components/DoctorShell";

export const metadata: Metadata = {
  title: { default: "Doctor console", template: "%s · MediAI Doctor" },
  description:
    "MediAI clinical operations console — appointments, schedule, patients, prescriptions and secure messages for verified doctors.",
};

export default function DoctorLayout({ children }: { children: React.ReactNode }) {
  return <DoctorShell>{children}</DoctorShell>;
}
