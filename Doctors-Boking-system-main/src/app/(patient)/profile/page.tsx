import type { Metadata } from "next";
import { RequireAuth } from "@/features/auth/AuthProvider";
import { ProfileScreen } from "@/features/profile/ProfileScreen";

export const metadata: Metadata = {
  title: "Profile",
  description:
    "Manage your personal details, medical basics and emergency contacts on MediAI.",
};

export default function Page() {
  return (
    <RequireAuth>
      <ProfileScreen />
    </RequireAuth>
  );
}
