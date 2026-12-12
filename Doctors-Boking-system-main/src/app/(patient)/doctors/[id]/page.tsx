import type { Metadata } from "next";
import { DoctorProfileScreen } from "@/features/booking/DoctorProfileScreen";

interface Props {
  params: Promise<{ id: string }>;
}

/** `/doctors/[id]` — the title is resolved on the server from the profile. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return {
    title: "Doctor profile",
    description: `Verified doctor profile, live availability and instant booking for appointment ${id}.`,
    robots: { index: false },
  };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return <DoctorProfileScreen doctorId={id} />;
}
