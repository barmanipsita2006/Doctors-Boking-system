import type { Metadata } from "next";
import { DoctorDetailView } from "./view";

export const metadata: Metadata = {
  title: "Doctor profile",
  description: "Verification detail, qualifications and audit timeline for a practitioner.",
};

export default async function AdminDoctorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DoctorDetailView id={id} />;
}
