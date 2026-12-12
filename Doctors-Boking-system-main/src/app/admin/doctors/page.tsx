import type { Metadata } from "next";
import { DoctorsView } from "./view";

export const metadata: Metadata = {
  title: "Doctors",
  description: "Doctor verification queue — verify, reject or suspend practitioner accounts.",
};

export default function AdminDoctorsPage() {
  return <DoctorsView />;
}
