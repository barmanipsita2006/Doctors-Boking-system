import type { Metadata } from "next";
import { RequireAuth } from "@/features/auth/AuthProvider";
import { RecordsScreen } from "@/features/records/RecordsScreen";

export const metadata: Metadata = {
  title: "Medical records",
  description: "Upload, summarise and organise your reports, prescriptions and health notes.",
};

export default function Page() {
  return (
    <RequireAuth>
      <RecordsScreen />
    </RequireAuth>
  );
}
